# analytics.tf — Module 5 (Member 7): sentiment Cloud Function + Natural Language API.
# Kept in its own file (team convention) so these infra edits don't collide with
# others' resources in main.tf. Firestore and the functions bucket are declared in
# main.tf — referenced here, NOT recreated.

# Enable the Natural Language API for this project.
resource "google_project_service" "language" {
  service            = "language.googleapis.com"
  disable_on_destroy = false
}

# Zip the function source and upload it to the shared functions bucket.
data "archive_file" "sentiment" {
  type        = "zip"
  source_dir  = "${path.module}/../../../analytics/sentiment"
  output_path = "${path.module}/build/sentiment.zip"
  excludes    = ["node_modules", ".gcloudignore"]
}

resource "google_storage_bucket_object" "sentiment_src" {
  name   = "analytics/sentiment-${data.archive_file.sentiment.output_md5}.zip"
  bucket = google_storage_bucket.functions.name
  source = data.archive_file.sentiment.output_path
}

resource "google_cloudfunctions2_function" "analyze_feedback" {
  name     = "saws-analyze-feedback-${var.environment}"
  location = var.gcp_region

  build_config {
    runtime     = "nodejs20"
    entry_point = "analyzeFeedback"
    source {
      storage_source {
        bucket = google_storage_bucket.functions.name
        object = google_storage_bucket_object.sentiment_src.name
      }
    }
  }

  service_config {
    max_instance_count = 5
    available_memory   = "256M"
    timeout_seconds    = 60
  }

  depends_on = [google_project_service.language]
}

# Let the frontend call the function directly (public invoke). Tightened in Sprint 3.
resource "google_cloud_run_v2_service_iam_member" "analyze_feedback_public" {
  project  = var.gcp_project_id
  location = var.gcp_region
  name     = google_cloudfunctions2_function.analyze_feedback.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}

# Least-privilege service account handed to Member 3 so the AWS booking Lambda can
# mirror appointments into Firestore. Key is generated out of band and never committed
# (see .gitignore: *service-account*.json). Resolves Sprint 1's cross-cloud IAM decision.
resource "google_service_account" "firestore_writer" {
  account_id   = "saws-firestore-writer"
  display_name = "AWS to Firestore mirror writer (Member 3)"
}

resource "google_project_iam_member" "firestore_writer_role" {
  project = var.gcp_project_id
  role    = "roles/datastore.user"
  member  = "serviceAccount:${google_service_account.firestore_writer.email}"
}

output "analyze_feedback_url" {
  value = google_cloudfunctions2_function.analyze_feedback.service_config[0].uri
}

output "firestore_writer_sa_email" {
  value = google_service_account.firestore_writer.email
}
