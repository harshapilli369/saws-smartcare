from services_common import (
    AuthorizationError,
    ValidationError,
    new_service_id,
    parse_json_body,
    require,
    require_coordinator,
    response,
    services_table,
    validate_length,
    validate_positive_number,
)

REQUIRED_FIELDS = ('name', 'type', 'description', 'durationMinutes', 'price')


def lambda_handler(event, context):
    """POST /services -- Coordinator only."""
    try:
        require_coordinator(event)
    except AuthorizationError as exc:
        return response(exc.status, exc.message)

    try:
        body = parse_json_body(event)
        require(body, *REQUIRED_FIELDS)
        name = validate_length(body['name'], 'name')
        service_type = validate_length(body['type'], 'type')
        description = validate_length(body['description'], 'description', max_len=2000)
        duration = validate_positive_number(body['durationMinutes'], 'durationMinutes')
        price = validate_positive_number(body['price'], 'price')
    except ValidationError as exc:
        return response(400, exc.message)

    service_id = new_service_id()
    services_table.put_item(Item={
        'serviceId': service_id,
        'name': name,
        'type': service_type,
        'description': description,
        'durationMinutes': int(duration),
        'price': price,
        'active': True,
    })

    return response(201, 'Service created', {'serviceId': service_id})
