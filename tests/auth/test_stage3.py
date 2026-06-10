import json
import pytest
from unittest.mock import patch

import sys
sys.path.insert(0, '../../backend/auth')
from stage3_caesar_cipher import lambda_handler, _caesar_decode


def make_event(body):
    return {'body': json.dumps(body)}


def test_caesar_decode():
    # shift=3: 'D' → 'A', 'EFG' → 'BCD'
    assert _caesar_decode('KHOOR', 3) == 'HELLO'


@patch('stage3_caesar_cipher.table')
def test_correct_cipher_passes(mock_table):
    mock_table.get_item.return_value = {'Item': {'userId': 'u1', 'cipherKey': 'HELLO'}}
    # 'HELLO' encoded with shift 3 = 'KHOOR'
    result = lambda_handler(make_event({'userId': 'u1', 'cipherCode': 'KHOOR'}), None)
    assert result['statusCode'] == 200


@patch('stage3_caesar_cipher.table')
def test_wrong_cipher_fails(mock_table):
    mock_table.get_item.return_value = {'Item': {'userId': 'u1', 'cipherKey': 'HELLO'}}
    result = lambda_handler(make_event({'userId': 'u1', 'cipherCode': 'WRONG'}), None)
    assert result['statusCode'] == 401
