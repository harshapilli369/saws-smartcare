import json
import os
from datetime import datetime, timezone

import boto3

cognito = boto3.client('cognito-idp')
dynamodb = boto3.resource('dynamodb')
sqs = boto3.client('sqs')

table = dynamodb.Table(os.environ.get('USERS_TABLE_NAME', 'saws-users'))
USER_POOL_ID = os.environ.get('COGNITO_USER_POOL_ID', '')
NOTIFICATIONS_QUEUE_URL = os.environ.get('NOTIFICATIONS_QUEUE_URL', '')

REQUIRED_FIELDS = ['email', 'password', 'role', 'securityQuestion', 'securityAnswer', 'healthcareCode']
ROLE_GROUPS = {'PATIENT': 'Patients', 'COORDINATOR': 'Coordinators'}


def lambda_handler(event, context):
    body = json.loads(event.get('body', '{}'))
    missing = [field for field in REQUIRED_FIELDS if not body.get(field)]
    if missing:
        return _response(400, {'message': f'Missing required fields: {", ".join(missing)}'})

    email = body['email'].strip().lower()
    role = body['role'].strip().upper()

    if role not in ROLE_GROUPS:
        return _response(400, {'message': 'role must be PATIENT or COORDINATOR'})

    try:
        created = cognito.admin_create_user(
            UserPoolId=USER_POOL_ID,
            Username=email,
            UserAttributes=[
                {'Name': 'email', 'Value': email},
                {'Name': 'email_verified', 'Value': 'true'},
            ],
            MessageAction='SUPPRESS',
        )
    except cognito.exceptions.UsernameExistsException:
        return _response(409, {'message': 'An account with this email already exists'})

    cognito.admin_set_user_password(UserPoolId=USER_POOL_ID, Username=email, Password=body['password'], Permanent=True)
    cognito.admin_add_user_to_group(UserPoolId=USER_POOL_ID, Username=email, GroupName=ROLE_GROUPS[role])

    sub = next(a['Value'] for a in created['User']['Attributes'] if a['Name'] == 'sub')

    table.put_item(Item={
        'userId': sub,
        'email': email,
        'role': role,
        'securityQuestion': body['securityQuestion'].strip(),
        'securityAnswer': body['securityAnswer'].strip().lower(),
        'cipherKey': body['healthcareCode'].strip().upper(),
        'createdAt': datetime.now(timezone.utc).isoformat(),
    })

    _notify_registration(sub)

    return _response(201, {'message': 'Registration successful', 'userId': sub, 'role': role})


def _notify_registration(user_id):
    if not NOTIFICATIONS_QUEUE_URL:
        return
    sqs.send_message(
        QueueUrl=NOTIFICATIONS_QUEUE_URL,
        MessageBody=json.dumps({'action': 'REGISTER', 'patientId': user_id}),
    )


def _response(status_code, body):
    return {
        'statusCode': status_code,
        'headers': {'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*'},
        'body': json.dumps(body),
    }