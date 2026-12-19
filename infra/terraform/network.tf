# --- VPC ----------------------------------------------------------------------
# A dedicated network rather than `default`, so the firewall rules below cannot
# be silently widened by another workload in the project.
resource "google_compute_network" "vpc" {
  name                    = "${local.name}-vpc"
  project                 = var.project_id
  auto_create_subnetworks = false
  depends_on              = [google_project_service.required]
}

resource "google_compute_subnetwork" "subnet" {
  name          = "${local.name}-subnet"
  project       = var.project_id
  region        = var.region
  network       = google_compute_network.vpc.id
  ip_cidr_range = "10.20.0.0/20"

  private_ip_google_access = true

  log_config {
    aggregation_interval = "INTERVAL_5_MIN"
    flow_sampling        = 0.5
    metadata             = "INCLUDE_ALL_METADATA"
  }
}

# --- private service access ---------------------------------------------------
# Cloud SQL gets a private IP from this reserved range. The database is never
# reachable from the internet: no public IP is allocated at all.
resource "google_compute_global_address" "private_services" {
  name          = "${local.name}-psa"
  project       = var.project_id
  purpose       = "VPC_PEERING"
  address_type  = "INTERNAL"
  prefix_length = 16
  network       = google_compute_network.vpc.id
}

resource "google_service_networking_connection" "private" {
  network                 = google_compute_network.vpc.id
  service                 = "servicenetworking.googleapis.com"
  reserved_peering_ranges = [google_compute_global_address.private_services.name]
  depends_on              = [google_project_service.required]
}

# --- public IP ----------------------------------------------------------------
resource "google_compute_address" "public" {
  name         = "${local.name}-ip"
  project      = var.project_id
  region       = var.region
  address_type = "EXTERNAL"
}

# --- firewall -----------------------------------------------------------------
# Default-deny for anything not listed: GCP networks drop unsolicited inbound.
resource "google_compute_firewall" "allow_https" {
  name    = "${local.name}-allow-https"
  project = var.project_id
  network = google_compute_network.vpc.id

  allow {
    protocol = "tcp"
    ports    = ["80", "443"]
  }

  # 443 is UDP as well — HTTP/3.
  source_ranges = ["0.0.0.0/0"]
  target_tags   = ["campusdesk-web"]
}

resource "google_compute_firewall" "allow_http3" {
  name    = "${local.name}-allow-http3"
  project = var.project_id
  network = google_compute_network.vpc.id

  allow {
    protocol = "udp"
    ports    = ["443"]
  }

  source_ranges = ["0.0.0.0/0"]
  target_tags   = ["campusdesk-web"]
}

# SSH only through the IAP TCP-forwarding range, and only from identities that
# hold roles/iap.securedTunnelUser. No 0.0.0.0/0:22 anywhere.
resource "google_compute_firewall" "allow_ssh_iap" {
  name    = "${local.name}-allow-ssh-iap"
  project = var.project_id
  network = google_compute_network.vpc.id

  allow {
    protocol = "tcp"
    ports    = ["22"]
  }

  source_ranges = ["35.235.240.0/20"]
  target_tags   = ["campusdesk-ssh"]
}

# Health checks come from Google's probe ranges only.
resource "google_compute_firewall" "allow_health" {
  name    = "${local.name}-allow-health"
  project = var.project_id
  network = google_compute_network.vpc.id

  allow {
    protocol = "tcp"
    ports    = ["80", "443"]
  }

  source_ranges = ["130.211.0.0/22", "35.191.0.0/16"]
  target_tags   = ["campusdesk-web"]
}

# Belt and braces: even if a container is tricked into binding 0.0.0.0, the
# app ports stay unreachable from outside the VPC.
resource "google_compute_firewall" "deny_app_ports_external" {
  name     = "${local.name}-deny-app-ports"
  project  = var.project_id
  network  = google_compute_network.vpc.id
  priority = 900

  deny {
    protocol = "tcp"
    ports    = ["3000", "4000", "5432"]
  }

  source_ranges = ["0.0.0.0/0"]
  target_tags   = ["campusdesk-web"]
}

# ICMP from the VPC only, so the VM can be diagnosed without exposing it.
resource "google_compute_firewall" "allow_icmp_internal" {
  name    = "${local.name}-allow-icmp-internal"
  project = var.project_id
  network = google_compute_network.vpc.id

  allow {
    protocol = "icmp"
  }

  source_ranges = [google_compute_subnetwork.subnet.ip_cidr_range]
}
