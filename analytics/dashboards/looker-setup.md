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

### 2.4 Login statistics + total registered patients (Sprint 3)
- **Login-trend chart:** time-series on `login_events`, dimension `DATE(timestamp)`, metric
  Record Count.
- **Total registered patients scorecard:** `COUNT(DISTINCT username) WHERE role = 'Patient'`
  on `login_events`.
- Both were out of scope in Sprint 2 (login data lived only in AWS `saws-auth-logs`); the
  cross-cloud mirror now carries login events into the `login_events` table, so these are in
  scope. Until the live mirror is streaming, the `login_events` table is populated from the
  seed data (§3).

### 2.5 KPI scorecards (nice-to-have)
- Total feedback (Record Count on `feedback`).
- % positive (`sentimentLabel = POSITIVE` ÷ total).
- Total appointments.

> The exact validated SQL for every chart above lives in
> [`dashboard_queries.sql`](dashboard_queries.sql) — each query becomes a Looker Studio
> "Custom Query" BigQuery data source.

---

## 3. Seeding data for the demo

Two ways to populate the charts before the live pipeline is streaming, depending on whether
you want data in Firestore, BigQuery, or both.

**Firestore (feeds the live extension path):**
```bash
export GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json
export GCLOUD_PROJECT=<your-gcp-project-id>
node analytics/dashboards/seed_data.js   # feedback, appointments, loginEvents
```

**BigQuery directly (fastest for building/testing the dashboard):**
```bash
PROJECT=<your-gcp-project-id>
bq load --project_id=$PROJECT --source_format=CSV --skip_leading_rows=1 --autodetect --replace \
  saws_analytics.feedback     analytics/dashboards/feedback_seed.csv
bq load --project_id=$PROJECT --source_format=CSV --skip_leading_rows=1 --autodetect --replace \
  saws_analytics.appointments analytics/dashboards/appointments_seed.csv
bq load --project_id=$PROJECT --source_format=CSV --skip_leading_rows=1 --autodetect --replace \
  saws_analytics.login_events analytics/dashboards/login_events_seed.csv
```
This creates the three tables Looker reads and loads the seed rows straight into them, no
Firestore/extension round-trip needed. Swap in real data later by re-running against live
tables. The seed feedback rows already include the flat
`sentimentScore`/`sentimentMagnitude`/`sentimentLabel` fields, so charts render immediately. For
real scores end to end, submit feedback through the AWS `/feedback` endpoint — the sentiment
Lambda (`backend/feedback/analyze_sentiment.py`) fills those fields in and the mirror carries
them across.

---

## 4. Sharing & evidence

1. **Share** → Manage access → "Anyone with the link can view". Paste the URL at the top of this file.
2. Capture for the sprint report:
   - Screenshot of the full dashboard.
   - Screenshot of a `feedback` doc in the Firestore console showing the nested `sentiment` object.
