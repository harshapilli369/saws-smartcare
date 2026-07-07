import json
import time
from unittest.mock import patch

import sys
sys.path.insert(0, '../../backend/auth')
from stage3_caesar_cipher import lambda_handler
from cipher_utils import caesar_decode


def make_event(body):
    return {'body': json.dumps(body)}


def stage2_passed_user(**overrides):
    user = {
        'userId': 'u1',
        'cipherKey': 'HELLO',
        'role': 'PATIENT',
        'mfaStage': 2,
        'mfaToken': 'valid-token',
        'mfaTokenExpiresAt': int(time.time()) + 300,
        'pendingTokens': {'idToken': 'id', 'accessToken': 'acc', 'refreshToken': 'ref'},
    }
    user.update(overrides)
    return user


def test_caesar_decode():
    # shift=3: 'D' -> 'A', 'KHOOR' -> 'HELLO'
    assert caesar_decode('KHOOR', 3) == 'HELLO'


@patch('stage3_caesar_cipher.table')
def test_correct_cipher_passes(mock_table):
    mock_table.get_item.return_value = {'Item': stage2_passed_user()}
    result = lambda_handler(make_event({'userId': 'u1', 'mfaToken': 'valid-token', 'cipherCode': 'KHOOR'}), None)
    body = json.loads(result['body'])
    assert result['statusCode'] == 200
    assert body['idToken'] == 'id'
    assert body['role'] == 'PATIENT'


@patch('stage3_caesar_cipher.table')
def test_wrong_cipher_fails(mock_table):
    mock_table.get_item.return_value = {'Item': stage2_passed_user()}
    result = lambda_handler(make_event({'userId': 'u1', 'mfaToken': 'valid-token', 'cipherCode': 'WRONG'}), None)
    assert result['statusCode'] == 401


@patch('stage3_caesar_cipher.table')
def test_cannot_skip_stage2(mock_table):
    mock_table.get_item.return_value = {'Item': stage2_passed_user(mfaStage=1)}
    result = lambda_handler(make_event({'userId': 'u1', 'mfaToken': 'valid-token', 'cipherCode': 'KHOOR'}), None)
    assert result['statusCode'] == 401