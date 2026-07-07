import json
from unittest.mock import patch

import sys
sys.path.insert(0, '../../backend/auth')
from stage1_cognito_login import lambda_handler


class FakeNotAuthorized(Exception):
    pass


class FakeUserNotFound(Exception):
    pass


def _install_fake_exceptions(mock_cognito):
    mock_cognito.exceptions.NotAuthorizedException = FakeNotAuthorized
    mock_cognito.exceptions.UserNotFoundException = FakeUserNotFound


def make_event(body):
    return {'body': json.dumps(body)}


@patch('stage1_cognito_login.table')
@patch('stage1_cognito_login.cognito')
def test_successful_login_starts_session(mock_cognito, mock_table):
    _install_fake_exceptions(mock_cognito)
    mock_cognito.initiate_auth.return_value = {
        'AuthenticationResult': {'AccessToken': 'access', 'IdToken': 'id', 'RefreshToken': 'refresh'}
    }
    mock_cognito.get_user.return_value = {'UserAttributes': [{'Name': 'sub', 'Value': 'u1'}]}
    mock_table.get_item.return_value = {'Item': {'userId': 'u1', 'securityQuestion': "What is your pet's name?"}}

    result = lambda_handler(make_event({'userId': 'pat@example.com', 'password': 'Secret123!'}), None)
    body = json.loads(result['body'])

    assert result['statusCode'] == 200
    assert body['userId'] == 'u1'
    assert 'mfaToken' in body
    assert body['securityQuestion'] == "What is your pet's name?"


@patch('stage1_cognito_login.table')
@patch('stage1_cognito_login.cognito')
def test_wrong_password_returns_401(mock_cognito, mock_table):
    _install_fake_exceptions(mock_cognito)
    mock_cognito.initiate_auth.side_effect = FakeNotAuthorized()

    result = lambda_handler(make_event({'userId': 'pat@example.com', 'password': 'wrong'}), None)
    assert result['statusCode'] == 401


@patch('stage1_cognito_login.table')
@patch('stage1_cognito_login.cognito')
def test_missing_fields_returns_400(mock_cognito, mock_table):
    result = lambda_handler(make_event({'userId': 'pat@example.com'}), None)
    assert result['statusCode'] == 400


@patch('stage1_cognito_login.table')
@patch('stage1_cognito_login.cognito')
def test_missing_profile_returns_404(mock_cognito, mock_table):
    _install_fake_exceptions(mock_cognito)
    mock_cognito.initiate_auth.return_value = {
        'AuthenticationResult': {'AccessToken': 'a', 'IdToken': 'i', 'RefreshToken': 'r'}
    }
    mock_cognito.get_user.return_value = {'UserAttributes': [{'Name': 'sub', 'Value': 'ghost'}]}
    mock_table.get_item.return_value = {}

    result = lambda_handler(make_event({'userId': 'pat@example.com', 'password': 'Secret123!'}), None)
    assert result['statusCode'] == 404