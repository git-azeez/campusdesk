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

# --- instance template ---------------------------------------------------------
resource "google_compute_instance_template" "app" {
  name_prefix  = "${local.name}-tpl-"
  project      = var.project_id
  machine_type = var.machine_type

  disk {
    # auto_delete = false is required for the MIG's stateful boot disk below:
    # the disk (docker volumes = uploaded attachments, rendered .env, deployed
    # markers) survives instance recreation instead of being thrown away.
    device_name  = "boot"
    source_image = data.google_compute_image.ubuntu.self_link
    disk_size_gb = var.boot_disk_size_gb
    disk_type    = "pd-standard" # 30 GB pd-standard is the free allowance; pd-ssd is billed
    boot         = true
    auto_delete  = false
  }

  # No access_config: instances have no external IP (org policy
  # constraints/compute.vmExternalIpAccess forbids one). All public traffic
  # arrives through the ALB in network.tf.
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
    # the guest agent refuses the writes and Cloud Build's wait-for-mig step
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
      deploy_bucket     = google_storage_bucket.deploy.name
      instance_name     = google_sql_database_instance.primary.connection_name
      super_admin_email = "owner@${var.domain}"
    })
  }

  labels = merge(var.labels, { component = "app" })

  # A template is immutable; a new one is created before the MIG version flips.
  lifecycle {
    create_before_destroy = true
  }

  depends_on = [
    google_project_iam_member.vm,
    google_secret_manager_secret_version.app,
  ]
}

# --- managed instance group ----------------------------------------------------
# target_size = 1 (Always Free e2-micro). Scaling out is a one-line change; the
# ALB backend, health check and pull-based deploy already speak to the group,
# not to an individual VM.
resource "google_compute_instance_group_manager" "app" {
  name    = "${local.name}-mig"
  project = var.project_id
  zone    = var.zone

  base_instance_name = "campusdesk"
  target_size        = 1

  version {
    instance_template = google_compute_instance_template.app.id
    name              = "primary"
  }

  # The ALB backend service addresses instances by named port.
  named_port {
    name = "http"
    port = 80
  }

  # Template updates roll by RECREATE, which GCP requires for stateful MIGs —
  # and the stateful boot disk cannot be attached to two VMs at once, so there
  # is no surge: each instance is deleted and recreated on its own disk, one at
  # a time. With target_size = 1 that means a brief downtime during a template
  # change; the disk (uploads, .env, markers) survives it.
  update_policy {
    type                  = "PROACTIVE"
    minimal_action        = "REPLACE"
    replacement_method    = "RECREATE"
    max_surge_fixed       = 0
    max_unavailable_fixed = 1
  }

  # Stateful boot disk: recreation (template update, host maintenance) keeps
  # the instance name and its disk — uploads, rendered .env and the deployed
  # marker all survive. NEVER delete: the disk outlives even instance deletion.
  stateful_disk {
    device_name = "boot"
    delete_rule = "NEVER"
  }

  # Deliberately NO auto_healing_policies. The only meaningful health check is
  # the LB's :80 /health, which cannot pass before a deploy succeeds — and a
  # cold deploy (startup script + image pulls + migrate on an e2-micro) takes
  # far longer than any sane initial delay. Health-gated auto-healing therefore
  # recreated the instance mid-deploy, forever: a boot loop that also wiped the
  # guest attributes the pipeline reports progress through. Recreating the VM
  # cannot fix app-level breakage anyway — same stateful disk, same .env, same
  # images. Process-level recovery is already handled inside the guest by
  # docker restart policies and the systemd deploy watcher.
}
