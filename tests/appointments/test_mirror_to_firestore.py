from unittest.mock import MagicMock, patch

import sys
sys.path.insert(0, '../../backend/appointments')
import mirror_to_firestore
from mirror_to_firestore import lambda_handler


def dynamo_stream_record(appointment_id='A1', date='2026-08-01', service_id='svc-001', status='PENDING', event_name='INSERT'):
    return {
        'eventName': event_name,
        'dynamodb': {
            'NewImage': {
                'appointmentId': {'S': appointment_id},
                'date': {'S': date},
                'serviceId': {'S': service_id},
                'status': {'S': status},
            }
        },
    }


def test_skips_when_gcp_key_not_configured(monkeypatch):
    monkeypatch.delenv('GCP_WORKLOAD_IDENTITY_CONFIG', raising=False)
    mirror_to_firestore._db = None

    result = lambda_handler({'Records': [dynamo_stream_record()]}, None)
    assert result['statusCode'] == 200


@patch('mirror_to_firestore._get_firestore_client')
def test_writes_lightweight_doc_to_firestore(mock_get_client, monkeypatch):
    monkeypatch.setenv('GCP_WORKLOAD_IDENTITY_CONFIG', '{"type": "external_account"}')
    monkeypatch.setenv('GCP_PROJECT_ID', 'test-project')
    mirror_to_firestore._db = None

    mock_client = MagicMock()
    mock_get_client.return_value = mock_client

    lambda_handler({'Records': [dynamo_stream_record()]}, None)

    mock_client.collection.assert_called_once_with('appointments')
    mock_doc = mock_client.collection.return_value.document
    mock_doc.assert_called_once_with('A1')
    mock_doc.return_value.set.assert_called_once_with(
        {'refCode': 'A1', 'date': '2026-08-01', 'service': 'svc-001', 'status': 'PENDING'},
        merge=True,
    )


@patch('mirror_to_firestore._get_firestore_client')
def test_remove_events_are_skipped(mock_get_client, monkeypatch):
    monkeypatch.setenv('GCP_SERVICE_ACCOUNT_KEY', '{"project_id": "test"}')
    mirror_to_firestore._db = None

    mock_client = MagicMock()
    mock_get_client.return_value = mock_client

    lambda_handler({'Records': [dynamo_stream_record(event_name='REMOVE')]}, None)

    mock_client.collection.assert_not_called()
