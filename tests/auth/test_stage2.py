import json
import pytest
from unittest.mock import patch, MagicMock

# Import the Lambda handler
import sys
sys.path.insert(0, '../../backend/auth')
from stage2_security_qa import lambda_handler


def make_event(body):
    return {'body': json.dumps(body)}


@patch('stage2_security_qa.table')
def test_correct_answer_passes(mock_table):
    mock_table.get_item.return_value = {'Item': {'userId': 'u1', 'securityAnswer': 'fluffy'}}
    result = lambda_handler(make_event({'userId': 'u1', 'answer': 'Fluffy'}), None)
    assert result['statusCode'] == 200


@patch('stage2_security_qa.table')
def test_wrong_answer_fails(mock_table):
    mock_table.get_item.return_value = {'Item': {'userId': 'u1', 'securityAnswer': 'fluffy'}}
    result = lambda_handler(make_event({'userId': 'u1', 'answer': 'wrong'}), None)
    assert result['statusCode'] == 401


@patch('stage2_security_qa.table')
def test_missing_fields_returns_400(mock_table):
    result = lambda_handler(make_event({'userId': 'u1'}), None)
    assert result['statusCode'] == 400


@patch('stage2_security_qa.table')
def test_unknown_user_returns_404(mock_table):
    mock_table.get_item.return_value = {}
    result = lambda_handler(make_event({'userId': 'unknown', 'answer': 'x'}), None)
    assert result['statusCode'] == 404
