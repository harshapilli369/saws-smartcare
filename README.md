# SmartCare Appointment and Wellness System (SAWS)

**Course**: CSCI 5410/S26 — Dalhousie University  
**Team Size**: ~7 Members  
**Project Leader**: TA - Prashant Rawat

## Overview

SAWS is a cloud-native, serverless healthcare appointment and wellness platform built on AWS and GCP. It supports three user types: Guests, Registered Patients, and Wellness Coordinators.

## Architecture

Multi-cloud deployment:
- **AWS**: Authentication (Cognito), Lambda functions, DynamoDB, SQS, SNS
- **GCP**: Dialogflow chatbot, Cloud Functions, Firestore, Pub/Sub, Cloud Run, Looker Studio

See [docs/architecture/architecture-diagram.md](docs/architecture/architecture-diagram.md) for the
full system diagram, including the two AWS→GCP cross-cloud mirrors (appointments and feedback).

## Modules

| # | Module | Cloud | Technologies |
|---|--------|-------|-------------|
| 1 | User Management & Authentication | AWS | Cognito, Lambda, DynamoDB |
| 2 | Virtual Assistant (Chatbot) | GCP | Dialogflow, Cloud Functions, Firestore |
| 3 | Message Passing | GCP | Pub/Sub, Cloud Functions, Firestore |
| 4 | Notifications | AWS | SQS, SNS, Lambda |
| 5 | Data Analysis & Visualization | GCP | Natural Language API, Looker Studio, Firestore |
| 6 | Web App & Deployment | GCP | Cloud Run, Terraform, Deployment Manager |

## Project Structure

```
saws/
├── frontend/              # React application
├── backend/
│   ├── auth/              # Lambda: MFA Stage 2 & 3
│   ├── appointments/      # Lambda: booking, approval, history
│   └── notifications/     # Lambda: SQS → SNS pipeline
├── chatbot/               # Dialogflow configs + Cloud Functions
├── messaging/             # GCP Pub/Sub + subscriber Cloud Functions
├── analytics/             # Sentiment analysis + dashboard configs
├── infrastructure/
│   ├── aws/               # CloudFormation + Terraform for AWS
│   └── gcp/               # Terraform + Deployment Manager for GCP
├── docs/                  # Architecture, sprint reports, API docs
└── tests/                 # Test cases per module
```

## Getting Started

See [docs/architecture/setup.md](docs/architecture/setup.md) for environment setup.

## Branching Strategy

- `main` — production-ready code only
- `develop` — integration branch
- `feature/<module-name>` — per-feature development
- `fix/<issue-id>` — bug fixes

## Sprint Timeline

| Sprint | Phase | Focus |
|--------|-------|-------|
| Sprint 1 | Planning | Architecture, repo setup, research |
| Sprint 2 | Development | Core modules implementation |
| Sprint 3 | Development | Integration, testing |
| Sprint 4 | Closing | Final demo, documentation |
