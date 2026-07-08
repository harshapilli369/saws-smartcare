terraform {
  required_version = ">= 1.5"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
    # used by messaging.tf to zip the Cloud Function sources (a module may
    # only declare required_providers once, so it lives here)
    archive = {
      source  = "hashicorp/archive"
      version = "~> 2.4"
    }
  }
  backend "gcs" {
    bucket = "saws-terraform-state-gcp"
    prefix = "gcp/terraform.tfstate"
  }
}

provider "google" {
  project = var.gcp_project_id
  region  = var.gcp_region
}

variable "gcp_project_id" {}
variable "gcp_region" { default = "us-central1" }
variable "environment" { default = "dev" }

# ── Firestore (Native mode) ───────────────────────────────────────────────────
resource "google_firestore_database" "saws" {
  name        = "(default)"
  location_id = var.gcp_region
  type        = "FIRESTORE_NATIVE"
}

# ── Cloud Functions ───────────────────────────────────────────────────────────
# (messaging's Pub/Sub + functions live in module-owned messaging.tf)
resource "google_cloudfunctions2_function" "chatbot_fulfillment" {
  name     = "saws-chatbot-fulfillment-${var.environment}"
  location = var.gcp_region

  build_config {
    runtime     = "nodejs20"
    entry_point = "fulfillment"
    source {
      storage_source {
        bucket = google_storage_bucket.functions.name
        object = "chatbot/function.zip"
      }
    }
  }

  service_config {
    max_instance_count = 10
    available_memory   = "256M"
    timeout_seconds    = 60
  }
}

# ── Cloud Run (React Frontend) ────────────────────────────────────────────────
resource "google_cloud_run_v2_service" "frontend" {
  name     = "saws-frontend-${var.environment}"
  location = var.gcp_region
  ingress  = "INGRESS_TRAFFIC_ALL"

  template {
    containers {
      image = "gcr.io/${var.gcp_project_id}/saws-frontend:latest"
      ports {
        container_port = 8080
      }
      resources {
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
      }
    }
  }
}

resource "google_cloud_run_v2_service_iam_member" "frontend_public" {
  project  = var.gcp_project_id
  location = var.gcp_region
  name     = google_cloud_run_v2_service.frontend.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}

# ── GCS Bucket (Cloud Function source) ───────────────────────────────────────
resource "google_storage_bucket" "functions" {
  name     = "saws-functions-${var.gcp_project_id}-${var.environment}"
  location = var.gcp_region
  # required by the org policy constraints/storage.uniformBucketLevelAccess
  # on personal Google accounts; also the recommended default
  uniform_bucket_level_access = true
}
