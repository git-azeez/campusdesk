#!/usr/bin/env bash
# ============================================================================
# CampusDesk — GCP VM provisioning (single e2-micro, $0/month)
#
#   ./infra/gcp/setup-vm.sh            # create VM + firewall, print next steps
#   ./infra/gcp/setup-vm.sh --destroy  # tear everything down
#
# Prereqs: gcloud CLI authenticated, a project selected, billing enabled.
# Idempotent: safe to re-run.
# ============================================================================
set -euo pipefail

# --- knobs -------------------------------------------------------------------
PROJECT="${PROJECT:-$(gcloud config get-value project 2>/dev/null)}"
REGION="${REGION:-us-west1}"                 # always-free regions: us-west1, us-central1, us-east1
ZONE="${ZONE:-${REGION}-a}"
VM="${VM:-campusdesk-vm}"
MACHINE="${MACHINE:-e2-micro}"               # 2 shared vCPU / 1 GB — always-free eligible
DISK_SIZE="${DISK_SIZE:-30GB}"               # 30 GB standard PD is the free allowance
DISK_TYPE="${DISK_TYPE:-pd-standard}"        # pd-balanced is NOT in the free tier
NETWORK="${NETWORK:-default}"
SSH_SOURCE_RANGE="${SSH_SOURCE_RANGE:-}"     # e.g. 203.0.113.7/32 — empty = use IAP

RED=$'\033[0;31m'; GRN=$'\033[0;32m'; YLW=$'\033[1;33m'; NC=$'\033[0m'
say()  { printf '%s\n' "$*"; }
ok()   { printf '%s✔ %s%s\n' "$GRN" "$*" "$NC"; }
warn() { printf '%s! %s%s\n' "$YLW" "$*" "$NC"; }
die()  { printf '%s✘ %s%s\n' "$RED" "$*" "$NC" >&2; exit 1; }

require_gcloud() {
  command -v gcloud >/dev/null 2>&1 || die "gcloud CLI not found. Install: https://cloud.google.com/sdk"
  [[ -n "$PROJECT" && "$PROJECT" != "(none)" ]] || die "No project set. Run: gcloud config set project <PROJECT_ID>"
  gcloud auth list --filter=status:ACTIVE --format='value(account)' >/dev/null || die "Not authenticated."
  ok "gcloud ready — project ${PROJECT}"
}

destroy() {
  warn "Destroying ${VM} and CampusDesk firewall rules in ${PROJECT}"
  gcloud compute instances delete "$VM" --zone="$ZONE" --quiet || true
  for r in campusdesk-http campusdesk-https campusdesk-ssh campusdesk-deny-internal; do
    gcloud compute firewall-rules delete "$r" --quiet || true
  done
  ok "Removed. Note: the static IP (if you reserved one) and disk snapshots are NOT deleted."
  exit 0
}

firewall() {
  # Public web only. SSH via Identity-Aware Proxy unless a source range is given.
  gcloud compute firewall-rules describe campusdesk-http --project "$PROJECT" >/dev/null 2>&1 || \
    gcloud compute firewall-rules create campusdesk-http \
      --network="$NETWORK" --allow=tcp:80 \
      --source-ranges=0.0.0.0/0 --target-tags=campusdesk \
      --description="CampusDesk HTTP (ACME challenge + redirect)" --quiet

  gcloud compute firewall-rules describe campusdesk-https --project "$PROJECT" >/dev/null 2>&1 || \
    gcloud compute firewall-rules create campusdesk-https \
      --network="$NETWORK" --allow=tcp:443 \
      --source-ranges=0.0.0.0/0 --target-tags=campusdesk \
      --description="CampusDesk HTTPS" --quiet

  if [[ -n "$SSH_SOURCE_RANGE" ]]; then
    gcloud compute firewall-rules describe campusdesk-ssh --project "$PROJECT" >/dev/null 2>&1 || \
      gcloud compute firewall-rules create campusdesk-ssh \
        --network="$NETWORK" --allow=tcp:22 \
        --source-ranges="$SSH_SOURCE_RANGE" --target-tags=campusdesk \
        --description="CampusDesk SSH (restricted)" --quiet
    ok "SSH open to ${SSH_SOURCE_RANGE} only"
  else
    # IAP tunnel needs no 0.0.0.0/0 rule — 35.235.240.0/20 is Google's IAP range.
    gcloud compute firewall-rules describe campusdesk-ssh --project "$PROJECT" >/dev/null 2>&1 || \
      gcloud compute firewall-rules create campusdesk-ssh \
        --network="$NETWORK" --allow=tcp:22 \
        --source-ranges=35.235.240.0/20 --target-tags=campusdesk \
        --description="CampusDesk SSH via IAP tunnel" --quiet
    ok "SSH via IAP only (no public 22). Connect: gcloud compute ssh ${VM} --zone=${ZONE} --tunnel-through-iap"
  fi

  # Defence in depth: nothing else may reach the VM's app/db ports from outside.
  gcloud compute firewall-rules describe campusdesk-deny-internal --project "$PROJECT" >/dev/null 2>&1 || \
    gcloud compute firewall-rules create campusdesk-deny-internal \
      --network="$NETWORK" --direction=INGRESS --action=DENY \
      --rules=tcp:3000,tcp:4000,tcp:5432 \
      --source-ranges=0.0.0.0/0 --target-tags=campusdesk --priority=900 \
      --description="Deny direct access to Next/Nest/Postgres" --quiet
  ok "Firewall configured"
}

