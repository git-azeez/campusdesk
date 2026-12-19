#!/usr/bin/env bash
# ============================================================================
# CampusDesk — bootstrap the VM from your laptop (no manual SSH copy/paste).
#   ./infra/gcp/bootstrap-remote.sh
# Uses the IAP tunnel, so port 22 is never exposed to the internet.
# ============================================================================
set -euo pipefail
cd "$(dirname "$0")/../.."

PROJECT="${PROJECT:-$(gcloud config get-value project 2>/dev/null)}"
ZONE="${ZONE:-us-west1-a}"
VM="${VM:-campusdesk-vm}"
IAP="${IAP:---tunnel-through-iap}"

echo "==> Copying bootstrap.sh to ${VM} (${ZONE})"
gcloud compute scp infra/gcp/bootstrap.sh "${VM}:/tmp/bootstrap.sh" \
  --zone="$ZONE" --project="$PROJECT" $IAP --quiet

echo "==> Running bootstrap on the VM (takes 3-6 min)"
gcloud compute ssh "${VM}" --zone="$ZONE" --project="$PROJECT" $IAP --quiet \
  --command="sudo DEBIAN_FRONTEND=noninteractive bash /tmp/bootstrap.sh && sudo usermod -aG docker \$USER"

echo
echo "==> Bootstrap done."
echo "    Next: ./infra/gcp/deploy.sh"
