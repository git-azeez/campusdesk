provider "google" {
  project = var.project_id
  region  = var.region
  zone    = var.zone
}

provider "google-beta" {
  project = var.project_id
  region  = var.region
  zone    = var.zone
}

locals {
  name = "campusdesk-${var.environment}"

  # raw.githubusercontent base the VM's deploy watcher fetches runtime files from.
  repo_raw = replace(var.repo_url, "github.com", "raw.githubusercontent.com")

  # Roles each service account actually needs — deliberately no primitive roles.
  # A compromised VM should not be able to read another tenant's secrets or
  # reconfigure the database.
  vm_roles = [
    "roles/cloudsql.client",              # reach Cloud SQL over the private service connection
    "roles/secretmanager.secretAccessor", # read app secrets at boot
    "roles/logging.logWriter",
    "roles/monitoring.metricWriter",
    "roles/artifactregistry.reader", # pull the images Cloud Build pushed
    "roles/storage.objectCreator",   # write nightly backups, nothing else
  ]

  build_roles = concat([
    "roles/cloudbuild.builds.builder",
    "roles/artifactregistry.writer",
    "roles/compute.instanceAdmin.v1", # write the deploy-request metadata key; read the watcher's guest attributes
    "roles/iam.serviceAccountUser",
    "roles/secretmanager.secretAccessor",
    ], var.iap_ssh_enabled ? [
    "roles/compute.osAdminLogin",  # OS Login identity lands as root, so deploy.sh can drive docker over SSH
    "roles/iap.securedTunnelUser", # SSH reaches the VM through IAP; there is no public :22
  ] : [])
}

# --- APIs ---------------------------------------------------------------------
# Declared as resources so a fresh project works end to end instead of failing
# halfway with "API not enabled".
resource "google_project_service" "required" {
  for_each = toset([
    "compute.googleapis.com",
    "sqladmin.googleapis.com",
    "sql-component.googleapis.com",
    "servicenetworking.googleapis.com",
    "secretmanager.googleapis.com",
    "artifactregistry.googleapis.com",
    "cloudbuild.googleapis.com",
    "cloudscheduler.googleapis.com",
    "logging.googleapis.com",
    "monitoring.googleapis.com",
    "oslogin.googleapis.com",
    "iap.googleapis.com",
  ])

  project            = var.project_id
  service            = each.value
  disable_on_destroy = false
}

# --- service accounts ---------------------------------------------------------
resource "google_service_account" "vm" {
  account_id   = "${local.name}-vm"
  display_name = "CampusDesk VM runtime"
  project      = var.project_id
  depends_on   = [google_project_service.required]
}

resource "google_service_account" "build" {
  account_id   = "${local.name}-build"
  display_name = "CampusDesk Cloud Build"
  project      = var.project_id
  depends_on   = [google_project_service.required]
}

resource "google_project_iam_member" "vm" {
  for_each = toset(local.vm_roles)

  project = var.project_id
  role    = each.value
  member  = "serviceAccount:${google_service_account.vm.email}"
}

resource "google_project_iam_member" "build" {
  for_each = toset(local.build_roles)

  project = var.project_id
  role    = each.value
  member  = "serviceAccount:${google_service_account.build.email}"
}

# Humans who are allowed to trigger and read deployments.
# These roles belong to the APIs above, so on a fresh project the grants must
# wait for the enablements to land or the IAM call fails with a 400.
resource "google_project_iam_member" "deployer" {
  for_each = toset(var.deployer_members)

  project    = var.project_id
  role       = "roles/cloudbuild.builds.editor"
  member     = each.value
  depends_on = [google_project_service.required]
}

# OS Login instead of project-wide SSH keys: access is granted per-identity,
# shows up in Cloud Audit Logs, and can be revoked without touching the VM.
resource "google_project_iam_member" "oslogin" {
  for_each = toset(var.deployer_members)

  project    = var.project_id
  role       = "roles/compute.osLogin"
  member     = each.value
  depends_on = [google_project_service.required]
}

resource "google_project_iam_member" "iap_ssh" {
  for_each = var.iap_ssh_enabled ? toset(var.deployer_members) : toset([])

  project    = var.project_id
  role       = "roles/iap.securedTunnelUser"
  member     = each.value
  depends_on = [google_project_service.required]
}
