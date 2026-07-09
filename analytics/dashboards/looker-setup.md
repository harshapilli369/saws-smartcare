# Looker Studio Dashboard — Setup & Configuration

Coordinator-facing analytics dashboard for SAWS, sourced from Firestore via BigQuery.

> **Live dashboard link:** https://datastudio.google.com/reporting/c7da8f52-8565-4ed9-a47b-becd0a564e7c
> (sharing must be set to **"Anyone with the link can view"** for teammates/graders to open it).

---

## 1. Data source: Firestore → BigQuery

Looker Studio does not read Firestore directly, so the two collections are exported to BigQuery
and Looker connects to BigQuery. Both collections arrive in Firestore via the AWS→GCP mirror:
feedback (with the sentiment fields the Comprehend Lambda writes) and appointments both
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

Run the seed script so the charts aren't empty:
```bash
export GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json
export GCLOUD_PROJECT=<your-gcp-project-id>
node analytics/dashboards/seed_data.js
```
The seed feedback docs already include the flat `sentimentScore`/`sentimentMagnitude`/`sentimentLabel`
fields, so the charts render without the live pipeline. For real scores end to end, submit feedback
through the AWS `/feedback` endpoint — the Comprehend Lambda (`backend/feedback/analyze_sentiment.py`)
fills those fields in and the mirror copies them to Firestore.

---

## 4. Sharing & evidence

1. **Share** → Manage access → "Anyone with the link can view". Paste the URL at the top of this file.
2. Capture for the sprint report:
   - Screenshot of the full dashboard.
   - Screenshot of a `feedback` doc in the Firestore console showing the nested `sentiment` object.
