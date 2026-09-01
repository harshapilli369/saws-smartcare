# SmartCare Appointment and Wellness System (SAWS)

A serverless, multi-cloud healthcare appointment and wellness platform spanning
AWS and GCP. Patients book appointments through a React front end or a chatbot,
wellness coordinators approve them, notifications fan out asynchronously, and
patient feedback is scored for sentiment and surfaced on a dashboard.

**Course**: CSCI 5410 Serverless Data Processing, Dalhousie University
**Team**: seven students
**Repository**: 187 commits · 32 Python Lambda handlers · 110 tests across 21 test files · 15 Terraform files

---

## My contribution

This was a seven-person team project, so here is what was mine, taken from
`git log` rather than memory. **57 of the 187 commits** are mine.

**Owned end to end**

- **The feedback sentiment pipeline** (`backend/feedback/analyze_sentiment.py`,
  sole author). A DynamoDB stream on the feedback table triggers a Lambda that
  scores the comment and writes the label back into the same row. Amazon
  Comprehend was the first choice, but the AWS Academy LabRole is not authorised
  for `comprehend:DetectSentiment`, so it was re-pointed at the Google Natural
  Language API over REST without changing the trigger or the table. Only that
  one outbound call crosses to GCP; the feedback data itself never leaves AWS.
- **The analytics layer** on top of it: BigQuery load functions, the Looker
  Studio dashboard queries and the seed data (`analytics/`).
- **GitLab CI**, including keyless GCP authentication via Workload Identity
  Federation, Cloud Run rollouts pinned to an image SHA rather than `:latest`,
  and replacing stub jobs with real lint, test and `terraform validate` stages.

**Co-authored**

- **Infrastructure as code** across both clouds: the GCP Terraform stack and
  parts of the AWS Terraform and CloudFormation stacks.
- **MFA stages 2 and 3** (`stage2_security_qa.py`, `stage3_caesar_cipher.py`),
  with Akanksha Raut and Dhruti Patel. Stage 1 Cognito login was not my work.
- **Appointment booking** (`book_appointment.py`) and the **SQS-to-SNS
  notification processor** (`process_notification.py`).

**Not mine**: the Dialogflow chatbot agent and fulfilment, the Pub/Sub messaging
module, `send_reminders.py`, and the majority of the front end.

---

## Architecture

Two clouds, split by module rather than by layer.

| # | Module | Cloud | Services |
|---|--------|-------|----------|
| 1 | User management and authentication | AWS | Cognito, Lambda, DynamoDB |
| 2 | Virtual assistant (chatbot) | GCP | Dialogflow, Cloud Functions, Firestore |
| 3 | Message passing | GCP | Pub/Sub, Cloud Functions, Firestore |
| 4 | Notifications | AWS | SQS, SNS, Lambda |
| 5 | Data analysis and visualisation | AWS + GCP | DynamoDB Streams, Natural Language API, BigQuery, Looker Studio |
| 6 | Web app and deployment | GCP | Cloud Run, Terraform, Deployment Manager |

Three roles: **Guest**, **Registered Patient**, **Wellness Coordinator**.

**Authentication** is three staged factors: Cognito login, then a security
question and answer, then a Caesar-cipher challenge, each returning a session
token the next stage requires.

**Booking** writes to a DynamoDB appointments table and enqueues an SQS message.
`process_notification.py` picks it up, formats a templated message for the
action (`BOOK`, `APPROVE`, `REJECT`, `CANCEL`, `REMINDER`, `REGISTER`, `LOGIN`)
and publishes to SNS. A scheduled `send_reminders.py` scans for appointments one
day out and enqueues `REMINDER` events onto the same queue, so reminders reuse
the whole notification path rather than duplicating it.

**Feedback** is written to its own DynamoDB table. The table's stream triggers
sentiment scoring, the score is written back to the row, and the analytics
functions load it into BigQuery for Looker Studio.

**Two cross-cloud mirrors** keep GCP-side features working against AWS data:
appointments and feedback are mirrored into Firestore so Dialogflow can answer
appointment questions without reaching back into AWS.

Full diagram in [`docs/architecture/architecture-diagram.md`](docs/architecture/architecture-diagram.md);
the reasoning behind each choice is in
[`docs/architecture/architectural_decisions.md`](docs/architecture/architectural_decisions.md).

---

## Repository layout

```
backend/
├── auth/              Cognito login, security Q&A, Caesar cipher, profile
├── appointments/      book, approve, reject, cancel, list, logs, Firestore mirror
├── feedback/          submit, list, sentiment scoring, CSV export
├── notifications/     SQS to SNS processor, scheduled reminder scan
└── services/          wellness service catalogue
chatbot/               Dialogflow agent, intents, entities, fulfilment functions
messaging/             Pub/Sub publishers and subscriber Cloud Functions
analytics/             BigQuery load functions, Looker queries, seed data
appointments/functions BigQuery row shaping for appointments
frontend/              React app, Dockerfile, Cloud Build config
infrastructure/
├── aws/               CloudFormation and Terraform
└── gcp/               Terraform, Deployment Manager, Workload Identity config
docs/                  architecture, ERD, API contract, sprint reports, testing
tests/                 pytest suites per module
```

---

## Running it

**Prerequisites**: Python 3.11, Node 18+, Terraform 1.5+, an AWS account and a
GCP project.

```bash
# AWS: DynamoDB tables, Lambdas, SQS, SNS, Cognito
cd infrastructure/aws/terraform
cp terraform.tfvars.example terraform.tfvars   # fill in your values
terraform init && terraform apply

# GCP: Cloud Run, Pub/Sub, Firestore, BigQuery, Dialogflow
cd ../../gcp/terraform
cp terraform.tfvars.example terraform.tfvars
terraform init && terraform apply

# Front end
cd ../../../frontend
cp .env.example .env                            # point at your API Gateway URL
npm install && npm start
```

Both stacks are written to rebuild from a clean account. Detailed setup,
including the Dialogflow agent import, is in
[`docs/architecture/setup.md`](docs/architecture/setup.md).

---

## Tests

```bash
pytest tests/                       # 110 Python tests across 21 files
cd analytics/functions && npm test  # BigQuery row shaping
cd chatbot/functions  && npm test   # fulfilment
cd messaging/functions && npm test  # publisher and subscriber
```

Python coverage is heaviest on appointments (authorisation, booking, approval,
rejection, cancellation, logs, the Firestore mirror) and on auth (registration,
hashing, each MFA stage).

---

## CI

`.gitlab-ci.yml` runs four stages: **lint**, **test**, **build**, **deploy-gcp**.

Deployment authenticates to GCP through Workload Identity Federation, so no
service-account key exists in the repository or in CI variables. Cloud Run
revisions are pinned to an image SHA rather than a floating `:latest` tag.

---

## Documentation

| | |
| :--- | :--- |
| [Architecture diagram](docs/architecture/architecture-diagram.md) | System diagram including both cross-cloud mirrors |
| [Architectural decisions](docs/architecture/architectural_decisions.md) | Why each service was chosen |
| [ERD](docs/architecture/erd.md) | DynamoDB and Firestore data model |
| [API contract](docs/api/api-contract.md) | Endpoint reference |
| [MFA research](docs/architecture/mfa-research.md) | Options considered for the three factors |
| [IaC comparison](docs/architecture/iac-comparison.md) | CloudFormation against Terraform |
| Sprint reports | One per module, in `docs/sprint-reports/`, with UI evidence |
| Test plans | `docs/testing/`, including chatbot utterance tests |
