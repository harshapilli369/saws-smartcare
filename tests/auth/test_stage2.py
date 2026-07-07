import json
import time
from unittest.mock import patch

import sys
sys.path.insert(0, '../../backend/auth')
from stage2_security_qa import lambda_handler


def make_event(body):
    return {'body': json.dumps(body)}


def active_session_user(**overrides):
    user = {
        'userId': 'u1',
        'securityAnswer': 'fluffy',
        'cipherKey': 'HELLO',
        'mfaStage': 1,
        'mfaToken': 'valid-token',
        'mfaTokenExpiresAt': int(time.time()) + 300,
    }
    user.update(overrides)
    return user


@patch('stage2_security_qa.table')
def test_correct_answer_passes(mock_table):
    mock_table.get_item.return_value = {'Item': active_session_user()}
    result = lambda_handler(make_event({'userId': 'u1', 'mfaToken': 'valid-token', 'answer': 'Fluffy'}), None)
    assert result['statusCode'] == 200
    assert json.loads(result['body'])['cipherClue'] == 'KHOOR'


@patch('stage2_security_qa.table')
def test_wrong_answer_fails(mock_table):
    mock_table.get_item.return_value = {'Item': active_session_user()}
    result = lambda_handler(make_event({'userId': 'u1', 'mfaToken': 'valid-token', 'answer': 'wrong'}), None)
    assert result['statusCode'] == 401


@patch('stage2_security_qa.table')
def test_missing_fields_returns_400(mock_table):
    result = lambda_handler(make_event({'userId': 'u1'}), None)
    assert result['statusCode'] == 400


@patch('stage2_security_qa.table')
def test_unknown_user_returns_404(mock_table):
    mock_table.get_item.return_value = {}
    result = lambda_handler(make_event({'userId': 'unknown', 'mfaToken': 'x', 'answer': 'x'}), None)
    assert result['statusCode'] == 404


@patch('stage2_security_qa.table')
def test_wrong_mfa_token_rejected(mock_table):
    mock_table.get_item.return_value = {'Item': active_session_user()}
    result = lambda_handler(make_event({'userId': 'u1', 'mfaToken': 'stale-token', 'answer': 'fluffy'}), None)
    assert result['statusCode'] == 401


@patch('stage2_security_qa.table')
def test_expired_session_rejected(mock_table):
    mock_table.get_item.return_value = {'Item': active_session_user(mfaTokenExpiresAt=int(time.time()) - 10)}
    result = lambda_handler(make_event({'userId': 'u1', 'mfaToken': 'valid-token', 'answer': 'fluffy'}), None)
    assert result['statusCode'] == 401


@patch('stage2_security_qa.table')
def test_cannot_skip_stage1(mock_table):
    mock_table.get_item.return_value = {'Item': active_session_user(mfaStage=0)}
    result = lambda_handler(make_event({'userId': 'u1', 'mfaToken': 'valid-token', 'answer': 'fluffy'}), None)
    assert result['statusCode'] == 401