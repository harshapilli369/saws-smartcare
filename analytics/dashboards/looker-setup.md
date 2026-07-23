# Looker Studio Dashboard — Setup & Configuration

Coordinator-facing analytics dashboard for SAWS, sourced from Firestore via BigQuery.

> **Live dashboard link:** _TBD — rebuild pending._
> The previous report (`c7da8f52-…`) was bound to the old GCP project's BigQuery and no longer
> resolves. The team now shares project **`serverless-project-501905`**; rebuild the report there
> (§2) and paste the new URL here.
>
> Sharing must be set to **"Anyone with the link can view"** — the dashboard is required to be
> visible to *all* user types including guests, and that is the reason Looker Studio was chosen
> over QuickSight (anonymous viewing is a paid feature there).

---

## 1. Data source: Firestore → BigQuery

Looker Studio does not read Firestore directly, so the two collections are exported to BigQuery
and Looker connects to BigQuery. Both collections arrive in Firestore via the AWS→GCP mirror:
feedback (with the sentiment fields the sentiment Lambda writes) and appointments both
originate in AWS DynamoDB — see `docs/architecture/architectural_decisions.md` §9.

**Option A — Firebase "Stream Firestore to BigQuery" extension (recommended, near real-time):**
1. In the Firebase console → **Extensions** → install *Stream Firestore to BigQuery*.
2. Configure one instance per collection:
   - Collection path `feedback` → dataset `saws_analytics`, table prefix `feedback`.
   - Collection path `appointments` → dataset `saws_analytics`, table prefix `appointments`.
3. The extension creates a `*_raw_changelog` table and a `*_raw_latest` view. Point Looker at the
   `_raw_latest` views (they hold the current state of each doc).

**Option B — manual/scheduled export (simpler for a one-off demo):**
1. Export Firestore: `gcloud firestore export gs://<bucket>/exports/$(date +%F)`.
2. Load into BigQuery dataset `saws_analytics` (`bq load` or the console).
3. Re-run before the demo to refresh.

Either way you end up with two BigQuery tables/views in `saws_analytics`: **feedback** and **appointments**.

---

## 2. Report structure (required: 1 table + 2 charts)

Create a new Looker Studio report and add both BigQuery tables as data sources.

### 2.1 Feedback table
- **Chart type:** Table
- **Source:** `saws_analytics.feedback`
- **Columns:** `patientUsername`, `serviceId`, `feedbackText`, `sentimentLabel`, `sentimentScore`, `createdAt`
- **Sort:** `createdAt` descending
- Optional: conditional formatting on `sentimentLabel` (green POSITIVE / grey NEUTRAL / red NEGATIVE).

### 2.2 Appointment statistics chart
- **Chart type:** Column (or time-series)
- **Source:** `saws_analytics.appointments`
- **Dimension:** `status` (optionally break down by `date`)
- **Metric:** Record Count
- Shows the PENDING / APPROVED / REJECTED / CANCELLED distribution.

### 2.3 Service-popularity chart
- **Chart type:** Bar or Pie
- **Source:** `saws_analytics.appointments`
- **Dimension:** `service`
- **Metric:** Record Count
- Ranks the most-booked wellness services.

### 2.4 KPI scorecards (nice-to-have)
- Total feedback (Record Count on `feedback`).
- % positive (`sentimentLabel = POSITIVE` ÷ total).
- Total appointments.
- Total registered patients — from `users` if mirrored, otherwise seeded (see §4.3 of the build plan).

> Login-trend chart is **out of scope for Sprint 2** — login stats live in AWS `saws-auth-logs`
> and are not mirrored to GCP yet (Sprint 3).

---

## 3. Seeding data for the demo

Check whether the live mirror has already populated the collections before seeding — if `feedback`
and `appointments` hold real rows, skip this step rather than mixing seed docs into real data.

Authentication is Application Default Credentials, not a service-account key file: the shared
project blocks service-account key creation by org policy, and the appointments mirror uses
keyless Workload Identity Federation for the same reason.

```bash
gcloud auth application-default login
cd analytics/dashboards && npm install     # seed_data.js needs @google-cloud/firestore
GCLOUD_PROJECT=serverless-project-501905 npm run seed
```

The seed feedback docs already include the flat `sentimentScore`/`sentimentMagnitude`/`sentimentLabel`
fields, so the charts render without the live pipeline. For real scores end to end, submit feedback
through the AWS `/feedback` endpoint — the sentiment Lambda (`backend/feedback/analyze_sentiment.py`)
scores it via the **Google Natural Language API** and writes those fields back into the same
DynamoDB row, and the mirror copies them to Firestore. (Comprehend was the original choice but the
Learner Lab `LabRole` is not authorized for `comprehend:DetectSentiment`.)

The Natural Language API must be enabled in the project and an API key issued for it — that key is
supplied to the AWS side as `google_api_key` in `infrastructure/aws/terraform/terraform.tfvars`:

```bash
gcloud services enable language.googleapis.com
```

---

## 4. Sharing & evidence

1. **Share** → Manage access → "Anyone with the link can view". Paste the URL at the top of this file.
2. Capture for the sprint report:
   - Screenshot of the full dashboard.
   - Screenshot of a `feedback` doc in the Firestore console showing the flat `sentimentScore` /
     `sentimentMagnitude` / `sentimentLabel` fields.
   - Screenshot of the `saws_analytics` dataset in BigQuery (`bq ls saws_analytics`).
