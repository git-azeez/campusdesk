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

  # Remote state: never keep tfstate on a laptop, and never on a Cloud Shell home
  # directory that gets recycled mid-apply. It holds the Cloud SQL instance name
  # and every resource id.
  #
  # Bootstrap the bucket by hand once (docs/GCP-TERRAFORM.md §2), then uncomment
  # and set `bucket` to the name you actually created — by convention
  # "<your-project-id>-tfstate". GCS bucket names are globally unique, so a
  # generic name such as "campusdesk-tfstate" is already owned by someone else
  # and `terraform init` will fail with a permissions error that looks like a bug.
  #
  # backend "gcs" {
  #   bucket = "REPLACE-WITH-YOUR-PROJECT-ID-tfstate"
  #   prefix = "prod" # matches var.environment
  # }
}
