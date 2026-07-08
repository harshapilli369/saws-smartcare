import json
import os
import boto3

from auth_sessions import create_session

cognito = boto3.client('cognito-idp')
dynamodb = boto3.resource('dynamodb')
security_table = dynamodb.Table(os.environ.get('USER_SECURITY_TABLE_NAME', 'UserSecurity'))
sessions_table = dynamodb.Table(os.environ.get('AUTH_SESSIONS_TABLE_NAME', 'AuthSessions'))
CLIENT_ID = os.environ.get('COGNITO_CLIENT_ID', '')


def lambda_handler(event, context):
    body = json.loads(event.get('body', '{}'))
    username = body.get('username', '').strip().lower()
    password = body.get('password', '')

    if not username or not password:
        return _response(400, {'message': 'username and password are required'})

    try:
        auth_result = cognito.initiate_auth(
            ClientId=CLIENT_ID,
            AuthFlow='USER_PASSWORD_AUTH',
            AuthParameters={'USERNAME': username, 'PASSWORD': password},
        )['AuthenticationResult']
    except (cognito.exceptions.NotAuthorizedException, cognito.exceptions.UserNotFoundException):
        return _response(401, {'message': 'Invalid credentials'})

    security = security_table.get_item(Key={'username': username}).get('Item')
    if not security:
        return _response(404, {'message': 'User profile not found'})

    session_id = create_session(sessions_table, username, {
        'idToken': auth_result['IdToken'],
        'accessToken': auth_result['AccessToken'],
        'refreshToken': auth_result['RefreshToken'],
    })

    return _response(200, {
        'message': 'Stage 1 passed',
        'sessionId': session_id,
        'securityQuestion': security.get('securityQuestion'),
    })


def _response(status_code, body):
    return {
        'statusCode': status_code,
        'headers': {'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*'},
        'body': json.dumps(body),
    }