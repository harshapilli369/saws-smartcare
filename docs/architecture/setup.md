# Development Environment Setup

## Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| Node.js | 18+ | Frontend + Cloud Functions |
| Python | 3.11+ | Lambda functions |
| AWS CLI | 2.x | Deploy to AWS |
| Terraform | 1.5+ | Infrastructure provisioning |
| Google Cloud SDK | latest | Deploy to GCP |
| Docker | 24+ | Build frontend container |

## AWS Setup

```bash
aws configure
# Enter: Access Key ID, Secret Access Key, Region (us-east-1), Output (json)
```

## GCP Setup

```bash
gcloud auth login
gcloud config set project <YOUR_GCP_PROJECT_ID>
gcloud auth application-default login
```

## Frontend (Local)

```bash
cd frontend
cp .env.example .env   # fill in API URLs and Cognito config
npm install
npm start
```

## Backend (Local Testing)

```bash
cd backend/auth
pip install -r requirements.txt
pytest ../../tests/auth/ -v
```

## Infrastructure (Terraform)

```bash
cd infrastructure/aws/terraform
terraform init
terraform plan
terraform apply

cd ../../gcp/terraform
terraform init
terraform plan
terraform apply
```

## Environment Variables

Copy `terraform.tfvars.example` to `terraform.tfvars` and fill in:

```hcl
gcp_project_id = "your-gcp-project-id"
environment    = "dev"
```

## Integration Environment

The team deploys into **one shared environment**, not a personal copy per member. Every
Terraform resource name is suffixed `-${var.environment}` (e.g. `saws-appointments-mirror-dev`),
so two people applying with `environment = "dev"` against the same cloud accounts converge on the
same resources rather than colliding — that only works if everyone points at the same accounts
and the same remote state, not just the same environment string.

- **AWS**: Learner Lab account this team shares, region `us-east-1`. State: S3 bucket
  `saws-terraform-state`, key `aws/terraform.tfstate` (see `infrastructure/aws/terraform/main.tf`
  `backend "s3"` block). No `terraform.tfvars` is committed (only `.example`) — get the real
  values (notably `google_api_key` and, once the feedback mirror is live, the GCP-side URLs
  below) from the team rather than inventing your own.
- **GCP**: project `serverless-project-501905`, region `us-central1` — already committed in
  `infrastructure/gcp/terraform/terraform.tfvars`, don't create a second project. State: GCS
  bucket `saws-terraform-state-gcp`, prefix `gcp/terraform.tfstate` (`main.tf` `backend "gcs"`
  block).
- **Branch convention** (README "Branching Strategy"): work in `feature/<module-name>`, merge to
  `develop` — the integration branch — before `main`. Point local `.env` / `terraform.tfvars`
  files at what's actually deployed from `develop`, not at a locally-applied one-off stack, so
  the whole team is testing against the same live endpoints.

### Cross-cloud variable hand-off

Both mirrors (`architecture-diagram.md`) need a value produced by one Terraform tree fed into the
other's `terraform.tfvars` — apply in this order:

1. `infrastructure/gcp/terraform`: `terraform apply`, then note the outputs
   `feedback_mirror_url` and (for the appointments mirror) the Workload Identity Federation
   config from `gcloud iam workload-identity-pools create-cred-config --aws` (one-time GCP-side
   setup, not a Terraform output).
2. `infrastructure/aws/terraform`: set `gcp_workload_identity_config`, `gcp_project_id`,
   `gcp_feedback_mirror_url`, and (if `feedback_export_shared_secret` was set on the GCP side)
   `gcp_feedback_mirror_shared_secret` in `terraform.tfvars`, then `terraform apply`.

Both mirror Lambdas deploy fine with these left blank (default `""`) — they just skip the GCP
notify/write step and log why, rather than failing. See `feedback_export.tf` /
`appointments.tf`.
