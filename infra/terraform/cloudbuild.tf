# Second-generation triggers need a Cloud Build v2 connection and repository,
# and the GitHub App install behind them is a browser handshake Terraform cannot
# perform. Connect the repository once from the console (docs/GCP-TERRAFORM.md
# §3), then set `github_repository_id` in terraform.tfvars to the repository
# resource name. Until it is set the triggers are skipped and deployments run
# through the manual submit path, so an unconnected repo cannot block the stack.
variable "github_repository_id" {
  description = "Cloud Build v2 repository, e.g. projects/<project>/locations/<region>/connections/<connection>/repositories/<repo>. Empty skips the triggers."
  type        = string
  default     = ""
}

# --- push to main: full pipeline, builds and deploys --------------------------
resource "google_cloudbuild_trigger" "deploy_main" {
  count    = var.github_repository_id == "" ? 0 : 1
  name     = "${local.name}-deploy-main"
  project  = var.project_id
  location = var.region
  disabled = false

  description = "Push to main: test, build, push, deploy, smoke."

  repository_event_config {
    repository = var.github_repository_id
    push {
      branch = "^main$"
    }
  }

  substitutions = {
    _REGION        = var.region
    _ZONE          = var.zone
    _MIG           = google_compute_instance_group_manager.app.name
    _DOMAIN        = var.domain
    _DEPLOY_BUCKET = google_storage_bucket.deploy.name
  }

  filename = "cloudbuild.yaml"

  service_account = google_service_account.build.id

  depends_on = [google_project_service.required]
}

# --- pull request: gate only, no build artefacts, no deploy -------------------
resource "google_cloudbuild_trigger" "preview_pr" {
  count    = var.github_repository_id == "" ? 0 : 1
  name     = "${local.name}-preview-pr"
  project  = var.project_id
  location = var.region
  disabled = false

  description = "Pull request: lint, typecheck, unit and e2e tests. Pushes nothing."

  repository_event_config {
    repository = var.github_repository_id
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
  count    = var.github_repository_id == "" ? 0 : 1
  name     = "${local.name}-deploy-tag"
  project  = var.project_id
  location = var.region
  disabled = false

  description = "Manual: deploy an existing image tag. This is the rollback path."

  # A repository event config with no push or pull_request block makes this a
  # MANUAL trigger: it can only be invoked deliberately with `gcloud builds
  # submit` or from the console, and it always checks out main so the pipeline
  # config itself is trusted.
  repository_event_config {
    repository = var.github_repository_id
  }

  filename = "cloudbuild.deploy.yaml"

  substitutions = {
    _REGION        = var.region
    _ZONE          = var.zone
    _MIG           = google_compute_instance_group_manager.app.name
    _DOMAIN        = var.domain
    _DEPLOY_BUCKET = google_storage_bucket.deploy.name
    # Required at invocation: an immutable commit tag from the registry. There
    # is no mutable `latest` to default to.
    _DEPLOY_TAG = ""
  }

  service_account = google_service_account.build.id

  depends_on = [google_project_service.required]
}

output "trigger_deploy_main" {
  description = "Runs automatically on push to main, once github_repository_id is set."
  value       = var.github_repository_id == "" ? "(triggers skipped: set github_repository_id in terraform.tfvars)" : google_cloudbuild_trigger.deploy_main[0].trigger_id
}

output "trigger_rollback" {
  description = "Manual rollback command. _DEPLOY_REF is the commit whose runtime files the instances fetch from the deploy bucket — set it to the same commit as the tag for a true rollback."
  value       = <<-EOT
    gcloud builds submit --config=cloudbuild.deploy.yaml \
      --substitutions=_DEPLOY_TAG=<sha>,_DEPLOY_REF=<sha>,_MIG=${google_compute_instance_group_manager.app.name},_ZONE=${var.zone},_DOMAIN=${var.domain},_REGION=${var.region},_DEPLOY_BUCKET=${google_storage_bucket.deploy.name} \
      --project=${var.project_id} .
  EOT
}
