#!/usr/bin/env bash
# ============================================================================
# Nightly off-box backup of the Cloud SQL database.
#
# Cloud SQL already keeps automated backups with point-in-time recovery. This
# adds something those do not give you: a portable, self-contained pg_dump that
# survives the deletion of the Cloud SQL instance, and that you can restore into
# any Postgres 16 — including a self-hosted one if you ever leave GCP.
#
# Runs from /etc/cron.d/campusdesk-backup at 03:15 UTC, which is 15 minutes
# after Cloud SQL's own 03:00 automated backup window.
# ============================================================================
set -uo pipefail

APP_DIR=/opt/campusdesk
BACKUP_DIR=/var/backups/campusdesk
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT="${BACKUP_DIR}/campusdesk-${STAMP}.dump"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
MIN_SANE_BYTES=1024

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

say() { printf '%s %s\n' "$(date -u +%FT%TZ)" "$*"; }
die() { say "FATAL: $*"; exit 1; }

# --- 0. configuration ---------------------------------------------------------
[[ -f "${APP_DIR}/.env" ]] || die "${APP_DIR}/.env missing"
# Parse .env without evaluating it: secret values may contain characters (> ,
# $, quotes) that break `source` — see deploy.sh for the full story.
while IFS= read -r line; do
  [[ "$line" =~ ^[A-Za-z_][A-Za-z0-9_]*= ]] || continue
  key="${line%%=*}"
  [[ -n "${!key+x}" ]] && continue
  export "$key=${line#*=}"
done < "${APP_DIR}/.env"

[[ -n "${DATABASE_URL:-}" ]] || die "DATABASE_URL is empty"
if [[ -z "${BACKUP_BUCKET:-}" ]]; then
  say "WARN: BACKUP_BUCKET is empty — the dump stays on this VM and dies with its disk."
fi

# --- 1. disk guard ------------------------------------------------------------
# A backup that fills the disk takes the application down with it.
usage="$(df -P "$BACKUP_DIR" | awk 'NR==2 {gsub("%","",$5); print $5}')"
if [[ "${usage:-0}" -ge 85 ]]; then
  say "WARN: backup disk is ${usage}% full — pruning oldest dumps before writing"
  find "$BACKUP_DIR" -name 'campusdesk-*.dump' -print0 \
    | sort -z | head -z -n -3 | xargs -0 -r rm -f
fi

# --- 2. dump ------------------------------------------------------------------
say "dumping ${SQL_INSTANCE:-cloudsql} -> ${OUT}"
# -Fc (custom format) is compressed and allows selective restore.
# --no-owner/--no-privileges keeps the dump portable across roles.
PGCONNECT_TIMEOUT=30 pg_dump "$DATABASE_URL" \
  --format=custom --no-owner --no-privileges --verbose \
  --file="$OUT" 2>>"${BACKUP_DIR}/backup.log" \
  || die "pg_dump failed"

size="$(stat -c%s "$OUT" 2>/dev/null || echo 0)"
if [[ "$size" -lt "$MIN_SANE_BYTES" ]]; then
  rm -f "$OUT"
  die "dump is ${size} bytes, under the ${MIN_SANE_BYTES}-byte sanity floor — refusing to upload"
fi
chmod 600 "$OUT"
say "dump written: ${size} bytes"

# --- 3. verify ----------------------------------------------------------------
# An unverified archive is not a backup, it is a hope. pg_restore --list parses
# the table of contents without touching a database, so a truncated or corrupt
# dump fails here rather than at 3am during a real restore.
if pg_restore --list "$OUT" > "${BACKUP_DIR}/.toc" 2>>"${BACKUP_DIR}/backup.log"; then
  tables="$(grep -c 'TABLE ' "${BACKUP_DIR}/.toc" || true)"
  say "archive verified: ${tables} table entries in the TOC"
  if [[ "${tables:-0}" -lt 10 ]]; then
    rm -f "$OUT"
    die "only ${tables} tables in the archive — the schema has 13; refusing to keep a partial dump"
  fi
else
  rm -f "$OUT"
  die "pg_restore --list could not read the archive — it is corrupt"
fi
rm -f "${BACKUP_DIR}/.toc"

# --- 4. off-box copy ----------------------------------------------------------
if [[ -n "${BACKUP_BUCKET:-}" ]]; then
  dest="gs://${BACKUP_BUCKET}/db/campusdesk-${STAMP}.dump"
  if command -v gsutil >/dev/null 2>&1; then
    gsutil -q cp "$OUT" "$dest" || die "upload to ${dest} failed"
  elif gcloud storage cp "$OUT" "$dest" 2>/dev/null; then
    :
  else
    die "upload to ${dest} failed"
  fi
  say "uploaded to ${dest}"
  # Remove the local copy only after the upload is confirmed, so a failed
  # upload never leaves the VM with no backup at all.
  rm -f "$OUT"
else
  say "kept locally at ${OUT} (no bucket configured)"
fi

# --- 5. retention -------------------------------------------------------------
# Off-box retention is owned by Terraform (see infra/terraform/storage.tf), which
# sets a Delete-at-30-days lifecycle rule plus a 7-day noncurrent-version rule on
# the bucket. It is deliberately NOT done here: the VM's service account holds
# only roles/storage.objectCreator, so it cannot list, delete or reconfigure
# anything in the bucket. An attacker who compromises the API can add a backup
# and cannot erase one.
find "$BACKUP_DIR" -name 'campusdesk-*.dump' -mtime "+${RETENTION_DAYS}" -delete 2>/dev/null || true

say "backup complete"
