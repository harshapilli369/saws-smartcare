import json
import os
import uuid
from datetime import datetime, timezone

import boto3

dynamodb = boto3.resource('dynamodb')
sqs = boto3.client('sqs')

appointments_table = dynamodb.Table(os.environ.get('APPOINTMENTS_TABLE_NAME', 'saws-appointments-dev'))
appointment_logs_table = dynamodb.Table(os.environ.get('APPOINTMENT_LOGS_TABLE_NAME', 'saws-appointment-logs-dev'))
NOTIFICATIONS_QUEUE_URL = os.environ.get('NOTIFICATIONS_QUEUE_URL', '')

COORDINATOR_GROUP = 'Coordinators'


def response(status_code, message, data=None):
    body = {'message': message}
    if data is not None:
        body['data'] = data
    return {
        'statusCode': status_code,
        'headers': {'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*'},
        'body': json.dumps(body, default=str),
    }


def get_claims(event):
    return event.get('requestContext', {}).get('authorizer', {}).get('jwt', {}).get('claims', {})


def get_username(event):
    email = get_claims(event).get('email', '')
    return email.strip().lower() or None


def get_roles(event):
    # API Gateway's HTTP API JWT authorizer stringifies array claims as
    # "[a, b]" (brackets kept) rather than a plain comma-joined list --
    # same quirk worked around in backend/auth/get_profile.py.
    groups = get_claims(event).get('cognito:groups', '')
    groups = groups.strip('[]') if isinstance(groups, str) else ''
    return [g.strip() for g in groups.split(',') if g.strip()]


def is_coordinator(event):
    return COORDINATOR_GROUP in get_roles(event)


def now_iso():
    return datetime.now(timezone.utc).isoformat()


def get_path_param(event, name):
    return (event.get('pathParameters') or {}).get(name)


def get_appointment_or_none(appointment_id):
    if not appointment_id:
        return None
    return appointments_table.get_item(Key={'appointmentId': appointment_id}).get('Item')


def write_log(appointment_id, action, performed_by, details=''):
    appointment_logs_table.put_item(Item={
        'logId': uuid.uuid4().hex,
        'appointmentId': appointment_id,
        'action': action,
        'performedBy': performed_by,
        'details': details,
        'createdAt': now_iso(),
    })


def enqueue_notification(action, appointment_id, patient_username):
    if not NOTIFICATIONS_QUEUE_URL:
        return
    sqs.send_message(
        QueueUrl=NOTIFICATIONS_QUEUE_URL,
        MessageBody=json.dumps({
            'action': action,
            'appointmentId': appointment_id,
            'patientId': patient_username,
        }),
    )
