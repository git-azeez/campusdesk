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
  description = "Static external IP. Point the DNS A record for the domain here."
  value       = google_compute_address.public.address
}

output "vm_ssh" {
  description = "SSH over IAP — no public :22 is open."
  value       = "gcloud compute ssh ${google_compute_instance.app.name} --zone=${var.zone} --project=${var.project_id} --tunnel-through-iap"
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

output "deploy_command" {
  description = "Manual re-deploy of the current images without a new build."
  value       = "gcloud builds submit --config=cloudbuild.deploy.yaml --project=${var.project_id} ."
}
