# Authentication Module — Test Case Table

Covers the 3-stage MFA login, registration, and role-based access
lambdas in `backend/auth/`. "Automated" cases run via `pytest` today
(`cd backend/auth && pip install -r requirements.txt && pytest ../../tests/auth/ -v`,
19 passing at time of writing). "Manual" cases require the Terraform
stack to actually be applied to the Learner Lab account and are
pending that deployment — evidence for those should be a screenshot
of the request/response (e.g. via Postman or the browser) plus the
matching CloudWatch log line.

| # | Case | Stage/Lambda | Steps | Expected Result | Status | Evidence |
|---|------|---------------|-------|------------------|--------|----------|
| 1 | Successful 3-stage login | stage1 → stage2 → stage3 | POST correct email/password, then correct security answer with the returned mfaToken, then the correct cipher code with the new mfaToken | 200 at each stage; stage3 returns real Cognito idToken/accessToken/refreshToken + role | Manual — pending deployment | Screenshot of stage3 response + CloudWatch logs |
| 2 | Failed login — wrong password | stage1 | POST with a bad password | 401 `Invalid credentials` | Automated (`test_stage1.test_wrong_password_returns_401`) | pytest output |
| 3 | Failed login — wrong security answer | stage2 | Valid mfaToken, wrong answer | 401 `Incorrect security answer` | Automated (`test_stage2.test_wrong_answer_fails`) | pytest output |
| 4 | Failed login — wrong cipher code | stage3 | Valid mfaToken, wrong cipher code | 401 `Invalid cipher code` | Automated (`test_stage3.test_wrong_cipher_fails`) | pytest output |
| 5 | Cannot skip stage 1 → stage 3 | stage2, stage3 | Call stage2/stage3 with an mfaToken from the wrong stage (or none) | 401 `Invalid or expired login session` | Automated (`test_cannot_skip_stage1`, `test_cannot_skip_stage2`) | pytest output |
| 6 | Expired MFA session | stage2 | Use an mfaToken whose `mfaTokenExpiresAt` is in the past | 401 `Invalid or expired login session` | Automated (`test_expired_session_rejected`) | pytest output |
| 7 | Duplicate registration | register | Register with an email that already exists in Cognito | 409 `An account with this email already exists` | Automated (`test_register.test_duplicate_email_returns_409`) | pytest output |
| 8 | Missing required fields | register, stage1, stage2, stage3 | Omit required body fields on each endpoint | 400 with a descriptive message | Automated (one test per lambda) | pytest output |
| 9 | Role-based access — Patient | register → login → GET /auth/me | Register as PATIENT, complete login, call /auth/me with the idToken | 200, `roles` includes `Patients` | Manual — pending deployment | Screenshot of two accounts' /auth/me responses side by side |
| 10 | Role-based access — Coordinator | register → login → GET /auth/me | Same as #9 with role COORDINATOR | 200, `roles` includes `Coordinators` | Manual — pending deployment | Screenshot |
| 11 | Unauthenticated access blocked | GET /auth/me | Call without an Authorization header | 401 from the API Gateway JWT authorizer (request never reaches the Lambda) | Manual — pending deployment | Screenshot + API Gateway access log |
| 12 | Database integrity — session cleanup | stage3 | After a successful login, read the user's DynamoDB item | `mfaToken`/`mfaTokenExpiresAt` removed, `mfaStage` reset to 0, `pendingTokens` no longer needed | Manual — pending deployment | DynamoDB console screenshot before/after |
| 13 | Notification on register/login | register, stage3 | Complete registration, then a full login | A message with `action: REGISTER` / `action: LOGIN` appears on the `saws-appointment-queue` SQS queue and is picked up by `process_notification` | Manual — pending deployment | CloudWatch logs for `process_notification` Lambda |

## Running the automated suite

```bash
cd backend/auth
pip install -r requirements.txt
pytest ../../tests/auth/ -v
```