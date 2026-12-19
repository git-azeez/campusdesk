terraform {
  required_version = ">= 1.6.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = ">= 5.40, < 7.0"
    }
    google-beta = {
      source  = "hashicorp/google-beta"
      version = ">= 5.40, < 7.0"
    }
    random = {
      source  = "hashicorp/random"
      version = ">= 3.6"
    }
  }

  # Remote state: never keep tfstate on a laptop. It holds the Cloud SQL
  # instance name and every resource id. Bootstrap the bucket by hand once
  # (see docs/GCP-TERRAFORM.md §2) then uncomment:
  #
  # backend "gcs" {
  #   bucket = "campusdesk-tfstate"
  #   prefix = "prod"
  # }
}
