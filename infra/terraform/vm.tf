data "google_compute_image" "ubuntu" {
  # amd64, not arm64: e2-micro is an x86_64 shape and an arm64 image will not boot.
  family  = "ubuntu-2404-lts-amd64"
  project = "ubuntu-os-cloud"
}

# Interactive serial console for every VM in the project (the emergency access
# path while iap_ssh_enabled = false). Auth comes from OS Login: a user needs
# roles/compute.osLogin, which deployer_members already get.
resource "google_compute_project_metadata_item" "serial_port_enable" {
  project = var.project_id
  key     = "serial-port-enable"
  value   = "TRUE"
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

  tags = ["campusdesk-web", "campusdesk-ssh"]

  metadata = {
    # OS Login: SSH identity comes from IAM, not from project-wide metadata keys,
    # so access is auditable and revocable without touching the instance.
    enable-oslogin = "TRUE"

    # The deploy watcher reports rollout results as guest attributes
    # (campusdesk/deployed-request, campusdesk/deploy-error); without this key
    # the guest agent refuses the writes and Cloud Build's wait-for-vm step
    # polls a 404 forever.
    enable-guest-attributes = "TRUE"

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
      repo_raw          = local.repo_raw
    })
  }

  labels = merge(var.labels, { component = "app" })

  depends_on = [
    google_project_iam_member.vm,
    google_secret_manager_secret_version.app,
  ]
}
