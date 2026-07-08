# Messaging Module (Member 5) — GCP Pub/Sub + Cloud Functions + Firestore

Asynchronous message passing for patient concerns:

```
patient / chatbot
      │  POST { patientId, concern, sessionId? }
      ▼
publishConcern (HTTP Cloud Function)
      │  publishes JSON message
      ▼
Pub/Sub topic  saws-patient-concerns-<env>
      │  push subscription
      ▼
handleMessage (Cloud Function)
      │  picks a random available coordinator from Firestore `coordinators`
      ▼
Firestore `communicationLogs`  { patientId, coordinatorId, concern, status: OPEN | UNASSIGNED }
```

If no coordinator is available the concern is still logged with
`status: UNASSIGNED` (nothing crashes, the message is acked).

## Deploy

Prereqs: `gcloud` CLI authenticated (`gcloud auth login` +
`gcloud auth application-default login`), a GCP project with billing, and
these APIs enabled:

```sh
gcloud services enable pubsub.googleapis.com cloudfunctions.googleapis.com \
  run.googleapis.com cloudbuild.googleapis.com firestore.googleapis.com \
  artifactregistry.googleapis.com storage.googleapis.com
```

Then from `infrastructure/gcp/terraform/`:

```sh
terraform init
terraform apply -var="gcp_project_id=<your-project-id>"
```

The messaging resources are defined in `messaging.tf`. Terraform zips
`messaging/functions/` (both functions ship in one bundle with two entry
points) and uploads it to the functions bucket; the hash-suffixed object name
forces a redeploy when the source changes.

## Seed coordinators

```sh
cd messaging/functions && npm install
node ../seed_coordinators.js
```

Creates three coordinators (two `available: true`, one `false`).

## Test end to end

```sh
# URL comes from the terraform output `publish_concern_url`
curl -s -X POST "$PUBLISH_URL" \
  -H 'Content-Type: application/json' \
  -d '{"patientId":"patient-demo-1","concern":"I need to reschedule my appointment","sessionId":"sess-1"}'
# → 202 {"message":"Concern submitted","messageId":"..."}
```

Verify:

1. **Firestore** → `communicationLogs` has a new doc with `status: OPEN` and a
   `coordinatorId` from the seeded coordinators.
2. **Cloud Functions logs**: `gcloud functions logs read saws-message-handler-dev --region=us-central1`
   shows `Concern from patient ... assigned to coordinator ...`.
3. **No-coordinator path**: set every coordinator's `available` to `false` in
   the Firestore console, publish again → doc logged with `UNASSIGNED`, no
   error in the logs.

## Interfaces

- **Chatbot (Member 4):** the `SubmitConcern` intent POSTs to `publishConcern`.
- **Frontend (Member 6):** patient concern form POSTs to `publishConcern`;
  coordinator dashboard reads `communicationLogs`.
- **Shared Firestore collections:** `coordinators`, `communicationLogs`.
