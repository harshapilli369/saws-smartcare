import json
import os

from boto3.dynamodb.types import TypeDeserializer

# google-cloud-firestore only ships in this Lambda's dedicated layer (see
# appointments.tf), so the import is deferred into _get_firestore_client
# rather than done at module load time -- that keeps this file importable
# (e.g. for local pytest runs) on machines/CI images that don't have the
# package installed, since nothing else in this module needs it.

_deserializer = TypeDeserializer()
_db = None

FIRESTORE_COLLECTION = 'appointments'

# No static service-account key: the GCP project this Lambda talks to has an
# org policy (constraints/iam.disableServiceAccountKeyCreation) that blocks
# key creation entirely, even for the project owner. Auth instead via
# Workload Identity Federation -- this Lambda's own AWS execution-role
# credentials (already in the environment courtesy of the Lambda runtime)
# are exchanged for a short-lived GCP token that impersonates the
# saws-appointments-mirror service account. GCP_WORKLOAD_IDENTITY_CONFIG is
# not secret (it's just endpoint/audience metadata, the same file
# `gcloud iam workload-identity-pools create-cred-config` produces) -- the
# actual secret material stays AWS-side as Lambda's own temporary creds.


def _get_firestore_client():
    import google.auth
    from google.cloud import firestore

    config_json = os.environ['GCP_WORKLOAD_IDENTITY_CONFIG']
    credentials, _ = google.auth.load_credentials_from_dict(json.loads(config_json))
    return firestore.Client(credentials=credentials, project=os.environ['GCP_PROJECT_ID'])


def _deserialize_image(image):
    return {key: _deserializer.deserialize(value) for key, value in image.items()}


def lambda_handler(event, context):
    global _db

    if not os.environ.get('GCP_WORKLOAD_IDENTITY_CONFIG'):
        # Mirror not configured yet (e.g. GCP project/WIF not provisioned) --
        # skip rather than raise, since an unhandled exception here blocks
        # the DynamoDB Stream shard from making progress on later records.
        print('GCP_WORKLOAD_IDENTITY_CONFIG not set, skipping Firestore mirror')
        return {'statusCode': 200}

    if _db is None:
        _db = _get_firestore_client()

    for record in event.get('Records', []):
        if record.get('eventName') == 'REMOVE':
            continue

        image = record.get('dynamodb', {}).get('NewImage')
        if not image:
            continue

        item = _deserialize_image(image)
        appointment_id = item.get('appointmentId')
        if not appointment_id:
            continue

        _db.collection(FIRESTORE_COLLECTION).document(appointment_id).set({
            'refCode': appointment_id,
            'date': item.get('date'),
            'service': item.get('serviceId'),
            'status': item.get('status'),
        }, merge=True)

    return {'statusCode': 200}
