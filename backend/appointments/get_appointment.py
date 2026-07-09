from appointments_common import (
    get_appointment_or_none,
    get_path_param,
    get_username,
    is_coordinator,
    response,
)


def lambda_handler(event, context):
    username = get_username(event)
    if not username:
        return response(401, 'Missing or invalid authorization')

    appointment_id = get_path_param(event, 'appointmentId')
    appointment = get_appointment_or_none(appointment_id)

    if not appointment:
        return response(404, 'Appointment not found')
    if appointment['patientUsername'] != username and not is_coordinator(event):
        return response(404, 'Appointment not found')

    return response(200, 'Appointment retrieved', appointment)