create_vm() {
  if gcloud compute instances describe "$VM" --zone="$ZONE" --project="$PROJECT" >/dev/null 2>&1; then
    ok "VM ${VM} already exists — skipping create"
  else
    gcloud compute instances create "$VM" \
      --project="$PROJECT" --zone="$ZONE" \
      --machine-type="$MACHINE" \
      --image-family=ubuntu-2404-lts-amd64 \
      --image-project=ubuntu-os-cloud \
      --boot-disk-size="$DISK_SIZE" \
      --boot-disk-type="$DISK_TYPE" \
      --boot-disk-device-name="$VM" \
      --network="$NETWORK" \
      --tags=campusdesk,http-server,https-server \
      --metadata=enable-oslogin=TRUE \
      --maintenance-policy=MIGRATE \
      --scopes=cloud-platform \
      --quiet
    ok "Created ${MACHINE} in ${ZONE}"
  fi

  IP=$(gcloud compute instances describe "$VM" --zone="$ZONE" --project="$PROJECT" \
        --format='get(networkInterfaces[0].accessConfigs[0].natIP)')
  [[ -n "$IP" ]] || die "No external IP assigned."
  ok "External IP: ${IP}"
  echo "$IP" > "$(dirname "$0")/.vm-ip"
}

banner() {
  cat <<EOF

${GRN}CampusDesk VM ready.${NC}

  External IP : $(cat "$(dirname "$0")/.vm-ip")
  Zone        : ${ZONE}   (${MACHINE}, ${DISK_SIZE} ${DISK_TYPE})
  SSH (IAP)   : gcloud compute ssh ${VM} --zone=${ZONE} --tunnel-through-iap --project=${PROJECT}

${YLW}Next steps${NC}

1. Point DNS at the VM. In your campusdesk.eu registrar control panel:
     A     @     -> $(cat "$(dirname "$0")/.vm-ip")     TTL 300
     A     www   -> $(cat "$(dirname "$0")/.vm-ip")     TTL 300
   Wait for: dig +short campusdesk.eu  to return that IP.

2. Bootstrap the VM (installs Docker, swap, hardening):
     ./infra/gcp/bootstrap-remote.sh

3. Ship the app:
     ./infra/gcp/deploy.sh

4. Verify:
     curl -I https://campusdesk.eu        # expect 200 and a valid Let's Encrypt cert

${YLW}Cost check${NC} — ${MACHINE} + ${DISK_SIZE} ${DISK_TYPE} in ${REGION} is inside the
GCP Always Free tier, so \$0/month, PROVIDED the project is a free-trial or the
region stays one of us-west1 / us-central1 / us-east1 and you keep exactly one
e2-micro. Moving to a europe-* region (closer to .eu users) is NOT free:
~\$7-9/month for e2-small + disk + egress. External IP is free while attached to
a running VM. Confirm at: gcloud billing accounts list

EOF
}

[[ "${1:-}" == "--destroy" ]] && { require_gcloud; destroy; }
require_gcloud
firewall
create_vm
banner
