# Appointments module: the booking/approval Lambdas, their HTTP API, and the
# cross-cloud mirror (DynamoDB Stream -> Lambda -> GCP Firestore). Split into
# its own file to keep this module's resources isolated from other members'
# (same pattern as auth.tf). The DynamoDB tables themselves live in
# dynamodb.tf (owned by the foundations module); this file only adds the
# stream-consuming side.

variable "gcp_project_id" {
  description = "GCP project the cross-cloud appointment mirror writes to (e.g. myserverlessproject-501820)."
  type        = string
  default     = ""
}

# Not secret -- this is the structural config (audience, STS/impersonation
# endpoints) produced by `gcloud iam workload-identity-pools
# create-cred-config --aws`, not a credential. The real secret material is
# this Lambda's own AWS execution-role creds, which never leave AWS. Key
# creation is blocked by an org policy on the target GCP project
# (constraints/iam.disableServiceAccountKeyCreation, not overridable by the
# project owner), which is why this uses Workload Identity Federation
# instead of a downloadable service-account key.
variable "gcp_workload_identity_config" {
  description = "AWS Workload Identity Federation credential config JSON (from `gcloud iam workload-identity-pools create-cred-config --aws`) for the cross-cloud appointment mirror Lambda. Leave empty to deploy everything except an active mirror."
  type        = string
  default     = ""
}

# ── Lambda packaging (booking/approval handlers) ───────────────────────────────
# Same flat-zip-multiple-handlers approach as auth.tf's auth_lambdas archive.
data "archive_file" "appointments_lambdas" {
  type        = "zip"
  source_dir  = "${path.module}/../../../backend/appointments"
  output_path = "${path.module}/build/appointments-lambdas.zip"
  excludes    = ["__pycache__"]
}

locals {
  appointments_lambda_env = {
    APPOINTMENTS_TABLE_NAME     = aws_dynamodb_table.appointments.name
    APPOINTMENT_LOGS_TABLE_NAME = aws_dynamodb_table.appointment_logs.name
    SERVICES_TABLE_NAME         = aws_dynamodb_table.services.name
    NOTIFICATIONS_QUEUE_URL     = aws_sqs_queue.appointments.url
  }

  mirror_lambda_env = merge(local.appointments_lambda_env, {
    GCP_PROJECT_ID               = var.gcp_project_id
    GCP_WORKLOAD_IDENTITY_CONFIG = var.gcp_workload_identity_config
  })

  appointments_handlers = {
    book    = "book_appointment.lambda_handler"
    my      = "get_my_appointments.lambda_handler"
    get_one = "get_appointment.lambda_handler"
    list    = "list_appointments_by_status.lambda_handler"
    approve = "approve_appointment.lambda_handler"
    reject  = "reject_appointment.lambda_handler"
    cancel  = "cancel_appointment.lambda_handler"
    logs    = "get_appointment_logs.lambda_handler"
  }
}

resource "aws_lambda_function" "appointments" {
  for_each         = local.appointments_handlers
  function_name    = "saws-appointments-${each.key}-${var.environment}"
  role             = data.aws_iam_role.lab_role.arn
  handler          = each.value
  runtime          = "python3.12"
  timeout          = 10
  filename         = data.archive_file.appointments_lambdas.output_path
  source_code_hash = data.archive_file.appointments_lambdas.output_base64sha256

  environment {
    variables = local.appointments_lambda_env
  }
}

# ── Cross-cloud mirror: GCP Firestore dependency layer ──────────────────────────
# google-cloud-firestore isn't in the Lambda Python runtime, and this only
# needs to be attached to one function, so it's packaged as its own layer
# rather than bundled into every appointments Lambda. Built with
# --platform/--only-binary so the layer contains Linux wheels regardless of
# which OS runs `terraform apply` (grpcio, a transitive dependency, ships
# platform-specific binaries).
resource "null_resource" "firestore_layer_deps" {
  triggers = {
    requirements_hash = filesha256("${path.module}/firestore-layer-requirements.txt")
  }

  provisioner "local-exec" {
    working_dir = path.module
    command     = "pip install -r firestore-layer-requirements.txt --platform manylinux2014_x86_64 --implementation cp --python-version 3.12 --only-binary=:all: --target build/firestore-layer/python --upgrade"
  }
}

data "archive_file" "firestore_layer" {
  type        = "zip"
  source_dir  = "${path.module}/build/firestore-layer"
  output_path = "${path.module}/build/firestore-layer.zip"
  depends_on  = [null_resource.firestore_layer_deps]
}

resource "aws_lambda_layer_version" "firestore" {
  layer_name          = "saws-firestore-deps-${var.environment}"
  filename            = data.archive_file.firestore_layer.output_path
  source_code_hash    = data.archive_file.firestore_layer.output_base64sha256
  compatible_runtimes = ["python3.12"]
}

