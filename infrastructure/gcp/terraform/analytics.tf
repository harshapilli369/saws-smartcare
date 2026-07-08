# analytics.tf — Module 5 (Member 7), GCP side.
# Sentiment analysis moved to AWS (architectural_decisions.md §9), so the GCP
# Cloud Function was removed. What remains on GCP for this module is the dashboard
# pipeline (Firestore → BigQuery → Looker Studio) plus the service account below,
# which Member 3's mirror uses to write appointments + feedback/sentiment into
# Firestore for the dashboard to read.
#
# Kept in its own file (team convention) so it doesn't collide with main.tf.
# Firestore itself is declared in main.tf — referenced, not recreated.

# Least-privilege service account handed to Member 3 so the AWS mirror Lambda can
# write into Firestore. Key is generated out of band and never committed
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

output "firestore_writer_sa_email" {
  value = google_service_account.firestore_writer.email
}
