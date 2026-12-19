#!/usr/bin/env bash
# ============================================================================
# CampusDesk — deploy to the GCP VM.
#   ./infra/gcp/deploy.sh                 # first deploy or update
#   ./infra/gcp/deploy.sh --migrate       # deploy + force a migration reset
#   ./infra/gcp/deploy.sh --logs          # tail production logs
#
# Strategy: build images ON the VM (no registry, $0). rsync the source over,
# then `docker compose build && up -d`. Downtime is a few seconds per service.
# ============================================================================
set -euo pipefail
cd "$(dirname "$0")/../.."

PROJECT="${PROJECT:-$(gcloud config get-value project 2>/dev/null)}"
ZONE="${ZONE:-us-west1-a}"
VM="${VM:-campusdesk-vm}"
DOMAIN="${DOMAIN:-campusdesk.eu}"
REMOTE_DIR="/opt/campusdesk/src"
IAP="${IAP:---tunnel-through-iap}"

RED=$'\033[0;31m'; GRN=$'\033[0;32m'; YLW=$'\033[1;33m'; NC=$'\033[0m'
say() { printf '%s\n' "$*"; }
ok()  { printf '%s==> %s%s\n' "$GRN" "$*" "$NC"; }
warn(){ printf '%s! %s%s\n' "$YLW" "$*" "$NC"; }
die() { printf '%s✘ %s%s\n' "$RED" "$*" "$NC" >&2; exit 1; }

ssh_vm()  { gcloud compute ssh "$VM" --zone="$ZONE" --project="$PROJECT" $IAP --quiet --command="$1"; }
scp_vm()  { gcloud compute scp "$1" "${VM}:$2" --zone="$ZONE" --project="$PROJECT" $IAP --quiet; }

if [[ "${1:-}" == "--logs" ]]; then
  ssh_vm "cd $REMOTE_DIR && sudo docker compose --profile proxy logs -f --tail=120"
  exit 0
fi

# --- 0. preflight ------------------------------------------------------------
ok "Preflight"
[[ -f .env.production ]] || die ".env.production not found. Copy .env.example, fill in real secrets, save as .env.production (gitignored)."
for v in POSTGRES_PASSWORD JWT_ACCESS_SECRET JWT_REFRESH_SECRET SUPER_ADMIN_PASSWORD; do
  val=$(grep -E "^${v}=" .env.production | cut -d= -f2- || true)
  [[ -n "$val" ]] || die "$v is empty in .env.production"
  case "$val" in change-me*|replace-with*) die "$v still holds the template value in .env.production";; esac
  [[ ${#val} -ge 16 ]] || die "$v is under 16 characters — generate with: openssl rand -hex 32"
done
ok "Secrets present and non-default"

# DNS must already point here or Caddy's Let's Encrypt challenge will fail.
VM_IP=$(cat infra/gcp/.vm-ip 2>/dev/null || gcloud compute instances describe "$VM" --zone="$ZONE" \
          --project="$PROJECT" --format='get(networkInterfaces[0].accessConfigs[0].natIP)')
RESOLVED=$(dig +short "$DOMAIN" A | tail -1 || true)
if [[ "$RESOLVED" != "$VM_IP" ]]; then
  warn "DNS for ${DOMAIN} resolves to '${RESOLVED:-nothing}', VM is ${VM_IP}."
  warn "Caddy cannot obtain a certificate until the A record matches. Deploying anyway;"
  warn "re-run once DNS propagates, or check: dig +short ${DOMAIN}"
else
  ok "DNS ${DOMAIN} -> ${VM_IP}"
fi

# --- 1. ship source ----------------------------------------------------------
ok "Syncing source to ${VM}:${REMOTE_DIR}"
ssh_vm "sudo mkdir -p $REMOTE_DIR && sudo chown -R \$USER \$REMOTE_DIR"
if command -v rsync >/dev/null 2>&1; then
  rsync -az --delete \
    --exclude 'node_modules' --exclude '.next' --exclude 'dist' --exclude 'coverage' \
    --exclude '.git' --exclude 'docker-volumes' --exclude 'uploads' --exclude 'test-results' \
    --exclude 'playwright-report' --exclude '.env' --exclude '.env.*' \
    -e "gcloud compute ssh --zone=$ZONE --project=$PROJECT $IAP --quiet -- " \
    ./ "${VM}:${REMOTE_DIR}/"
  scp_vm .env.production "${REMOTE_DIR}/.env"
else
  warn "rsync missing — falling back to tar over ssh"
  tar czf /tmp/campusdesk-src.tgz \
    --exclude='node_modules' --exclude='.next' --exclude='dist' --exclude='.git' \
    --exclude='docker-volumes' --exclude='uploads' --exclude='.env*' .
  scp_vm /tmp/campusdesk-src.tgz /tmp/campusdesk-src.tgz
  ssh_vm "rm -rf ${REMOTE_DIR:?}/* && tar xzf /tmp/campusdesk-src.tgz -C $REMOTE_DIR && mv $REMOTE_DIR/.env.production $REMOTE_DIR/.env"
  rm -f /tmp/campusdesk-src.tgz
fi

# --- 2. build + start --------------------------------------------------------
ok "Building and starting containers on the VM (5-10 min on e2-micro — the Next build is slow)"
ssh_vm "cd $REMOTE_DIR && sudo docker compose --env-file .env -f docker-compose.yml -f docker-compose.prod.yml --profile proxy build 2>&1 | tail -25"

if [[ "${1:-}" == "--migrate" ]]; then
  warn "Resetting the database (destructive)"
  ssh_vm "cd $REMOTE_DIR && sudo docker compose --env-file .env -f docker-compose.yml -f docker-compose.prod.yml down && sudo docker volume rm campusdesk_db-data || true"
fi

ssh_vm "cd $REMOTE_DIR && sudo docker compose --env-file .env -f docker-compose.yml -f docker-compose.prod.yml --profile proxy up -d 2>&1 | tail -20"

# --- 3. verify ---------------------------------------------------------------
ok "Waiting for the stack to become healthy"
ssh_vm "cd $REMOTE_DIR && for i in \$(seq 1 30); do s=\$(sudo docker compose --profile proxy ps --format '{{.Service}} {{.Health}}' | grep -c 'healthy\|running' || true); if [ \"\$s\" -ge 3 ]; then echo \"healthy after \${i}0s\"; break; fi; sleep 10; done; sudo docker compose --profile proxy ps"

say
ok "Deploy finished."
say "  Site      : https://${DOMAIN}"
say "  Health    : https://${DOMAIN}/health"
say "  Logs      : ./infra/gcp/deploy.sh --logs"
say "  SSH       : gcloud compute ssh ${VM} --zone=${ZONE} ${IAP}"
say
warn "First run: sign up at https://${DOMAIN}/signup to create the first institution,"
warn "or use the seeded demo accounts if SEED_DEMO=true in .env.production."
