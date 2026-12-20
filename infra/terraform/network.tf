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

# --- public ingress: passthrough Network Load Balancer -------------------------
# The org policy constraints/compute.vmExternalIpAccess forbids external IPs on
# VMs, so the VM is internal-only and this regional external passthrough NLB
# holds the sole public IP. Passthrough (not an HTTP(S) proxy LB) because:
#   - client source IPs are preserved, so the API's rate limiting stays correct;
#   - Caddy keeps terminating TLS with its own Let's Encrypt certificates;
#   - ACME HTTP-01 on port 80 keeps working unchanged.
resource "google_compute_address" "public" {
  name         = "${local.name}-ip"
  project      = var.project_id
  region       = var.region
  address_type = "EXTERNAL"
}

resource "google_compute_instance_group" "app" {
  name    = "${local.name}-ig"
  project = var.project_id
  zone    = var.zone
  network = google_compute_network.vpc.id

  instances = [google_compute_instance.app.self_link]
}

# Probes Caddy on :443 with Host/SNI set to the domain, GET /health, which Caddy
# proxies to the API. This makes the backend "unhealthy" if either Caddy or the
# API dies — a TCP check would only see that Caddy's port is open.
# REGIONAL health check, because NetLB backend services accept regional health
# checks only ("NetLB supports regional health checks only"); the legacy
# google_compute_https_health_check is always global.
resource "google_compute_region_health_check" "app" {
  name    = "${local.name}-hc"
  project = var.project_id
  region  = var.region

  check_interval_sec  = 10
  timeout_sec         = 5
  healthy_threshold   = 2
  unhealthy_threshold = 3

  https_health_check {
    port         = 443
    request_path = "/health"
    host         = var.domain
  }
}

resource "google_compute_region_backend_service" "nlb" {
  name    = "${local.name}-nlb"
  project = var.project_id
  region  = var.region

  load_balancing_scheme = "EXTERNAL"
  protocol              = "UNSPECIFIED" # passthrough: forward raw TCP
  health_checks         = [google_compute_region_health_check.app.id]

  backend {
    group = google_compute_instance_group.app.id
    # NetLB requires CONNECTION balancing; the UTILIZATION default is only
    # valid for proxy load balancers and the API rejects it here.
    balancing_mode = "CONNECTION"
  }
}

resource "google_compute_forwarding_rule" "lb" {
  name    = "${local.name}-lb"
  project = var.project_id
  region  = var.region

  ip_address            = google_compute_address.public.id
  ip_protocol           = "TCP"
  load_balancing_scheme = "EXTERNAL"
  backend_service       = google_compute_region_backend_service.nlb.id

  # One rule spanning 80-443 covers HTTP and HTTPS — a forwarding rule is billed
  # hourly, so a second rule would double the LB cost. The firewall below still
  # admits only 80 and 443, so the ports in between forward to nothing.
  port_range = "80-443"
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

  # Passthrough NLB preserves client source IPs, so this rule — not the LB — is
  # the real gate. Only 80/443: no UDP path exists (HTTP/3 dropped with it).
  source_ranges = ["0.0.0.0/0"]
  target_tags   = ["campusdesk-web"]
}

# SSH only through the IAP TCP-forwarding range, and only from identities that
# hold roles/iap.securedTunnelUser. No 0.0.0.0/0:22 anywhere. Skipped entirely
# when iap_ssh_enabled = false (org-gated projects): there is then no SSH path
# at all and deployment is pull-based via instance metadata.
resource "google_compute_firewall" "allow_ssh_iap" {
  count   = var.iap_ssh_enabled ? 1 : 0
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
