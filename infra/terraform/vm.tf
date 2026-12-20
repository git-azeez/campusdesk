data "google_compute_image" "ubuntu" {
  # amd64, not arm64: e2-micro is an x86_64 shape and an arm64 image will not boot.
  family  = "ubuntu-2404-lts-amd64"
  project = "ubuntu-os-cloud"
}

resource "google_compute_instance" "app" {
  name         = "${local.name}-vm"
  project      = var.project_id
  zone         = var.zone
  machine_type = var.machine_type

  allow_stopping_for_update = true
  can_ip_forward            = false

  boot_disk {
    initialize_params {
      image  = data.google_compute_image.ubuntu.self_link
      size   = var.boot_disk_size_gb
      type   = "pd-standard" # 30 GB pd-standard is the free allowance; pd-ssd is billed
      labels = var.labels
    }
  }

  # No access_config: the VM has no external IP (org policy
  # constraints/compute.vmExternalIpAccess forbids one). All public traffic
  # arrives through the passthrough NLB in network.tf; client IPs are preserved.
  network_interface {
    subnetwork = google_compute_subnetwork.subnet.id
  }

  service_account {
    email = google_service_account.vm.email
    # The scope is broad but the effective permissions come from the SA's IAM
    # roles, which are least-privilege. Narrowing the scope here would only
    # break Secret Manager reads at boot.
    scopes = ["cloud-platform"]
  }

  # Shielded VM: measured boot plus vTPM, so a tampered bootloader is detectable.
  shielded_instance_config {
    enable_secure_boot          = true
    enable_vtpm                 = true
    enable_integrity_monitoring = true
  }

  scheduling {
    # Always Free e2-micro applies only to non-preemptible instances, and a spot
    # VM would drop every in-flight ticket request without notice.
    preemptible         = false
    automatic_restart   = true
    on_host_maintenance = "MIGRATE"
    provisioning_model  = "STANDARD"
  }

  # The API wants the policy URL, not its bare name; a name here fails instance
  # creation with "The URL is malformed".
  resource_policies = [google_compute_resource_policy.backup.self_link]

  tags = ["campusdesk-web", "campusdesk-ssh"]

  metadata = {
    # OS Login: SSH identity comes from IAM, not from project-wide metadata keys,
    # so access is auditable and revocable without touching the instance.
    enable-oslogin = "TRUE"

    startup-script = templatefile("${path.module}/files/startup.sh", {
      project           = var.project_id
      region            = var.region
      domain            = var.domain
      environment       = var.environment
      registry          = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.images.repository_id}"
      secret_prefix     = local.name
      backup_bucket     = google_storage_bucket.backups.name
      instance_name     = google_sql_database_instance.primary.connection_name
      super_admin_email = "owner@${var.domain}"
    })
  }

  labels = merge(var.labels, { component = "app" })

  depends_on = [
    google_project_iam_member.vm,
    google_secret_manager_secret_version.app,
  ]
}

# The VM disk holds uploads and Caddy's TLS material. The database is backed up
# by Cloud SQL itself, so this policy covers only what Cloud SQL does not.
resource "google_compute_resource_policy" "backup" {
  name    = "${local.name}-vm-snapshot"
  project = var.project_id
  region  = var.region

  snapshot_schedule_policy {
    schedule {
      daily_schedule {
        days_in_cycle = 1
        start_time    = "04:00"
      }
    }

    retention_policy {
      # Snapshots are retained by this policy for 7 days and are not also kept
      # indefinitely on the source disk.
      max_retention_days = 7
    }

    snapshot_properties {
      labels = var.labels
    }
  }
}
