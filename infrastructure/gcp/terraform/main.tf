terraform {
  required_version = ">= 1.5"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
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

# ── Pub/Sub (Message Passing) ─────────────────────────────────────────────────
resource "google_pubsub_topic" "patient_concerns" {
  name = "saws-patient-concerns-${var.environment}"
}

resource "google_pubsub_subscription" "coordinator_sub" {
  name  = "saws-coordinator-subscription-${var.environment}"
  topic = google_pubsub_topic.patient_concerns.name

  ack_deadline_seconds = 30

  push_config {
    push_endpoint = google_cloudfunctions2_function.message_handler.service_config[0].uri
  }
}

# ── Cloud Functions ───────────────────────────────────────────────────────────
resource "google_cloudfunctions2_function" "message_handler" {
  name     = "saws-message-handler-${var.environment}"
  location = var.gcp_region

  build_config {
    runtime     = "nodejs20"
    entry_point = "handleMessage"
    source {
      storage_source {
        bucket = google_storage_bucket.functions.name
        object = "messaging/function.zip"
      }
    }
  }

  service_config {
    max_instance_count = 10
    available_memory   = "256M"
    timeout_seconds    = 60
  }
}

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
}
