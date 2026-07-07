import time
import uuid

MFA_TOKEN_TTL_SECONDS = 300  # a stage must be completed within 5 minutes of the previous one


def start_session(table, user_id):
    """Stage 1 success: issue a fresh single-use token gating stage 2."""
    token = uuid.uuid4().hex
    expires_at = int(time.time()) + MFA_TOKEN_TTL_SECONDS
    table.update_item(
        Key={'userId': user_id},
        UpdateExpression='SET mfaToken = :t, mfaStage = :s, mfaTokenExpiresAt = :e',
        ExpressionAttributeValues={':t': token, ':s': 1, ':e': expires_at},
    )
    return token, expires_at


def session_is_valid(user_item, mfa_token, expected_stage):
    """Read-only check that the caller actually passed the prior stage and hasn't stalled out."""
    if not mfa_token or user_item.get('mfaStage') != expected_stage:
        return False
    if user_item.get('mfaToken') != mfa_token:
        return False
    if int(time.time()) > int(user_item.get('mfaTokenExpiresAt', 0)):
        return False
    return True


def advance_session(table, user_id, next_stage):
    table.update_item(
        Key={'userId': user_id},
        UpdateExpression='SET mfaStage = :s, mfaTokenExpiresAt = :e',
        ExpressionAttributeValues={':s': next_stage, ':e': int(time.time()) + MFA_TOKEN_TTL_SECONDS},
    )


def clear_session(table, user_id):
    """Final stage passed (or aborted): burn the token so it can't be replayed."""
    table.update_item(
        Key={'userId': user_id},
        UpdateExpression='REMOVE mfaToken, mfaTokenExpiresAt SET mfaStage = :s',
        ExpressionAttributeValues={':s': 0},
    )