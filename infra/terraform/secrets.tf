# --- application secrets ------------------------------------------------------
# Generated once by Terraform and held in Secret Manager. They are never written
# to disk in the repo, never printed by `terraform output`, and reach the VM only
# through render-env.sh at deploy time.
resource "random_password" "jwt_access" {
  length = 64
}

resource "random_password" "jwt_refresh" {
  length = 64
}

resource "random_password" "internal_token" {
  length = 64
}

resource "random_password" "super_admin" {
  length  = 24
  special = true
}

locals {
  app_secrets = {
    jwt-access-secret    = random_password.jwt_access.result
    jwt-refresh-secret   = random_password.jwt_refresh.result
    internal-token       = random_password.internal_token.result
    super-admin-password = random_password.super_admin.result
    database-url         = local.database_url
  }
}

resource "google_secret_manager_secret" "app" {
  for_each = local.app_secrets

  secret_id = "${local.name}-${each.key}"
  project   = var.project_id

  replication {
    auto {}
  }

  labels = merge(var.labels, { component = "secrets" })

  depends_on = [google_project_service.required]
}

resource "google_secret_manager_secret_version" "app" {
  for_each = google_secret_manager_secret.app

  secret      = each.value.id
  secret_data = local.app_secrets[each.key]
}

# Only the VM's own service account can read them. The Cloud Build SA also needs
# access so it can render .env during a deploy — granted on the version, not the
# whole project.
resource "google_secret_manager_secret_iam_member" "vm_reader" {
  for_each = google_secret_manager_secret.app

  secret_id = each.value.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.vm.email}"
}

resource "google_secret_manager_secret_iam_member" "build_reader" {
  for_each = google_secret_manager_secret.app

  secret_id = each.value.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.build.email}"
}
