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

# --- public ingress: global Application Load Balancer --------------------------
# The org policy constraints/compute.vmExternalIpAccess forbids external IPs on
# VMs, so instances are internal-only and this external ALB holds the sole
# public IP. L7 proxy (not passthrough):
#   - TLS terminates at the LB with a Google-managed certificate (free,
#     auto-renewed); Caddy behind it serves plain HTTP on :80;
#   - client IPs survive via X-Forwarded-For — the API sets `trust proxy`, so
#     rate limiting stays correct;
#   - backends are the MIG's instances, health-checked over HTTP /health.
#
# Cost note: an HTTP(S) LB needs one forwarding rule per protocol — 80 (the
# HTTPS redirect) and 443 — so this is two rules at ~USD 0.025/hr each
# (~USD 36.5/month total) plus ~USD 0.008/GB data processing. The previous
# passthrough NLB was one rule (~USD 18.25/month). See docs/GCP-TERRAFORM.md §1.
resource "google_compute_global_address" "public" {
  name         = "${local.name}-ip"
  project      = var.project_id
  address_type = "EXTERNAL"
  ip_version   = "IPV4"
}

# Google-managed certificate: issuance requires the domain's A records to point
# at the LB IP below (see docs/GCP-TERRAFORM.md §4 for the DNS order of ops).
resource "google_compute_managed_ssl_certificate" "main" {
  name    = "${local.name}-cert"
  project = var.project_id

  managed {
    domains = [var.domain, "www.${var.domain}"]
  }

  # Deliberately no create_before_destroy: the name is fixed (no name_prefix
  # support), so creating before destroying would collide with itself. To force
  # a re-issue, destroy the 443 chain (forwarding rule → proxy → cert) with
  # targeted destroys and re-apply — see docs/GCP-TERRAFORM.md §4.
}

# HTTP /health on port 80, straight into Caddy, which proxies it to the API —
# "unhealthy" if either Caddy or the API dies. Doubles as the MIG's
# auto-healing check.
resource "google_compute_health_check" "app" {
  name    = "${local.name}-hc"
  project = var.project_id

  check_interval_sec  = 10
  timeout_sec         = 5
  healthy_threshold   = 2
  unhealthy_threshold = 3

  http_health_check {
    port         = 80
    request_path = "/health"
    host         = var.domain
  }
}

resource "google_compute_backend_service" "app" {
  name    = "${local.name}-backend"
  project = var.project_id

  protocol      = "HTTP"
  port_name     = "http"
  timeout_sec   = 60 # 10 MB uploads on a slow link need more than the 30s default
  health_checks = [google_compute_health_check.app.id]

  backend {
    group           = google_compute_instance_group_manager.app.instance_group
    balancing_mode  = "UTILIZATION"
    max_utilization = 0.8
  }
}

resource "google_compute_url_map" "lb" {
  name    = "${local.name}-urlmap"
  project = var.project_id

  # Caddy on each instance splits /api/* and /* internally; one backend is
  # enough and keeps the routing story in one place.
  default_service = google_compute_backend_service.app.id
}

resource "google_compute_target_https_proxy" "https" {
  name    = "${local.name}-https-proxy"
  project = var.project_id

  url_map          = google_compute_url_map.lb.id
  ssl_certificates = [google_compute_managed_ssl_certificate.main.id]

  # HTTP/3 would terminate at Google's edge (no UDP path to the VMs); left off
  # so behavior matches what the backend actually serves.
  quic_override = "DISABLE"
}

# Port 80 exists only to bounce clients to HTTPS.
resource "google_compute_url_map" "http_redirect" {
  name    = "${local.name}-http-redirect"
  project = var.project_id

  default_url_redirect {
    https_redirect         = true
    redirect_response_code = "MOVED_PERMANENTLY_DEFAULT"
    strip_query            = false
  }
}

resource "google_compute_target_http_proxy" "http" {
  name    = "${local.name}-http-proxy"
  project = var.project_id

  url_map = google_compute_url_map.http_redirect.id
}

resource "google_compute_global_forwarding_rule" "https" {
  name    = "${local.name}-lb-443"
  project = var.project_id

  ip_address = google_compute_global_address.public.id
  target     = google_compute_target_https_proxy.https.id
  port_range = "443"
}

resource "google_compute_global_forwarding_rule" "http" {
  name    = "${local.name}-lb-80"
  project = var.project_id

  ip_address = google_compute_global_address.public.id
  target     = google_compute_target_http_proxy.http.id
  port_range = "80"
}

# --- firewall -----------------------------------------------------------------
# Default-deny for anything not listed: GCP networks drop unsolicited inbound.

# The ALB is a proxy: traffic to instances comes only from Google's frontend
# ranges (load balancing + health probes share them). Nothing else can reach
# :80 — there is no 0.0.0.0/0 rule anymore, and the VMs have no external IP.
resource "google_compute_firewall" "allow_http_lb" {
  name    = "${local.name}-allow-http-lb"
  project = var.project_id
  network = google_compute_network.vpc.id

  allow {
    protocol = "tcp"
    ports    = ["80"]
  }

  source_ranges = ["130.211.0.0/22", "35.191.0.0/16"]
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

# Health checks come from the same Google frontend ranges as LB traffic, which
# allow_http_lb above already admits on :80; no separate rule needed.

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
