from appointments_common import appointments_table, get_username, response


def lambda_handler(event, context):
    username = get_username(event)
    if not username:
        return response(401, 'Missing or invalid authorization')

    result = appointments_table.query(
        IndexName='patientUsername-index',
        KeyConditionExpression='patientUsername = :u',
        ExpressionAttributeValues={':u': username},
    )
    return response(200, 'Appointments retrieved', result.get('Items', []))
