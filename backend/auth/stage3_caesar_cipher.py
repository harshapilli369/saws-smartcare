import json
import boto3

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table('saws-users')

CIPHER_SHIFT = 3  # Caesar cipher shift value


def lambda_handler(event, context):
    body = json.loads(event.get('body', '{}'))
    user_id = body.get('userId')
    cipher_input = body.get('cipherCode', '').strip().upper()

    if not user_id or not cipher_input:
        return _response(400, {'message': 'userId and cipherCode are required'})

    result = table.get_item(Key={'userId': user_id})
    user = result.get('Item')

    if not user:
        return _response(404, {'message': 'User not found'})

    stored_code = user.get('cipherKey', '')
    decoded = _caesar_decode(cipher_input, CIPHER_SHIFT)

    if decoded != stored_code:
        return _response(401, {'message': 'Invalid cipher code'})

    return _response(200, {'message': 'Authentication successful', 'userId': user_id})


def _caesar_decode(text, shift):
    result = []
    for char in text:
        if char.isalpha():
            base = ord('A') if char.isupper() else ord('a')
            result.append(chr((ord(char) - base - shift) % 26 + base))
        else:
            result.append(char)
    return ''.join(result)


def _response(status_code, body):
    return {
        'statusCode': status_code,
        'headers': {'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*'},
        'body': json.dumps(body),
    }
