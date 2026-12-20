variable "project_id" {
  description = "GCP project id that owns every CampusDesk resource."
  type        = string
}

variable "region" {
  description = "Region for Cloud SQL, storage and the scheduler."
  type        = string
  default     = "us-west1"

  validation {
    # Always Free e2-micro is only honoured in these three regions. Pick a
    # europe-* region and the VM silently becomes a paid instance.
    condition     = contains(["us-west1", "us-central1", "us-east1"], var.region)
    error_message = "region must be us-west1, us-central1 or us-east1 — the e2-micro Always Free tier is not offered anywhere else, including europe-*."
  }
}

variable "zone" {
  description = "Zone for the Compute Engine VM."
  type        = string
  default     = "us-west1-a"
}

variable "environment" {
  description = "Environment name, used as a prefix on resource names and labels."
  type        = string
  default     = "prod"
}

variable "domain" {
  description = "Primary domain the site is served on. DNS must point at the VM before Caddy can obtain a certificate."
  type        = string
  default     = "campusdesk.eu"
}

variable "machine_type" {
  description = "VM machine type. e2-micro is Always Free eligible; anything larger is billed."
  type        = string
  default     = "e2-micro"
}

variable "boot_disk_size_gb" {
  description = "Boot disk size in GB. 30 GB pd-standard is the Always Free allowance."
  type        = number
  default     = 30
}

variable "cloudsql_tier" {
  description = <<-EOT
    Cloud SQL machine tier. NOT free — this is the single largest line item in
    the stack. db-g1-small (shared core, 1.7 GB) is roughly USD 25-30/month;
    db-custom-1-3840 is roughly USD 50/month. See docs/GCP-TERRAFORM.md §1.
  EOT
  type        = string
  default     = "db-g1-small"
}

variable "cloudsql_availability_type" {
  description = "ZONAL is one instance; REGIONAL adds a standby and doubles the cost."
  type        = string
  default     = "ZONAL"

  validation {
    condition     = contains(["ZONAL", "REGIONAL"], var.cloudsql_availability_type)
    error_message = "cloudsql_availability_type must be ZONAL or REGIONAL."
  }
}

variable "cloudsql_disk_size_gb" {
  description = "Cloud SQL data disk. Billed at roughly USD 0.17/GB/month for SSD."
  type        = number
  default     = 10
}

variable "postgres_version" {
  description = "Cloud SQL Postgres major version. Must match the version the local dev stack runs."
  type        = string
  default     = "POSTGRES_16"
}

variable "backup_retention_days" {
  description = "How many days of Cloud SQL automated backups and off-box pg_dumps to keep."
  type        = number
  default     = 30
}

variable "deletion_protection" {
  description = "Refuse to destroy the Cloud SQL instance and its backups. Turn off only for throwaway environments."
  type        = bool
  default     = true
}

variable "deployer_members" {
  description = <<-EOT
    IAM members allowed to deploy through Cloud Build, e.g.
    ["user:you@example.com"]. Kept explicit so the pipeline never relies on a
    broad primitive role.
  EOT
  type        = list(string)
  default     = []
}

variable "labels" {
  description = "Labels applied to every billable resource so cost can be attributed."
  type        = map(string)
  default = {
    app        = "campusdesk"
    managed_by = "terraform"
  }
}

variable "iap_ssh_enabled" {
  description = <<-EOT
    Grant roles/iap.securedTunnelUser and open the IAP SSH firewall rule. Set to
    false in projects where the organization gates the role — the grant then
    fails with "Role roles/iap.securedTunnelUser is not supported for this
    resource" even though iap.googleapis.com is enabled. With false there is no
    interactive SSH at all; deployment is pull-based (the VM watcher reads the
    deploy-request metadata key written by Cloud Build), which needs no IAP.
  EOT
  type        = bool
  default     = true
}

variable "repo_url" {
  description = "Public GitHub repository the VM's deploy watcher fetches runtime files (compose, Caddyfile, deploy.sh, backup.sh) from, at the commit being deployed."
  type        = string
  default     = "https://github.com/git-azeez/campusdesk"
}
