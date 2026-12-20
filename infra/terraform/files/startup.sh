#!/usr/bin/env bash
# ============================================================================
# CampusDesk VM startup script — rendered by Terraform (see vm.tf).
#
# Runs on EVERY boot, so every step is idempotent and guarded by a sentinel.
#
# NOTE: this file is a Terraform `templatefile`. Shell expansions are written
# as $${VAR} so Terraform leaves them alone; plain $${var}-style references are
# Terraform at plan time.
# ============================================================================
set -euo pipefail
exec > >(tee -a /var/log/campusdesk-startup.log) 2>&1
echo "=== campusdesk startup $(date -u +%FT%TZ) ==="

PROJECT="${project}"
REGION="${region}"
DOMAIN="${domain}"
ENVIRONMENT="${environment}"
REGISTRY="${registry}"
SECRET_PREFIX="${secret_prefix}"
BACKUP_BUCKET="${backup_bucket}"
SQL_INSTANCE="${instance_name}"
SUPER_ADMIN_EMAIL="${super_admin_email}"

APP_DIR=/opt/campusdesk
SENTINEL="$APP_DIR/.provisioned"

mkdir -p "$APP_DIR"

# --- 1. swap ------------------------------------------------------------------
# e2-micro has 1 GB of RAM. The Next.js standalone server plus the API plus
# Postgres client pools will OOM without swap; 2 GB is the practical minimum.
if [[ ! -f /swapfile ]]; then
  echo "creating 2 GB swapfile"
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  # Prefer real memory; only swap under genuine pressure.
  sysctl -w vm.swappiness=10
  sysctl -w vm.overcommit_memory=1
  grep -q '^vm.swappiness' /etc/sysctl.d/99-campusdesk.conf 2>/dev/null || {
    printf 'vm.swappiness=10\nvm.overcommit_memory=1\n' > /etc/sysctl.d/99-campusdesk.conf
  }
fi

# --- 2. docker ----------------------------------------------------------------
if ! command -v docker >/dev/null 2>&1; then
  echo "installing docker"
  apt-get update -qq
  DEBIAN_FRONTEND=noninteractive apt-get install -yqq \
    ca-certificates curl gnupg jq rsync netcat-openbsd postgresql-client
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
    | gpg --dearmor --yes -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -qq
  DEBIAN_FRONTEND=noninteractive apt-get install -yqq \
    docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
systemctl enable --now docker

# --- 3. sshd hardening --------------------------------------------------------
# Password auth off: OS Login supplies identity, keys are never on disk here.
if [[ ! -f /etc/ssh/sshd_config.d/99-campusdesk.conf ]]; then
  cat > /etc/ssh/sshd_config.d/99-campusdesk.conf <<'SSHEOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
MaxAuthTries 3
LoginGraceTime 20
X11Forwarding no
AllowAgentForwarding no
AllowTcpForwarding no
ClientAliveInterval 300
ClientAliveCountMax 2
SSHEOF
  sshd -t && systemctl reload ssh
fi

# --- 4. automatic security updates -------------------------------------------
if ! dpkg -s unattended-upgrades >/dev/null 2>&1; then
  DEBIAN_FRONTEND=noninteractive apt-get install -yqq unattended-upgrades apt-listchanges
  dpkg-reconfigure -f noninteractive unattended-upgrades
fi

# --- 5. application layout ----------------------------------------------------
# No host directory for uploads: docker-compose.gcp.yml mounts them as the `uploads`
# named volume, which lives under /var/lib/docker on the boot disk. Nothing backs
# that volume up (the snapshot schedule was dropped): if this disk is ever lost,
# attachments uploaded since the last deploy are lost with it. See
# docs/GCP-TERRAFORM.md §6.
mkdir -p /var/backups/campusdesk
chmod 750 "$APP_DIR"

# --- 6. registry auth ---------------------------------------------------------
# The VM's service account pulls images. `gcloud auth configure-docker` writes a
# credential helper into root's docker config; do it once.
if [[ ! -f "$SENTINEL" ]]; then
  gcloud auth configure-docker "$${REGISTRY%%/*}" --quiet
fi

# --- 7. render .env from Secret Manager ---------------------------------------
cat > "$APP_DIR/render-env.sh" <<ENVEOF
#!/usr/bin/env bash
# Rebuilds $APP_DIR/.env from Secret Manager. Contains secrets, so 0600 and
# owned by root; the compose file reads it as root.
set -euo pipefail
PROJECT="$PROJECT"
PREFIX="$SECRET_PREFIX"
OUT="$APP_DIR/.env"
umask 077

secret() { gcloud secrets versions access latest --secret="\$1" --project="\$PROJECT" --quiet; }

cat > "\$OUT" <<EOF
NODE_ENV=production
DOMAIN=$DOMAIN
APP_URL=https://$DOMAIN

DATABASE_URL=\$(secret "\$PREFIX-database-url")
JWT_ACCESS_SECRET=\$(secret "\$PREFIX-jwt-access-secret")
JWT_REFRESH_SECRET=\$(secret "\$PREFIX-jwt-refresh-secret")
JWT_ACCESS_TTL=15m
JWT_REFRESH_TTL_DAYS=30

