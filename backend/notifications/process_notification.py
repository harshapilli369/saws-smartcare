import json
import boto3

sns = boto3.client('sns')
dynamodb = boto3.resource('dynamodb')
appointments_table = dynamodb.Table('saws-appointments')

SNS_TOPIC_ARN = 'arn:aws:sns:us-east-1:<account-id>:saws-notifications'

NOTIFICATION_TEMPLATES = {
    'BOOK': 'Your appointment {ref} has been confirmed for {date} at {time}.',
    'CANCEL': 'Your appointment {ref} has been cancelled.',
    'REMINDER': 'Reminder: You have an appointment {ref} tomorrow at {time}.',
    'REGISTER': 'Welcome to SAWS! Your account has been created successfully.',
    'LOGIN': 'You have successfully logged in to SAWS.',
}


def lambda_handler(event, context):
    """Triggered by SQS. Validates appointment and sends SNS notification."""
    for record in event.get('Records', []):
        message = json.loads(record['body'])
        action = message.get('action')
        appointment_id = message.get('appointmentId')
        patient_id = message.get('patientId')

        if action in ('BOOK', 'CANCEL', 'REMINDER') and appointment_id:
            appt = appointments_table.get_item(Key={'appointmentId': appointment_id}).get('Item', {})
            text = NOTIFICATION_TEMPLATES[action].format(
                ref=appointment_id,
                date=appt.get('date', ''),
                time=appt.get('time', ''),
            )
        else:
            text = NOTIFICATION_TEMPLATES.get(action, 'Notification from SAWS.')

        sns.publish(
            TopicArn=SNS_TOPIC_ARN,
            Message=text,
            Subject=f'SAWS — {action.capitalize()} Notification',
            MessageAttributes={
                'patientId': {'DataType': 'String', 'StringValue': patient_id or 'unknown'},
            },
        )

    return {'statusCode': 200}
