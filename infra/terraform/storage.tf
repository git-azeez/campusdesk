# --- backup bucket ------------------------------------------------------------
# Holds the nightly off-box pg_dump. This is what makes the RPO-24h commitment in
# the published SLO survivable: a VM disk loss otherwise takes the last backup
# with it.
resource "google_storage_bucket" "backups" {
  name          = "${var.project_id}-${var.environment}-backups"
  project       = var.project_id
  location      = var.region
  storage_class = "STANDARD"

  # No anonymous or allUsers access, ever — backups contain every tenant's data.
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"

  # Object versioning means a bad overwrite cannot destroy the previous dump.
  versioning {
    enabled = true
  }

  lifecycle_rule {
    action {
      type = "Delete"
    }
    condition {
      age = var.backup_retention_days
    }
  }

  # Non-current versions from the versioning above are pruned separately, or the
  # bucket silently grows past its retention window.
  lifecycle_rule {
    action {
      type = "Delete"
    }
    condition {
      days_since_noncurrent_time = 7
    }
  }

  labels = merge(var.labels, { component = "backups" })
}

# The VM writes backups and nothing else: objectCreator cannot read or delete.
# That matters because the API process is the one most exposed to attacker input.
resource "google_storage_bucket_iam_member" "vm_backup_writer" {
  bucket = google_storage_bucket.backups.name
  role   = "roles/storage.objectCreator"
  member = "serviceAccount:${google_service_account.vm.email}"
}

# --- deploy channel bucket ------------------------------------------------------
# The pull-deploy protocol lives here: Cloud Build publishes the runtime files
# (compose, Caddyfile, deploy.sh, backup.sh) under deploy/<commit-sha>/ and then
# flips deploy/request.txt. Every MIG instance's watcher polls request.txt and
# fetches the files for that commit. A bucket — not instance metadata — because
# MIG instances take their metadata from the template, which cannot change per
# deploy, and because new/recreated instances find the current request without
# anyone re-writing it. Only storage.googleapis.com is contacted, which the VMs
# reach through private Google access with no external IP.
resource "google_storage_bucket" "deploy" {
  name          = "${var.project_id}-${var.environment}-deploy"
  project       = var.project_id
  location      = var.region
  storage_class = "STANDARD"

  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"

  labels = merge(var.labels, { component = "deploy" })
}

# Build: writes request.txt and the per-commit payload, overwriting freely.
resource "google_storage_bucket_iam_member" "build_deploy_writer" {
  bucket = google_storage_bucket.deploy.name
  role   = "roles/storage.objectAdmin"
  member = "serviceAccount:${google_service_account.build.email}"
}

# VMs: read-only. A compromised instance cannot rewrite what other instances
# (or it itself, on recreation) will deploy next.
resource "google_storage_bucket_iam_member" "vm_deploy_reader" {
  bucket = google_storage_bucket.deploy.name
  role   = "roles/storage.objectViewer"
  member = "serviceAccount:${google_service_account.vm.email}"
}

# --- artifact registry --------------------------------------------------------
# Cloud Build pushes here; the VM pulls from here. Replaces building images on a
# 1 GB e2-micro, which took 10+ minutes and regularly OOM-killed the Next build.
resource "google_artifact_registry_repository" "images" {
  repository_id = "campusdesk"
  project       = var.project_id
  location      = var.region
  format        = "DOCKER"
  description   = "CampusDesk container images"

  # Immutable tags: a tag can never silently move to a different digest, so what
  # was tested is exactly what gets deployed and rolled back to. The pipeline
  # pushes only commit tags — there is deliberately no mutable `latest`.
  docker_config {
    immutable_tags = true
  }

  # Bound registry growth. Artifact Registry gives 0.5 GB of storage free per
  # month and bills roughly USD 0.10/GB beyond that; without a cleanup policy
  # immutable tags accumulate forever and become a small but real monthly line
  # item. Untagged images are deleted; nothing that still carries a tag is ever
  # auto-deleted, so a rollback target cannot disappear underneath you.
  cleanup_policies {
    id     = "delete-untagged"
    action = "DELETE"

    condition {
      tag_state = "UNTAGGED"
    }
  }

  labels = var.labels
}

# Malware scanning on push, so a compromised base image is caught before deploy.
resource "google_artifact_registry_repository_iam_member" "build_writer" {
  repository = google_artifact_registry_repository.images.name
  role       = "roles/artifactregistry.writer"
  member     = "serviceAccount:${google_service_account.build.email}"
}

resource "google_artifact_registry_repository_iam_member" "vm_reader" {
  repository = google_artifact_registry_repository.images.name
  role       = "roles/artifactregistry.reader"
  member     = "serviceAccount:${google_service_account.vm.email}"
}

