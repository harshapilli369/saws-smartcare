import uuid

from appointments_common import (
    ValidationError,
    appointments_table,
    enqueue_notification,
    get_username,
    now_iso,
    parse_json_body,
    require,
    response,
    validate_date,
    validate_length,
    validate_time,
    write_log,
)

REQUIRED_FIELDS = ['serviceId', 'date', 'time']


def lambda_handler(event, context):
    username = get_username(event)
    if not username:
        return response(401, 'Missing or invalid authorization')

    try:
        body = parse_json_body(event)
        require(body, *REQUIRED_FIELDS)
        service_id = validate_length(body['serviceId'], 'serviceId')
        appt_date = validate_date(body['date'])
        appt_time = validate_time(body['time'])
    except ValidationError as exc:
        return response(400, exc.message)

    appointment_id = uuid.uuid4().hex[:8].upper()
    timestamp = now_iso()

    appointments_table.put_item(Item={
        'appointmentId': appointment_id,
        'patientUsername': username,
        'serviceId': service_id,
        'date': appt_date,
        'time': appt_time,
        'status': 'PENDING',
        'createdAt': timestamp,
        'updatedAt': timestamp,
    })

    write_log(appointment_id, 'BOOK', username, f'Booked for {appt_date} {appt_time}')
    enqueue_notification('BOOK', appointment_id, username)

    return response(201, 'Appointment booked', {'appointmentId': appointment_id, 'status': 'PENDING'})
