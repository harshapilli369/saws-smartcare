from appointments_common import appointment_logs_table, get_path_param, is_coordinator, response


def lambda_handler(event, context):
    if not is_coordinator(event):
        return response(403, 'Coordinator role required')

    appointment_id = get_path_param(event, 'appointmentId')
    result = appointment_logs_table.query(
        IndexName='appointmentId-index',
        KeyConditionExpression='appointmentId = :a',
        ExpressionAttributeValues={':a': appointment_id},
    )
    return response(200, 'Logs retrieved', result.get('Items', []))
