#!/usr/bin/env bash
# ============================================================================
# CampusDesk — nightly database backup with off-box copy.
#
# Installed as a cron job by infra/gcp/bootstrap.sh. This is what makes the
# "RPO 24 hours" statement on the security page true rather than aspirational:
# without an off-box copy, losing the VM disk loses the only copy of the data.
#
# Cost: a Postgres dump for a university-sized desk is tens of MB. Cloud
# Storage nearline is ~$0.01/GB-month, so this is effectively free. Set
# BACKUP_BUCKET to enable the off-box copy; without it backups stay local
# (better than nothing, but they die with the disk).
#
# Manual run:  sudo /opt/campusdesk/backup.sh
# ============================================================================
set -uo pipefail

COMPOSE_DIR="${COMPOSE_DIR:-/opt/campusdesk/src}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/campusdesk}"
BACKUP_BUCKET="${BACKUP_BUCKET:-}"          # e.g. campusdesk-backups-eu
RETENTION_DAYS="${RETENTION_DAYS:-30}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
FILE="${BACKUP_DIR}/campusdesk-${STAMP}.dump"
LOG="${BACKUP_DIR}/backup.log"

COMPOSE="docker compose --env-file ${COMPOSE_DIR}/.env -f ${COMPOSE_DIR}/docker-compose.yml -f ${COMPOSE_DIR}/docker-compose.prod.yml"

log() { printf '%s %s\n' "$(date -u +%FT%TZ)" "$*" | tee -a "$LOG"; }

mkdir -p "$BACKUP_DIR"

# --- 1. dump -----------------------------------------------------------------
log "START backup -> ${FILE}"
if (cd "$COMPOSE_DIR" && $COMPOSE exec -T db pg_dump -U campusdesk -Fc campusdesk) > "$FILE" 2>>"$LOG"; then
  SIZE=$(stat -c%s "$FILE" 2>/dev/null || stat -f%z "$FILE" 2>/dev/null || echo 0)
  if [[ "$SIZE" -lt 1024 ]]; then
    log "FAIL dump is ${SIZE} bytes — too small to be a real database, keeping it for inspection"
    exit 1
  fi
  log "OK dump written (${SIZE} bytes)"
else
  log "FAIL pg_dump exited non-zero"
  rm -f "$FILE"
  exit 1
fi

# --- 2. verify the dump is restorable ---------------------------------------
# A backup that cannot be listed is not a backup.
if command -v pg_restore >/dev/null 2>&1; then
  if pg_restore --list "$FILE" >/dev/null 2>>"$LOG"; then
    log "OK archive verified with pg_restore --list"
  else
    log "FAIL archive is corrupt — pg_restore --list rejected it"
    exit 1
  fi
else
  # No client tools on the host: verify inside the db container instead.
  if (cd "$COMPOSE_DIR" && $COMPOSE exec -T db sh -c 'cat > /tmp/verify.dump && pg_restore --list /tmp/verify.dump >/dev/null && rm -f /tmp/verify.dump') < "$FILE" 2>>"$LOG"; then
    log "OK archive verified inside the db container"
  else
    log "FAIL archive could not be verified"
    exit 1
  fi
fi

# --- 3. off-box copy --------------------------------------------------------
if [[ -n "$BACKUP_BUCKET" ]]; then
  if command -v gsutil >/dev/null 2>&1; then
    GS="gsutil"
  elif command -v gcloud >/dev/null 2>&1; then
    GS="gcloud storage"
  else
    GS=""
  fi
  if [[ -n "$GS" ]]; then
    if $GS cp "$FILE" "gs://${BACKUP_BUCKET}/db/${FILE##*/}" >>"$LOG" 2>&1; then
      log "OK copied off-box to gs://${BACKUP_BUCKET}/db/"
    else
      # Local copy still exists, so this is a degradation, not data loss.
      log "WARN off-box copy failed — local copy retained at ${FILE}"
    fi
  else
    log "WARN neither gsutil nor gcloud found — skipping off-box copy"
  fi
else
  log "WARN BACKUP_BUCKET is empty — backups are LOCAL ONLY and die with the VM disk"
fi

# --- 4. retention ------------------------------------------------------------
find "$BACKUP_DIR" -name 'campusdesk-*.dump' -mtime +"$RETENTION_DAYS" -print -delete 2>>"$LOG" | while read -r f; do
  log "PRUNE removed ${f} (older than ${RETENTION_DAYS} days)"
done
if [[ -n "$BACKUP_BUCKET" ]] && command -v gsutil >/dev/null 2>&1; then
  gsutil -m rm "gs://${BACKUP_BUCKET}/db/campusdesk-*.dump" >>"$LOG" 2>&1 || true
  log "NOTE remote retention is best handled by a bucket lifecycle rule (see DEPLOYMENT.md)"
fi

# --- 5. disk guard -----------------------------------------------------------
# Backups must never be the thing that fills the disk and kills the app.
USED=$(df --output=pcent / | tail -1 | tr -dc '0-9')
if [[ "${USED:-0}" -ge 85 ]]; then
  log "WARN root filesystem is ${USED}% full — prune old backups or grow the disk"
fi

log "DONE"
