#!/usr/bin/env bash
# ============================================================================
# Runs ON the VM. Pulls the images Cloud Build pushed and rolls them out.
#
#   /opt/campusdesk/deploy.sh                  # deploy the tag in .env
#   IMAGE_TAG=abc1234 /opt/campusdesk/deploy.sh # deploy a specific tag
#
# Zero-downtime-ish: compose recreates only the containers whose image changed.
# Downtime is a few seconds per service.
# ============================================================================
set -euo pipefail

APP_DIR=/opt/campusdesk
cd "$APP_DIR"

[[ -f .env ]] || { echo "no $APP_DIR/.env — run render-env.sh first" >&2; exit 1; }

# shellcheck disable=SC1091
set -a; . ./.env; set +a

# No mutable `latest` exists — the registry enforces tag immutability, so the
# tag must come from the watcher (IMAGE_TAG=<sha> deploy.sh) or from .env,
# which the watcher keeps pinned to the last successfully deployed tag.
IMAGE_TAG="${IMAGE_TAG:?IMAGE_TAG must be set to an immutable commit tag (in .env or the environment)}"
export IMAGE_TAG

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.gcp.yml}"
[[ -f "$COMPOSE_FILE" ]] || { echo "missing $APP_DIR/$COMPOSE_FILE" >&2; exit 1; }

compose() { docker compose --env-file .env -f "$COMPOSE_FILE" --profile proxy "$@"; }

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
docker logs --tail=100 campusdesk-api >&2 || true
exit 1
