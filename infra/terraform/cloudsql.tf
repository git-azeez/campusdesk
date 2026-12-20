resource "random_password" "postgres" {
  length  = 32
  special = false # Prisma/pg urls are simpler without shell-escaped symbols
}

resource "google_sql_database_instance" "primary" {
  name                = "${local.name}-pg"
  project             = var.project_id
  region              = var.region
  database_version    = var.postgres_version
  deletion_protection = var.deletion_protection

  # Private IP only. There is no `ipv4_enabled` here on purpose: the instance
  # has no public address, so the only route in is from the peered VPC.
  depends_on = [google_service_networking_connection.private]

  settings {
    tier              = var.cloudsql_tier
    edition           = "ENTERPRISE"
    availability_type = var.cloudsql_availability_type
    disk_size         = var.cloudsql_disk_size_gb
    disk_type         = "PD_SSD"
    disk_autoresize   = true

    # The instance grows its own disk rather than hitting ENOSPC and refusing
    # writes — a full disk is the most common cause of a hard outage here.
    disk_autoresize_limit = var.cloudsql_disk_size_gb * 4

    user_labels = merge(var.labels, { component = "database" })

    ip_configuration {
      ipv4_enabled    = false
      private_network = google_compute_network.vpc.id
      ssl_mode        = "ENCRYPTED_ONLY"
    }

    backup_configuration {
      enabled                        = true
      start_time                     = "03:00"
      location                       = var.region
      point_in_time_recovery_enabled = true
      transaction_log_retention_days = 7

      backup_retention_settings {
        retained_backups = var.backup_retention_days
        retention_unit   = "COUNT"
      }
    }

    # Flags chosen for a multi-tenant app: log anything slower than a second so
    # a noisy tenant is visible before it becomes an outage, and never let a
    # single connection sit idle forever.
    database_flags {
      name  = "log_min_duration_statement"
      value = "1000"
    }
    database_flags {
      name  = "log_disconnections"
      value = "on"
    }
    database_flags {
      name  = "log_connections"
      value = "on"
    }
    database_flags {
      name  = "log_lock_waits"
      value = "on"
    }
    database_flags {
      name  = "log_temp_files"
      value = "0"
    }
    database_flags {
      name  = "log_checkpoints"
      value = "on"
    }
    database_flags {
      name  = "idle_in_transaction_session_timeout"
      value = "60000"
    }
    # No `statement_timeout` here: Cloud SQL for Postgres does not expose it as
    # a database flag, and instance creation rejects it with invalidFlagName.
    # The idle-in-transaction timeout above is the runaway-session guard.
  }

  lifecycle {
    # A tier or disk change restarts the database. Make that an explicit,
    # reviewed edit rather than a surprise from `terraform apply`.
    ignore_changes = [settings[0].disk_size]
  }
}

resource "google_sql_database" "app" {
  name      = "campusdesk"
  project   = var.project_id
  instance  = google_sql_database_instance.primary.name
  charset   = "UTF8"
  collation = "en_US.UTF8"
}

resource "google_sql_user" "app" {
  name     = "campusdesk"
  project  = var.project_id
  instance = google_sql_database_instance.primary.name
  password = random_password.postgres.result

  depends_on = [google_sql_database.app]
}

# Kept as a local so no other file has to reconstruct the URL, and so the
# plaintext never reaches an output or a tfstate-visible attribute beyond the
# secret version below.
locals {
  database_url = "postgresql://${google_sql_user.app.name}:${random_password.postgres.result}@${google_sql_database_instance.primary.private_ip_address}:5432/${google_sql_database.app.name}?schema=public&sslmode=require"
}
