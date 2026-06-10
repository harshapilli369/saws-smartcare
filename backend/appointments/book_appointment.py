import json
import uuid
import boto3
from datetime import datetime

dynamodb = boto3.resource('dynamodb')
sqs = boto3.client('sqs')

appointments_table = dynamodb.Table('saws-appointments')
SQS_QUEUE_URL = 'https://sqs.us-east-1.amazonaws.com/<account-id>/saws-appointment-queue'


def lambda_handler(event, context):
    body = json.loads(event.get('body', '{}'))
    patient_id = body.get('patientId')
    service_id = body.get('serviceId')
    appointment_date = body.get('date')
    appointment_time = body.get('time')

    if not all([patient_id, service_id, appointment_date, appointment_time]):
        return _response(400, {'message': 'Missing required fields'})

    ref_code = str(uuid.uuid4())[:8].upper()

    appointments_table.put_item(Item={
        'appointmentId': ref_code,
        'patientId': patient_id,
        'serviceId': service_id,
        'date': appointment_date,
        'time': appointment_time,
        'status': 'PENDING',
        'createdAt': datetime.utcnow().isoformat(),
    })

    sqs.send_message(
        QueueUrl=SQS_QUEUE_URL,
        MessageBody=json.dumps({'appointmentId': ref_code, 'patientId': patient_id, 'action': 'BOOK'}),
    )

    return _response(201, {'message': 'Appointment booked', 'referenceCode': ref_code})


def _response(status_code, body):
    return {
        'statusCode': status_code,
        'headers': {'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*'},
        'body': json.dumps(body),
    }
