import json
import os
import boto3

from mfa_session import start_session

cognito = boto3.client('cognito-idp')
dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table(os.environ.get('USERS_TABLE_NAME', 'saws-users'))
CLIENT_ID = os.environ.get('COGNITO_CLIENT_ID', '')


def lambda_handler(event, context):
    body = json.loads(event.get('body', '{}'))
    user_id = body.get('userId', '').strip()
    password = body.get('password', '')

    if not user_id or not password:
        return _response(400, {'message': 'userId and password are required'})

    try:
        auth_result = cognito.initiate_auth(
            ClientId=CLIENT_ID,
            AuthFlow='USER_PASSWORD_AUTH',
            AuthParameters={'USERNAME': user_id, 'PASSWORD': password},
        )['AuthenticationResult']
    except (cognito.exceptions.NotAuthorizedException, cognito.exceptions.UserNotFoundException):
        return _response(401, {'message': 'Invalid credentials'})

    attributes = cognito.get_user(AccessToken=auth_result['AccessToken'])['UserAttributes']
    sub = next(a['Value'] for a in attributes if a['Name'] == 'sub')

    profile = table.get_item(Key={'userId': sub}).get('Item')
    if not profile:
        return _response(404, {'message': 'User profile not found'})

    # Withhold the real Cognito tokens until stage 3 passes; stash them on the profile for now.
    table.update_item(
        Key={'userId': sub},
        UpdateExpression='SET pendingTokens = :p',
        ExpressionAttributeValues={':p': {
            'idToken': auth_result['IdToken'],
            'accessToken': auth_result['AccessToken'],
            'refreshToken': auth_result['RefreshToken'],
        }},
    )
    mfa_token, expires_at = start_session(table, sub)

    return _response(200, {
        'message': 'Stage 1 passed',
        'userId': sub,
        'mfaToken': mfa_token,
        'expiresAt': expires_at,
        'securityQuestion': profile.get('securityQuestion'),
    })


def _response(status_code, body):
    return {
        'statusCode': status_code,
        'headers': {'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*'},
        'body': json.dumps(body),
    }