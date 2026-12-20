# Deliberately no secret values here: `terraform output` is routinely piped into
# CI logs, so anything sensitive stays in Secret Manager.

output "site_url" {
  description = "Public URL once DNS points at the VM and Caddy has a certificate."
  value       = "https://${var.domain}"
}

output "health_url" {
  description = "Unauthenticated liveness endpoint."
  value       = "https://${var.domain}/health"
}

output "vm_public_ip" {
  description = "Static external IP, held by the passthrough Network Load Balancer — the VM itself is internal-only. Point the DNS A records for the domain here."
  value       = google_compute_address.public.address
}

output "vm_ssh" {
  description = "How to reach the VM. SSH over IAP when enabled; otherwise there is no interactive access and deploys are pull-based."
  value = var.iap_ssh_enabled ? (
    "gcloud compute ssh ${google_compute_instance.app.name} --zone=${var.zone} --project=${var.project_id} --tunnel-through-iap"
    ) : (
    "SSH unavailable: iap_ssh_enabled = false (the org gates roles/iap.securedTunnelUser). Deploy with: gcloud compute instances add-metadata ${google_compute_instance.app.name} --zone=${var.zone} --project=${var.project_id} --metadata=deploy-request=<git-ref>:<image-tag>; the VM watcher does the rest. Emergency access: serial console from the Cloud Console VM page."
  )
}

output "cloudsql_connection_name" {
  description = "Instance connection name, for the Cloud SQL Auth Proxy if you ever need one."
  value       = google_sql_database_instance.primary.connection_name
  sensitive   = false
}

output "cloudsql_private_ip" {
  description = "Private IP the API connects to. Reachable only from inside the VPC."
  value       = google_sql_database_instance.primary.private_ip_address
}

output "backup_bucket" {
  description = "Bucket holding the nightly off-box pg_dump."
  value       = google_storage_bucket.backups.name
}

output "image_registry" {
  description = "Artifact Registry path that Cloud Build pushes to."
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.images.repository_id}"
}

output "super_admin_password_secret" {
  description = "Secret Manager resource holding the seeded SUPER_ADMIN password. Read it once, then change it in the app."
  value       = "gcloud secrets versions access latest --secret=${local.name}-super-admin-password --project=${var.project_id}"
}

output "first_deploy_command" {
  description = "Run this ONCE after the first apply, from the repo root, with HEAD pushed to GitHub (the VM watcher fetches runtime files at _COMMIT_SHA from raw.githubusercontent). The GitHub trigger only fires on a push, so a brand-new project has no images until you submit the full pipeline by hand."
  value       = "gcloud builds submit --config=cloudbuild.yaml --substitutions=_VM=${google_compute_instance.app.name},_ZONE=${var.zone},_REGION=${var.region},_DOMAIN=${var.domain},_TAG=$(git rev-parse --short HEAD),_COMMIT_SHA=$(git rev-parse HEAD) --project=${var.project_id} ."
}

output "deploy_command" {
  description = "Re-deploy the commit currently checked out, without building or testing: asserts the image tag exists, then points the VM at it. Needs a prior successful build of that commit — on a fresh project use first_deploy_command instead."
  value       = "gcloud builds submit --config=cloudbuild.deploy.yaml --substitutions=_VM=${google_compute_instance.app.name},_ZONE=${var.zone},_REGION=${var.region},_DOMAIN=${var.domain},_DEPLOY_TAG=$(git rev-parse --short HEAD),_DEPLOY_REF=$(git rev-parse HEAD) --project=${var.project_id} ."
}
