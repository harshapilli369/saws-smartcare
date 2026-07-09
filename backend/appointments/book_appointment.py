import json
import uuid

from appointments_common import (
    appointments_table,
    enqueue_notification,
    get_username,
    now_iso,
    response,
    write_log,
)

REQUIRED_FIELDS = ['serviceId', 'date', 'time']


def lambda_handler(event, context):
    username = get_username(event)
    if not username:
        return response(401, 'Missing or invalid authorization')

    body = json.loads(event.get('body') or '{}')
    missing = [field for field in REQUIRED_FIELDS if not body.get(field)]
    if missing:
        return response(400, f'Missing required fields: {", ".join(missing)}')

    appointment_id = uuid.uuid4().hex[:8].upper()
    timestamp = now_iso()

    appointments_table.put_item(Item={
        'appointmentId': appointment_id,
        'patientUsername': username,
        'serviceId': body['serviceId'],
        'date': body['date'],
        'time': body['time'],
        'status': 'PENDING',
        'createdAt': timestamp,
        'updatedAt': timestamp,
    })

    write_log(appointment_id, 'BOOK', username, f"Booked for {body['date']} {body['time']}")
    enqueue_notification('BOOK', appointment_id, username)

    return response(201, 'Appointment booked', {'appointmentId': appointment_id, 'status': 'PENDING'})
