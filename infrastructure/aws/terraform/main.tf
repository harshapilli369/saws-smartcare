terraform {
  required_version = ">= 1.5"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    archive = {
      source  = "hashicorp/archive"
      version = "~> 2.4"
    }
  }
  backend "s3" {
    bucket = "saws-terraform-state"
    key    = "aws/terraform.tfstate"
    region = "us-east-1"
  }
}

provider "aws" {
  region = var.aws_region
}

variable "aws_region" {
  default = "us-east-1"
}

variable "environment" {
  default = "dev"
}

# ── Cognito ───────────────────────────────────────────────────────────────────
resource "aws_cognito_user_pool" "saws" {
  name = "saws-user-pool-${var.environment}"

  password_policy {
    minimum_length    = 8
    require_uppercase = true
    require_lowercase = true
    require_numbers   = true
  }

  auto_verified_attributes = ["email"]
}

resource "aws_cognito_user_pool_client" "web" {
  name         = "saws-web-client"
  user_pool_id = aws_cognito_user_pool.saws.id

  explicit_auth_flows = [
    "ALLOW_USER_PASSWORD_AUTH",
    "ALLOW_REFRESH_TOKEN_AUTH",
  ]
}

# ── DynamoDB ──────────────────────────────────────────────────────────────────
resource "aws_dynamodb_table" "users" {
  name         = "saws-users-${var.environment}"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "userId"

  attribute {
    name = "userId"
    type = "S"
  }
}

resource "aws_dynamodb_table" "appointments" {
  name         = "saws-appointments-${var.environment}"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "appointmentId"

  attribute {
    name = "appointmentId"
    type = "S"
  }

  attribute {
    name = "patientId"
    type = "S"
  }

  global_secondary_index {
    name            = "patientId-index"
    hash_key        = "patientId"
    projection_type = "ALL"
  }
}

resource "aws_dynamodb_table" "services" {
  name         = "saws-services-${var.environment}"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "serviceId"

  attribute {
    name = "serviceId"
    type = "S"
  }
}

# ── SQS ───────────────────────────────────────────────────────────────────────
resource "aws_sqs_queue" "appointments" {
  name                       = "saws-appointment-queue-${var.environment}"
  visibility_timeout_seconds = 60
  message_retention_seconds  = 86400
}

# ── SNS ───────────────────────────────────────────────────────────────────────
resource "aws_sns_topic" "notifications" {
  name = "saws-notifications-${var.environment}"
}

resource "aws_sns_topic_subscription" "sqs_target" {
  topic_arn = aws_sns_topic.notifications.arn
  protocol  = "sqs"
  endpoint  = aws_sqs_queue.appointments.arn
}
