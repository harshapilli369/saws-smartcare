from appointments_common import appointments_table, is_coordinator, response


def lambda_handler(event, context):
    if not is_coordinator(event):
        return response(403, 'Coordinator role required')

    status = (event.get('queryStringParameters') or {}).get('status')
    if not status:
        return response(400, 'status query parameter is required')

    result = appointments_table.query(
        IndexName='status-date-index',
        KeyConditionExpression='#s = :s',
        ExpressionAttributeNames={'#s': 'status'},
        ExpressionAttributeValues={':s': status.upper()},
    )
    return response(200, 'Appointments retrieved', result.get('Items', []))
