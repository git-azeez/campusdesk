#!/usr/bin/env bash
# ============================================================================
# CampusDesk — VM bootstrap. Runs ON the VM (Ubuntu 24.04).
# Installs Docker, adds 2 GB swap (mandatory on a 1 GB e2-micro), and applies
# baseline hardening. Idempotent.
#
#   From your laptop:  ./infra/gcp/bootstrap-remote.sh
#   Already on the VM: sudo ./infra/gcp/bootstrap.sh
# ============================================================================
set -euo pipefail

if [[ -n "${1:-}" && "$1" == "--local" ]]; then
  exec sudo -E bash "$0"
fi

log() { printf '\033[1;32m==>\033[0m %s\n' "$*"; }

log "Updating package index"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq

# --- 1. swap: 1 GB RAM is not enough for `next build` + postgres + node -------
if ! swapon --show | grep -q .; then
  log "Creating 2 GB swapfile"
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  # Keep swap as an emergency valve only; prefer page cache.
  echo 'vm.swappiness=10' > /etc/sysctl.d/99-campusdesk.conf
  echo 'vm.overcommit_memory=1' >> /etc/sysctl.d/99-campusdesk.conf
  sysctl --system >/dev/null
else
  log "Swap already present: $(swapon --show=NAME,SIZE --noheadings | tr -s ' ')"
fi

# --- 2. docker + compose plugin ---------------------------------------------
if ! command -v docker >/dev/null 2>&1; then
  log "Installing Docker Engine + Compose plugin"
  apt-get install -y -qq ca-certificates curl gnupg
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] \
https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -qq
  apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
else
  log "Docker already installed: $(docker --version)"
fi
systemctl enable --now docker

# --- 3. baseline hardening ---------------------------------------------------
log "Applying hardening"
apt-get install -y -qq unattended-upgrades ufw fail2ban

# Let Caddy (80/443) and SSH through; the compose file already binds app ports
# to 127.0.0.1, so UFW is a second layer rather than the only one.
ufw allow OpenSSH >/dev/null
ufw allow 80/tcp  >/dev/null
ufw allow 443/tcp >/dev/null
ufw --force enable >/dev/null

cat > /etc/ssh/sshd_config.d/99-campusdesk.conf <<'SSHEOF'
PasswordAuthentication no
PermitRootLogin no
MaxAuthTries 3
ClientAliveInterval 300
ClientAliveCountMax 2
SSHEOF
systemctl reload ssh || systemctl reload sshd || true

cat > /etc/apt/apt.conf.d/20auto-upgrades <<'UUEOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
UUEOF

# --- 4. deploy user + dirs ---------------------------------------------------
if ! id -u campusdesk >/dev/null 2>&1; then
  log "Creating 'campusdesk' service user"
  useradd --system --create-home --shell /usr/sbin/nologin campusdesk || true
fi
mkdir -p /opt/campusdesk /var/lib/campusdesk/uploads
chown -R campusdesk:campusdesk /var/lib/campusdesk

# --- 5. disk hygiene (the #1 cause of a dead small VM) -----------------------
cat > /etc/cron.d/campusdesk-prune <<'CRONEOF'
# Reclaim Docker disk weekly; a full 30 GB disk silently kills the API.
0 4 * * 0 root docker system prune -af --volumes=false --filter "until=168h" >/var/log/campusdesk-prune.log 2>&1
CRONEOF

# --- 6. nightly database backup ---------------------------------------------
# This cron is what makes the "RPO 24 hours" statement on the security page
# true instead of aspirational. It points into the deployed source tree, so it
# only fires once deploy.sh has run; the guard keeps it silent until then.
# Set BACKUP_BUCKET in /opt/campusdesk/src/.env to get an off-box copy — without
# one, backups are local and die with the VM disk.
mkdir -p /var/backups/campusdesk
cat > /etc/cron.d/campusdesk-backup <<'CRONEOF'
# Nightly pg_dump at 03:15 UTC, 30-day local retention, optional off-box copy.
15 3 * * * root B=$(grep -E '^BACKUP_BUCKET=' /opt/campusdesk/src/.env 2>/dev/null | cut -d= -f2-); if [ -x /opt/campusdesk/src/infra/gcp/backup.sh ]; then BACKUP_BUCKET="$B" /opt/campusdesk/src/infra/gcp/backup.sh >/dev/null 2>&1; fi
CRONEOF
chmod 644 /etc/cron.d/campusdesk-backup /etc/cron.d/campusdesk-prune
log "Backup cron installed (03:15 UTC daily) — set BACKUP_BUCKET in .env for an off-box copy"

log "Bootstrap complete."
echo "  RAM : $(free -h | awk '/^Mem:/{print $2}')   Swap: $(free -h | awk '/^Swap:/{print $2}')"
echo "  Disk: $(df -h / | awk 'NR==2{print $4" free of "$2}')"
echo "Next: run ./infra/gcp/deploy.sh from your laptop."
