import json
import os
import boto3

from auth_sessions import get_active_session, mark_stage2_done
from hashing_utils import hash_text

dynamodb = boto3.resource('dynamodb')
security_table = dynamodb.Table(os.environ.get('USER_SECURITY_TABLE_NAME', 'UserSecurity'))
sessions_table = dynamodb.Table(os.environ.get('AUTH_SESSIONS_TABLE_NAME', 'AuthSessions'))


def lambda_handler(event, context):
    body = json.loads(event.get('body', '{}'))
    session_id = body.get('sessionId')
    answer = body.get('answer', '')

    if not session_id or not answer:
        return _response(400, {'message': 'sessionId and answer are required'})

    session = get_active_session(sessions_table, session_id)
    if not session or not session.get('stage1Done') or session.get('stage2Done'):
        return _response(401, {'message': 'Invalid or expired login session, please sign in again'})

    security = security_table.get_item(Key={'username': session['username']}).get('Item')
    if not security:
        return _response(404, {'message': 'User profile not found'})

    if hash_text(answer.strip().lower()) != security.get('securityAnswerHash'):
        return _response(401, {'message': 'Incorrect security answer'})

    mark_stage2_done(sessions_table, session_id)

    return _response(200, {
        'message': 'Stage 2 passed',
        'cipherClue': security.get('caesarClue'),
        # DynamoDB returns numeric attributes as Decimal, which json.dumps rejects.
        'caesarShift': int(security.get('caesarShift', 0)),
    })


def _response(status_code, body):
    return {
        'statusCode': status_code,
        'headers': {'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*'},
        'body': json.dumps(body),
    }