resource "aws_lambda_function" "mirror_to_firestore" {
  function_name = "saws-appointments-mirror-${var.environment}"
  role          = data.aws_iam_role.lab_role.arn
  handler       = "mirror_to_firestore.lambda_handler"
  runtime       = "python3.12"
  # Longer than the other appointment Lambdas: the WIF credential exchange
  # is a multi-hop chain (AWS STS -> Google STS -> SA impersonation ->
  # Firestore), which 10s wasn't enough for, especially on a cold start
  # loading the ~30MB Firestore/grpc layer.
  timeout          = 30
  filename         = data.archive_file.appointments_lambdas.output_path
  source_code_hash = data.archive_file.appointments_lambdas.output_base64sha256
  layers           = [aws_lambda_layer_version.firestore.arn]

  environment {
    variables = local.mirror_lambda_env
  }
}

# DynamoDB Stream (enabled on the table in dynamodb.tf) -> mirror Lambda.
# This is what makes the mirror event-driven off a real booking/status
# change rather than a hand-seeded Firestore doc.
resource "aws_lambda_event_source_mapping" "appointments_stream" {
  event_source_arn  = aws_dynamodb_table.appointments.stream_arn
  function_name     = aws_lambda_function.mirror_to_firestore.arn
  starting_position = "LATEST"
  batch_size        = 1
}

# ── HTTP API ──────────────────────────────────────────────────────────────────
resource "aws_apigatewayv2_api" "appointments" {
  name          = "saws-appointments-api-${var.environment}"
  protocol_type = "HTTP"

  cors_configuration {
    allow_origins = var.frontend_origins
    allow_methods = ["GET", "POST", "PATCH", "OPTIONS"]
    allow_headers = ["content-type", "authorization"]
  }
}

resource "aws_apigatewayv2_stage" "appointments_default" {
  api_id      = aws_apigatewayv2_api.appointments.id
  name        = "$default"
  auto_deploy = true
}

# JWT authorizers are scoped to a single API, so this module gets its own
# (pointed at the same Cognito user pool/client auth.tf provisions) rather
# than reusing auth.tf's authorizer object directly. Role checks (Patient vs
# Coordinator) happen inside each handler via appointments_common.is_coordinator,
# same as backend/auth/get_profile.py -- this authorizer only proves identity.
resource "aws_apigatewayv2_authorizer" "appointments_cognito" {
  api_id           = aws_apigatewayv2_api.appointments.id
  authorizer_type  = "JWT"
  identity_sources = ["$request.header.Authorization"]
  name             = "saws-appointments-cognito-authorizer"

  jwt_configuration {
    audience = [aws_cognito_user_pool_client.web.id]
    issuer   = "https://cognito-idp.${var.aws_region}.amazonaws.com/${aws_cognito_user_pool.saws.id}"
  }
}

locals {
  appointments_routes = {
    book    = { method = "POST", path = "/appointments", lambda = aws_lambda_function.appointments["book"] }
    my      = { method = "GET", path = "/appointments/me", lambda = aws_lambda_function.appointments["my"] }
    list    = { method = "GET", path = "/appointments", lambda = aws_lambda_function.appointments["list"] }
    get_one = { method = "GET", path = "/appointments/{appointmentId}", lambda = aws_lambda_function.appointments["get_one"] }
    approve = { method = "PATCH", path = "/appointments/{appointmentId}/approve", lambda = aws_lambda_function.appointments["approve"] }
    reject  = { method = "PATCH", path = "/appointments/{appointmentId}/reject", lambda = aws_lambda_function.appointments["reject"] }
    cancel  = { method = "PATCH", path = "/appointments/{appointmentId}/cancel", lambda = aws_lambda_function.appointments["cancel"] }
    logs    = { method = "GET", path = "/appointments/{appointmentId}/logs", lambda = aws_lambda_function.appointments["logs"] }
  }
}

resource "aws_apigatewayv2_integration" "appointments" {
  for_each               = local.appointments_routes
  api_id                 = aws_apigatewayv2_api.appointments.id
  integration_type       = "AWS_PROXY"
  integration_uri        = each.value.lambda.invoke_arn
  payload_format_version = "2.0"
}

resource "aws_apigatewayv2_route" "appointments" {
  for_each           = local.appointments_routes
  api_id             = aws_apigatewayv2_api.appointments.id
  route_key          = "${each.value.method} ${each.value.path}"
  target             = "integrations/${aws_apigatewayv2_integration.appointments[each.key].id}"
  authorization_type = "JWT"
  authorizer_id      = aws_apigatewayv2_authorizer.appointments_cognito.id
}

resource "aws_lambda_permission" "appointments" {
  for_each      = local.appointments_routes
  statement_id  = "AllowAPIGatewayInvoke-${each.key}"
  action        = "lambda:InvokeFunction"
  function_name = each.value.lambda.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.appointments.execution_arn}/*/*"
}

# Note: DynamoDB Streams are pull-based (Lambda polls via
# aws_lambda_event_source_mapping using its own execution role), unlike
# SNS/S3 push triggers -- no aws_lambda_permission resource policy is needed
# for the stream to invoke this function.

# ── Outputs for the frontend .env ─────────────────────────────────────────────
output "appointments_api_endpoint" {
  value = aws_apigatewayv2_api.appointments.api_endpoint
}
