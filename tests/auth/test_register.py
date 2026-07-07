import json
from unittest.mock import patch

import sys
sys.path.insert(0, '../../backend/auth')
from register import lambda_handler


class FakeUsernameExists(Exception):
    pass


def _install_fake_exceptions(mock_cognito):
    mock_cognito.exceptions.UsernameExistsException = FakeUsernameExists


def make_event(body):
    return {'body': json.dumps(body)}


def valid_payload(**overrides):
    payload = {
        'email': 'Patient@Example.com',
        'password': 'Secret123!',
        'role': 'patient',
        'securityQuestion': "What is your pet's name?",
        'securityAnswer': 'Fluffy',
        'healthcareCode': 'hello',
    }
    payload.update(overrides)
    return payload


@patch('register.table')
@patch('register.cognito')
def test_successful_registration_creates_profile(mock_cognito, mock_table):
    _install_fake_exceptions(mock_cognito)
    mock_cognito.admin_create_user.return_value = {'User': {'Attributes': [{'Name': 'sub', 'Value': 'u1'}]}}

    result = lambda_handler(make_event(valid_payload()), None)
    body = json.loads(result['body'])

    assert result['statusCode'] == 201
    assert body['userId'] == 'u1'
    assert body['role'] == 'PATIENT'
    mock_cognito.admin_add_user_to_group.assert_called_once()
    _, kwargs = mock_cognito.admin_add_user_to_group.call_args
    assert kwargs['GroupName'] == 'Patients'

    put_item_kwargs = mock_table.put_item.call_args.kwargs
    assert put_item_kwargs['Item']['securityAnswer'] == 'fluffy'
    assert put_item_kwargs['Item']['cipherKey'] == 'HELLO'


@patch('register.table')
@patch('register.cognito')
def test_missing_fields_returns_400(mock_cognito, mock_table):
    result = lambda_handler(make_event({'email': 'a@b.com'}), None)
    assert result['statusCode'] == 400


@patch('register.table')
@patch('register.cognito')
def test_invalid_role_returns_400(mock_cognito, mock_table):
    result = lambda_handler(make_event(valid_payload(role='ADMIN')), None)
    assert result['statusCode'] == 400


@patch('register.table')
@patch('register.cognito')
def test_duplicate_email_returns_409(mock_cognito, mock_table):
    _install_fake_exceptions(mock_cognito)
    mock_cognito.admin_create_user.side_effect = FakeUsernameExists()

    result = lambda_handler(make_event(valid_payload()), None)
    assert result['statusCode'] == 409