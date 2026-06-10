import json
import boto3
from boto3.dynamodb.conditions import Key

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table('saws-users')


def lambda_handler(event, context):
    body = json.loads(event.get('body', '{}'))
    user_id = body.get('userId')
    answer = body.get('answer', '').strip().lower()

    if not user_id or not answer:
        return _response(400, {'message': 'userId and answer are required'})

    result = table.get_item(Key={'userId': user_id})
    user = result.get('Item')

    if not user:
        return _response(404, {'message': 'User not found'})

    stored_answer = user.get('securityAnswer', '').strip().lower()
    if answer != stored_answer:
        return _response(401, {'message': 'Incorrect security answer'})

    return _response(200, {'message': 'Stage 2 passed', 'userId': user_id})


def _response(status_code, body):
    return {
        'statusCode': status_code,
        'headers': {'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*'},
        'body': json.dumps(body),
    }
