#!/usr/bin/env bash
# ============================================================================
# Runs ON the VM. Pulls the images Cloud Build pushed and rolls them out.
#
#   /opt/campusdesk/deploy.sh                  # deploy the tag in .env
#   IMAGE_TAG=abc1234 /opt/campusdesk/deploy.sh # deploy a specific tag
#
# Zero-downtime-ish: compose recreates only the containers whose image changed.
# Downtime is a few seconds per service.
#
# On ANY failure this ships a diagnostics bundle (docker logs, ps, memory,
# dmesg) to gs://$BACKUP_BUCKET/diag/ — there is no SSH on this box, and the
# guest-attribute tail alone cannot show why a container crash-loops. Read it
# from Cloud Shell with:  gcloud storage cat gs://<bucket>/diag/deploy-fail-*.log
# ============================================================================
# -E (errtrace) is load-bearing: without it the ERR trap is NOT inherited by
# shell functions, and `compose up` is a function call — the failure that this
# whole diag path exists for would exit silently (proven on the VM: trap never
# fired, no bundle, no upload, guest attribute showed only compose's error).
set -Eeuo pipefail

APP_DIR=/opt/campusdesk
cd "$APP_DIR"

# --- failure diagnostics ------------------------------------------------------
diag() {
  # Clear the trap first: with -E it is inherited by this function, and the
  # bundle below runs commands that legitimately fail (docker logs on
  # containers that never started) — each would re-enter diag recursively.
  trap - ERR
  set +e
  local rc="$1" out=/tmp/campusdesk-diag.log stamp token
  stamp="$(date -u +%Y%m%dT%H%M%SZ)"
  {
    echo "== campusdesk deploy failure rc=$rc tag=${IMAGE_TAG:-unset} host=$(hostname) at $stamp"
    echo; echo "== free -m";                free -m
    echo; echo "== df -h /";                df -h /
    echo; echo "== docker ps -a";           docker ps -a
    echo; echo "== compose network";        docker network inspect campusdesk_default 2>&1 | grep -E '"Name"|"Subnet"'
    echo; echo "== dmesg tail (OOM check)"; dmesg 2>/dev/null | tail -30
    echo; echo "== docker logs campusdesk-api (tail 300)"
    docker logs --tail=300 campusdesk-api 2>&1
    echo; echo "== docker logs campusdesk-web (tail 60)"
    docker logs --tail=60 campusdesk-web 2>&1
    echo; echo "== docker logs campusdesk-proxy (tail 60)"
    docker logs --tail=60 campusdesk-proxy 2>&1
    echo; echo "== docker inspect campusdesk-api (state)"
    docker inspect campusdesk-api --format 'ExitCode={{.State.ExitCode}} OOMKilled={{.State.OOMKilled}} Error={{.State.Error}} Restarting={{.State.Restarting}} RestartCount={{.RestartCount}}' 2>&1
  } > "$out" 2>&1

  # The VM's service account holds roles/storage.objectCreator on the backup
  # bucket — enough to PUT a new object, which is all this needs.
  if [[ -n "${BACKUP_BUCKET:-}" ]]; then
    token="$(curl -sf -H 'Metadata-Flavor: Google' \
      http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token \
      | sed -n 's/.*"access_token":"\([^"]*\)".*/\1/p')"
    if [[ -n "$token" ]] && curl -sf -X POST \
        -H "Authorization: Bearer $token" -H 'Content-Type: text/plain' \
        --data-binary @"$out" \
        "https://storage.googleapis.com/upload/storage/v1/b/$BACKUP_BUCKET/o?uploadType=media&name=diag%2Fdeploy-fail-$stamp.log" \
        >/dev/null; then
      # Last line on stderr so it lands in the deploy-error guest attribute.
      echo "diag uploaded: gs://$BACKUP_BUCKET/diag/deploy-fail-$stamp.log" >&2
    else
      echo "diag upload FAILED — bundle kept at $out" >&2
    fi
  fi
  exit "$rc"
}
trap 'diag $?' ERR

[[ -f .env ]] || { echo "no $APP_DIR/.env — run render-env.sh first" >&2; diag 1; }

# .env carries generated secrets, and a secret may contain any printable
# character — sourcing the file as shell code dies with "syntax error near
# unexpected token" on values containing >, $ or quotes (this is what the
# watcher's exit 2 was). Parse KEY=VALUE lines without evaluating them instead;
# docker compose --env-file reads the file directly and never goes through a
# shell, so exporting here is only for this script's own use.
# Environment wins over .env: the watcher invokes `IMAGE_TAG=<tag> deploy.sh`
# and the IMAGE_TAG pinned in .env (the reboot path) must not override that.
while IFS= read -r line; do
  [[ "$line" =~ ^[A-Za-z_][A-Za-z0-9_]*= ]] || continue
  key="${line%%=*}"
  [[ -n "${!key+x}" ]] && continue
  export "$key=${line#*=}"
done < .env

# No mutable `latest` exists — the registry enforces tag immutability, so the
# tag must come from the watcher (IMAGE_TAG=<sha> deploy.sh) or from .env,
# which the watcher keeps pinned to the last successfully deployed tag.
if [[ -z "${IMAGE_TAG:-}" ]]; then
  echo "IMAGE_TAG must be set to an immutable commit tag (in .env or the environment)" >&2
  diag 1
fi
export IMAGE_TAG

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.gcp.yml}"
[[ -f "$COMPOSE_FILE" ]] || { echo "missing $APP_DIR/$COMPOSE_FILE" >&2; diag 1; }

compose() { docker compose --env-file .env -f "$COMPOSE_FILE" --profile proxy "$@"; }

# One-time repair: before the compose file pinned its subnet, the project
# network auto-assigned 172.18.0.0/20 out of Docker's default pool — the same
# range GCP carved Cloud SQL's private IP from, so the local bridge hijacked
# every packet to the database (Prisma P1001). Tear the stale network down only
# when it disagrees with the pinned subnet; the next compose command recreates
# it. Keep in sync with networks.default.ipam in docker-compose.gcp.yml.
NET_SUBNET="$(docker network inspect campusdesk_default --format '{{(index .IPAM.Config 0).Subnet}}' 2>/dev/null || true)"
if [[ -n "$NET_SUBNET" && "$NET_SUBNET" != "192.168.231.0/24" ]]; then
  echo "==> recreating project network: ${NET_SUBNET} overlaps the Cloud SQL private range"
  compose down --remove-orphans
fi

echo "==> authenticating to ${IMAGE_REGISTRY%%/*}"
gcloud auth configure-docker "${IMAGE_REGISTRY%%/*}" --quiet

echo "==> pulling ${IMAGE_REGISTRY}/api:${IMAGE_TAG} and web:${IMAGE_TAG}"
compose pull

echo "==> migrating the database"
# `migrate deploy` is idempotent and refuses to touch data: it applies pending
# migrations only. `migrate reset` must never run here.
#
# Run through compose rather than a bare `docker run` so the project network is
# created if this is the first deploy on a fresh VM.
compose run --rm --no-deps api npx prisma migrate deploy

echo "==> starting"
compose up -d --remove-orphans

echo "==> waiting for health"
for i in $(seq 1 30); do
  if curl -fsS --max-time 5 http://127.0.0.1:4000/health >/dev/null 2>&1; then
    echo "healthy after $((i * 5))s"
    compose ps
    exit 0
  fi
  sleep 5
done

echo "!! API did not become healthy within 150s" >&2
compose ps >&2
diag 1
