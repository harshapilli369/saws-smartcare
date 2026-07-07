import json
import os
import boto3

from cipher_utils import CIPHER_SHIFT, caesar_encode
from mfa_session import advance_session, session_is_valid

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table(os.environ.get('USERS_TABLE_NAME', 'saws-users'))


def lambda_handler(event, context):
    body = json.loads(event.get('body', '{}'))
    user_id = body.get('userId')
    mfa_token = body.get('mfaToken')
    answer = body.get('answer', '').strip().lower()

    if not user_id or not mfa_token or not answer:
        return _response(400, {'message': 'userId, mfaToken and answer are required'})

    result = table.get_item(Key={'userId': user_id})
    user = result.get('Item')

    if not user:
        return _response(404, {'message': 'User not found'})

    if not session_is_valid(user, mfa_token, expected_stage=1):
        return _response(401, {'message': 'Invalid or expired login session, please sign in again'})

    stored_answer = user.get('securityAnswer', '').strip().lower()
    if answer != stored_answer:
        return _response(401, {'message': 'Incorrect security answer'})

    advance_session(table, user_id, next_stage=2)
    cipher_clue = caesar_encode(user.get('cipherKey', ''), CIPHER_SHIFT)

    return _response(200, {'message': 'Stage 2 passed', 'userId': user_id, 'cipherClue': cipher_clue})


def _response(status_code, body):
    return {
        'statusCode': status_code,
        'headers': {'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*'},
        'body': json.dumps(body),
    }