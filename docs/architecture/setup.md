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
