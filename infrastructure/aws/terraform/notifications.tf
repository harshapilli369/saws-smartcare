# Notifications module: the SQS event queue, the SQS → Lambda → SNS pipeline,
# and the scheduled appointment-reminder rule. Split into its own file to keep
# the notifications module's infra isolated from other members' resources in
# main.tf (same pattern as auth.tf / dynamodb.tf).
#
# Flow: producers (auth register/login lambdas, appointments booking lambda)
# send events to SQS → the queue triggers process_notification → it publishes
# the templated message to SNS → the email subscriber receives it. The Sprint 1
# scaffold had this backwards (SQS subscribed *to* SNS); that subscription is
# gone and the queue now drives the Lambda via an event source mapping.

variable "notification_email" {
  description = "Email address subscribed to the SNS topic; receives all SAWS notifications"
}

# ── SQS (event queue — producers: auth + appointments modules) ────────────────
resource "aws_sqs_queue" "appointments" {
  name                       = "saws-appointment-queue-${var.environment}"
  visibility_timeout_seconds = 60
  message_retention_seconds  = 86400
}

# ── SNS (user-facing notifications) ───────────────────────────────────────────
resource "aws_sns_topic" "notifications" {
  name = "saws-notifications-${var.environment}"
}

# The subscription must be confirmed once from the recipient's inbox before
# notifications arrive ("AWS Notification - Subscription Confirmation" email).
resource "aws_sns_topic_subscription" "email" {
  topic_arn = aws_sns_topic.notifications.arn
  protocol  = "email"
  endpoint  = var.notification_email
}

# ── process_notification Lambda (SQS-triggered) ───────────────────────────────
data "archive_file" "notification_lambda" {
  type        = "zip"
  source_dir  = "${path.module}/../../../backend/notifications"
  output_path = "${path.module}/build/notification-lambda.zip"
  excludes    = ["__pycache__"]
}

resource "aws_lambda_function" "process_notification" {
  function_name    = "saws-process-notification-${var.environment}"
  role             = data.aws_iam_role.lab_role.arn
  handler          = "process_notification.lambda_handler"
  runtime          = "python3.12"
  timeout          = 30
  filename         = data.archive_file.notification_lambda.output_path
  source_code_hash = data.archive_file.notification_lambda.output_base64sha256

  environment {
    variables = {
      SNS_TOPIC_ARN           = aws_sns_topic.notifications.arn
      APPOINTMENTS_TABLE_NAME = aws_dynamodb_table.appointments.name
    }
  }
}

resource "aws_lambda_event_source_mapping" "queue_to_notifier" {
  event_source_arn = aws_sqs_queue.appointments.arn
  function_name    = aws_lambda_function.process_notification.arn
  batch_size       = 10
}

# ── Appointment reminder (Sprint 2 prototype) ─────────────────────────────────
# A daily EventBridge rule drops a static REMINDER event onto the queue; for
# the demo it can also be fired manually from the EventBridge console. Sprint 3
# replaces the static payload with per-appointment lookups.
resource "aws_cloudwatch_event_rule" "appointment_reminder" {
  name                = "saws-appointment-reminder-${var.environment}"
  schedule_expression = "rate(1 day)"
}

resource "aws_cloudwatch_event_target" "reminder_to_queue" {
  rule = aws_cloudwatch_event_rule.appointment_reminder.name
  arn  = aws_sqs_queue.appointments.arn
  input = jsonencode({
    action    = "REMINDER"
    patientId = "scheduled-reminder"
  })
}

resource "aws_sqs_queue_policy" "allow_eventbridge_send" {
  queue_url = aws_sqs_queue.appointments.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "events.amazonaws.com" }
      Action    = "sqs:SendMessage"
      Resource  = aws_sqs_queue.appointments.arn
      Condition = {
        ArnEquals = { "aws:SourceArn" = aws_cloudwatch_event_rule.appointment_reminder.arn }
      }
    }]
  })
}

# ── Outputs (queue URL for producer modules, topic ARN for evidence) ──────────
output "notifications_queue_url" {
  value = aws_sqs_queue.appointments.url
}

output "notifications_topic_arn" {
  value = aws_sns_topic.notifications.arn
}
