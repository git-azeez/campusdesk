variable "repo_owner" {
  description = "GitHub owner of the source repository."
  type        = string
  default     = "git-azeez"
}

variable "repo_name" {
  description = "GitHub repository name."
  type        = string
  default     = "campusdesk"
}

# The Cloud Build GitHub App must be installed on the repository before these
# triggers can be created. Install it at
# https://github.com/apps/google-cloud-build, grant it this repository only, then
# `terraform apply`. Terraform cannot install the app for you.

# --- push to main: full pipeline, builds and deploys --------------------------
resource "google_cloudbuild_trigger" "deploy_main" {
  name     = "${local.name}-deploy-main"
  project  = var.project_id
  location = var.region
  disabled = false

  description = "Push to main: test, build, push, deploy, smoke."

  github {
    owner = var.repo_owner
    name  = var.repo_name
    push {
      branch = "^main$"
    }
  }

  substitutions = {
    _REGION = var.region
    _ZONE   = var.zone
    _VM     = google_compute_instance.app.name
    _DOMAIN = var.domain
  }

  filename = "cloudbuild.yaml"

  service_account = google_service_account.build.id

  depends_on = [google_project_service.required]
}

# --- pull request: gate only, no build artefacts, no deploy -------------------
resource "google_cloudbuild_trigger" "preview_pr" {
  name     = "${local.name}-preview-pr"
  project  = var.project_id
  location = var.region
  disabled = false

  description = "Pull request: lint, typecheck, unit and e2e tests. Pushes nothing."

  github {
    owner = var.repo_owner
    name  = var.repo_name
    pull_request {
      branch          = "^main$"
      comment_control = "COMMENTS_ENABLED_FOR_EXTERNAL_CONTRIBUTORS_ONLY"
    }
  }

  filename        = "cloudbuild.preview.yaml"
  service_account = google_service_account.build.id

  depends_on = [google_project_service.required]
}

# --- manual: roll forward or back to an already-tested tag --------------------
resource "google_cloudbuild_trigger" "deploy_tag" {
  name     = "${local.name}-deploy-tag"
  project  = var.project_id
  location = var.region
  disabled = false

  description = "Manual: deploy an existing image tag. This is the rollback path."

  # source_to_build with no event config makes this a MANUAL trigger: it can only
  # be invoked deliberately with `gcloud builds submit` or from the console, and
  # it always checks out main so the pipeline config itself is trusted.
  source_to_build {
    uri       = "https://github.com/${var.repo_owner}/${var.repo_name}"
    ref       = "refs/heads/main"
    repo_type = "GITHUB"
  }

  substitutions = {
    _REGION     = var.region
    _ZONE       = var.zone
    _VM         = google_compute_instance.app.name
    _DOMAIN     = var.domain
    _DEPLOY_TAG = "latest"
  }

  filename        = "cloudbuild.deploy.yaml"
  service_account = google_service_account.build.id

  depends_on = [google_project_service.required]
}

output "trigger_deploy_main" {
  description = "Runs automatically on push to main."
  value       = google_cloudbuild_trigger.deploy_main.trigger_id
}

output "trigger_rollback" {
  description = "Manual rollback command."
  value       = <<-EOT
    gcloud builds submit --config=cloudbuild.deploy.yaml \
      --substitutions=_DEPLOY_TAG=<sha>,_VM=${google_compute_instance.app.name},_ZONE=${var.zone},_DOMAIN=${var.domain},_REGION=${var.region} \
      --project=${var.project_id} .
  EOT
}
