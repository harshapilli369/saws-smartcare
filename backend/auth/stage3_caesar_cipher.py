import json
import os
import boto3

from cipher_utils import CIPHER_SHIFT, caesar_decode
from mfa_session import clear_session, session_is_valid

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table(os.environ.get('USERS_TABLE_NAME', 'saws-users'))
sqs = boto3.client('sqs')
NOTIFICATIONS_QUEUE_URL = os.environ.get('NOTIFICATIONS_QUEUE_URL', '')


def lambda_handler(event, context):
    body = json.loads(event.get('body', '{}'))
    user_id = body.get('userId')
    mfa_token = body.get('mfaToken')
    cipher_input = body.get('cipherCode', '').strip().upper()

    if not user_id or not mfa_token or not cipher_input:
        return _response(400, {'message': 'userId, mfaToken and cipherCode are required'})

    result = table.get_item(Key={'userId': user_id})
    user = result.get('Item')

    if not user:
        return _response(404, {'message': 'User not found'})

    if not session_is_valid(user, mfa_token, expected_stage=2):
        return _response(401, {'message': 'Invalid or expired login session, please sign in again'})

    decoded = caesar_decode(cipher_input, CIPHER_SHIFT)
    if decoded != user.get('cipherKey', ''):
        return _response(401, {'message': 'Invalid cipher code'})

    clear_session(table, user_id)
    tokens = user.get('pendingTokens', {})
    _notify_login(user_id)

    return _response(200, {
        'message': 'Authentication successful',
        'userId': user_id,
        'role': user.get('role'),
        'idToken': tokens.get('idToken'),
        'accessToken': tokens.get('accessToken'),
        'refreshToken': tokens.get('refreshToken'),
    })


def _notify_login(user_id):
    if not NOTIFICATIONS_QUEUE_URL:
        return
    sqs.send_message(
        QueueUrl=NOTIFICATIONS_QUEUE_URL,
        MessageBody=json.dumps({'action': 'LOGIN', 'patientId': user_id}),
    )


def _response(status_code, body):
    return {
        'statusCode': status_code,
        'headers': {'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*'},
        'body': json.dumps(body),
    }