INTERNAL_TOKEN=\$(secret "\$PREFIX-internal-token")
SUPER_ADMIN_EMAIL=$SUPER_ADMIN_EMAIL
SUPER_ADMIN_PASSWORD=\$(secret "\$PREFIX-super-admin-password")

PORT=4000
CORS_ORIGIN=https://$DOMAIN
UPLOAD_DIR=/var/lib/campusdesk/uploads
MAX_UPLOAD_MB=10
RATE_LIMIT_TTL=60
RATE_LIMIT_MAX=120
SEED_DEMO=false
NEXT_PUBLIC_API_URL=https://$DOMAIN/api/v1
API_INTERNAL_URL=http://api:4000/api/v1
BACKUP_BUCKET=$BACKUP_BUCKET
SQL_INSTANCE=$SQL_INSTANCE
IMAGE_REGISTRY=$REGISTRY
EOF

chmod 600 "\$OUT"
echo "rendered \$OUT"
ENVEOF
chmod 700 "$APP_DIR/render-env.sh"
"$APP_DIR/render-env.sh"

# --- 8. backups ---------------------------------------------------------------
# Cloud SQL takes its own automated backups with PITR. This adds an off-box
# pg_dump so a catastrophic instance deletion still leaves a portable archive.
#
# backup.sh is not written by this script: the deploy watcher in section 9
# fetches it from the repository at the commit being deployed. Until the first
# pipeline run the file is absent, and there is nothing to dump anyway — the
# database stays empty until that same run executes `prisma migrate deploy`.
# The `-x` guard keeps those nights out of the log instead of recording a
# spurious failure.
cat > /etc/cron.d/campusdesk-backup <<CRONEOF
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
15 3 * * * root [ -x $APP_DIR/backup.sh ] && $APP_DIR/backup.sh >> /var/backups/campusdesk/backup.log 2>&1
CRONEOF
chmod 644 /etc/cron.d/campusdesk-backup

# Weekly image/volume prune: a 30 GB disk fills with dangling build layers fast.
#
# `--volumes=false` is deliberate and must not be "tidied up". What fills the disk
# is build cache, not volumes, and the `uploads` named volume holds every student
# attachment. `docker system prune --volumes` deletes any volume not currently
# referenced by a container, and a deploy recreates containers — so a prune that
# lands mid-rollout destroys uploaded files permanently. Cloud SQL backs up the
# database; nothing backs up that volume.
cat > /etc/cron.d/campusdesk-prune <<CRONEOF
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
30 4 * * 0 root docker system prune -af --volumes=false --filter "until=168h" >/var/log/campusdesk-prune.log 2>&1
CRONEOF
chmod 644 /etc/cron.d/campusdesk-prune

# --- 9. deploy watcher --------------------------------------------------------
# Deployment is pull-based through the deploy bucket: Cloud Build publishes the
# runtime files under deploy/<commit-sha>/ and then flips deploy/request.txt
# ("<commit-sha>:<image-tag>"). This watcher notices, downloads the payload with
# the instance's own service-account token (objectViewer on that bucket, via
# private Google access — no external IP needed), pulls the images and rolls
# them out. Every instance in the MIG polls the same object, so new/recreated
# instances converge on the current release without any per-instance step.
# This is the ONLY deploy path when iap_ssh_enabled = false — org-gated projects
# cannot grant roles/iap.securedTunnelUser, so no SSH exists. The instance never
# accepts an inbound connection to deploy; everything is outbound.
#
# Progress is published as guest attributes (campusdesk/deployed-request and
# campusdesk/deploy-error), which the instance can write without any IAM role
# and Cloud Build reads back to decide green/red.
cat > "$APP_DIR/deploy-watcher.sh" <<'WATCHEOF'
#!/usr/bin/env bash
set -uo pipefail
APP_DIR=/opt/campusdesk
DEPLOY_BUCKET="${deploy_bucket}"
STORAGE="https://storage.googleapis.com/storage/v1/b/$DEPLOY_BUCKET/o"
MD="http://metadata.google.internal/computeMetadata/v1/instance"
HDR="Metadata-Flavor: Google"
LOG=/var/log/campusdesk-deploy.log

guest_set() {
  curl -sf -X PUT -H "$HDR" --data "$2" \
    "$MD/guest-attributes/campusdesk/$1" >/dev/null || true
}

# Short-lived OAuth token for this instance's own service account, which is a
# read-only viewer of the deploy bucket — nothing else.
gcs_token() {
  curl -sf -H "$HDR" "$MD/service-accounts/default/token" \
    | sed -n 's/.*"access_token":"\([^"]*\)".*/\1/p'
}

# gcs_get <url-encoded object path> <token> <outfile>
gcs_get() {
  curl -sf -H "Authorization: Bearer $2" "$STORAGE/$1?alt=media" -o "$3"
}

