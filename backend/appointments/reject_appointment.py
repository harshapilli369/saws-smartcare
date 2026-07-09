import json

from appointments_common import (
    appointments_table,
    enqueue_notification,
    get_appointment_or_none,
    get_path_param,
    get_username,
    is_coordinator,
    now_iso,
    response,
    write_log,
)


def lambda_handler(event, context):
    if not is_coordinator(event):
        return response(403, 'Coordinator role required')

    body = json.loads(event.get('body') or '{}')
    rejection_reason = body.get('rejectionReason', '').strip()
    if not rejection_reason:
        return response(400, 'rejectionReason is required')

    coordinator_username = get_username(event)
    appointment_id = get_path_param(event, 'appointmentId')
    appointment = get_appointment_or_none(appointment_id)

    if not appointment:
        return response(404, 'Appointment not found')
    if appointment['status'] != 'PENDING':
        return response(400, f"Cannot reject an appointment in {appointment['status']} status")

    appointments_table.update_item(
        Key={'appointmentId': appointment_id},
        UpdateExpression='SET #s = :s, coordinatorUsername = :c, rejectionReason = :r, updatedAt = :u',
        ExpressionAttributeNames={'#s': 'status'},
        ExpressionAttributeValues={
            ':s': 'REJECTED',
            ':c': coordinator_username,
            ':r': rejection_reason,
            ':u': now_iso(),
        },
    )

    write_log(appointment_id, 'REJECT', coordinator_username, rejection_reason)
    enqueue_notification('REJECT', appointment_id, appointment['patientUsername'])

    return response(200, 'Appointment rejected', {'status': 'REJECTED'})