deploy_request() {
  local req="$1" ref tag base token
  ref="$${req%%:*}"
  tag="$${req#*:}"
  token=$(gcs_token)
  [[ -n "$token" ]] || { echo "no service-account token"; return 1; }
  base="deploy%2F$ref%2F"
  echo "==> fetching runtime files for $ref from gs://$DEPLOY_BUCKET"
  mkdir -p "$APP_DIR/infra/caddy"
  gcs_get "$${base}docker-compose.gcp.yml" "$token" "$APP_DIR/docker-compose.gcp.yml.new" || return 1
  gcs_get "$${base}Caddyfile"              "$token" "$APP_DIR/infra/caddy/Caddyfile.new"  || return 1
  gcs_get "$${base}deploy.sh"              "$token" "$APP_DIR/deploy.sh.new"              || return 1
  gcs_get "$${base}backup.sh"              "$token" "$APP_DIR/backup.sh.new"              || return 1
  mv "$APP_DIR/docker-compose.gcp.yml.new" "$APP_DIR/docker-compose.gcp.yml"
  mv "$APP_DIR/infra/caddy/Caddyfile.new"  "$APP_DIR/infra/caddy/Caddyfile"
  mv "$APP_DIR/deploy.sh.new"              "$APP_DIR/deploy.sh"
  mv "$APP_DIR/backup.sh.new"              "$APP_DIR/backup.sh"
  chmod 700 "$APP_DIR/deploy.sh" "$APP_DIR/backup.sh"
  echo "==> deploying image tag $tag"
  IMAGE_TAG="$tag" "$APP_DIR/deploy.sh"
}

FAILED=""
NEXT_RETRY=0
while true; do
  TOKEN=$(gcs_token)
  REQ=""
  if [[ -n "$TOKEN" ]]; then
    REQ=$(curl -sf -H "Authorization: Bearer $TOKEN" \
          "$STORAGE/deploy%2Frequest.txt?alt=media" 2>/dev/null | tr -d '\n' || true)
  fi
  DONE=$(cat "$APP_DIR/.deployed-request" 2>/dev/null || true)
  if [[ -n "$REQ" && "$REQ" != "$DONE" ]]; then
    NOW=$(date +%s)
    if [[ "$REQ" != "$FAILED" || "$NOW" -ge "$NEXT_RETRY" ]]; then
      echo "=== deploy-request $REQ $(date -u +%FT%TZ) ===" >> "$LOG"
      if deploy_request "$REQ" >> "$LOG" 2>&1; then
        echo "$REQ" > "$APP_DIR/.deployed-request"
        # Pin .env at the deployed tag so a reboot re-deploys the same version
        # (startup section 10 runs deploy.sh, which now requires IMAGE_TAG).
        TAG_PART="$${REQ#*:}"
        if [[ -f "$APP_DIR/.env" ]]; then
          grep -v '^IMAGE_TAG=' "$APP_DIR/.env" > "$APP_DIR/.env.tmp" || true
          echo "IMAGE_TAG=$TAG_PART" >> "$APP_DIR/.env.tmp"
          mv "$APP_DIR/.env.tmp" "$APP_DIR/.env"
          chmod 600 "$APP_DIR/.env"
        fi
        FAILED=""
        guest_set deployed-request "$REQ"
        guest_set deploy-error "none"
        echo "=== deployed $REQ ===" >> "$LOG"
      else
        rc=$?
        FAILED="$REQ"
        NEXT_RETRY=$(( $(date +%s) + 300 ))
        # No SSH on this box, so ship the log tail back through the guest
        # attribute (values cap at 512 bytes — keep the tail under that).
        TAIL=$(tail -c 340 "$LOG" | tr '\n' '~')
        guest_set deploy-error "$REQ (exit $rc) $TAIL"
        echo "=== FAILED $REQ (exit $rc), retry in 300s ===" >> "$LOG"
      fi
    fi
  fi
  sleep 15
done
WATCHEOF
chmod 700 "$APP_DIR/deploy-watcher.sh"

cat > /etc/systemd/system/campusdesk-deploy-watcher.service <<UNITEOF
[Unit]
Description=CampusDesk bucket-pull deploy watcher
After=network-online.target docker.service
Wants=network-online.target

[Service]
ExecStart=/usr/bin/bash $APP_DIR/deploy-watcher.sh
Restart=always
RestartSec=15

[Install]
WantedBy=multi-user.target
UNITEOF
chmod 644 /etc/systemd/system/campusdesk-deploy-watcher.service
systemctl daemon-reload
systemctl enable --now campusdesk-deploy-watcher.service

touch "$SENTINEL"

# --- 10. first deploy ---------------------------------------------------------
# If Cloud Build has already pushed images AND runtime files are on disk (from a
# previous watcher deploy), come up now rather than waiting for the next
# pipeline run. On a fresh VM deploy.sh does not exist yet and this is a no-op:
# the watcher does the first deploy when Cloud Build writes deploy-request.
if [[ -x "$APP_DIR/deploy.sh" ]]; then
  "$APP_DIR/deploy.sh" || echo "first deploy deferred to the watcher"
fi

echo "=== campusdesk startup complete $(date -u +%FT%TZ) ==="
