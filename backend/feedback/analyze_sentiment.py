import os
from decimal import Decimal

import boto3

# Feedback sentiment (Module 5, analytics). Per architectural_decisions.md §9,
# feedback lives in saws-feedback (DynamoDB); this Lambda runs sentiment on AWS
# with Amazon Comprehend and writes the result back into the same row, so no
# cross-cloud call is needed. Triggered by the feedback table's DynamoDB Stream.

comprehend = boto3.client("comprehend")
table = boto3.resource("dynamodb").Table(os.environ["FEEDBACK_TABLE_NAME"])


def _label_for(score):
    # Collapse to the ERD's 3-value convention (POSITIVE | NEUTRAL | NEGATIVE)
    # from the signed score, matching sentimentLabel in erd.md.
    if score >= 0.25:
        return "POSITIVE"
    if score <= -0.25:
        return "NEGATIVE"
    return "NEUTRAL"


def _score(text):
    resp = comprehend.detect_sentiment(Text=text[:5000], LanguageCode="en")
    s = resp["SentimentScore"]
    # Comprehend has no "magnitude"; derive a signed score in -1..1 and an
    # intensity so the stored fields match the ERD (score / magnitude / label).
    score = round(s["Positive"] - s["Negative"], 4)
    magnitude = round(s["Positive"] + s["Negative"], 4)
    return score, magnitude, _label_for(score)


def lambda_handler(event, context):
    # DynamoDB Stream trigger on saws-feedback. Scores new feedback rows and
    # writes the sentiment back to the same item. Rows that already carry a
    # sentimentLabel are skipped so our own UpdateItem (a MODIFY event) does not
    # re-trigger analysis.
    processed = 0
    for record in event.get("Records", []):
        if record["eventName"] not in ("INSERT", "MODIFY"):
            continue

        image = record["dynamodb"].get("NewImage", {})
        if "sentimentLabel" in image:
            continue

        feedback_id = image.get("feedbackId", {}).get("S")
        text = image.get("feedbackText", {}).get("S")
        if not feedback_id or not text:
            continue

        score, magnitude, label = _score(text)
        table.update_item(
            Key={"feedbackId": feedback_id},
            UpdateExpression="SET sentimentScore = :s, sentimentMagnitude = :m, sentimentLabel = :l",
            ExpressionAttributeValues={
                ":s": Decimal(str(score)),
                ":m": Decimal(str(magnitude)),
                ":l": label,
            },
        )
        processed += 1
        print(f"Scored feedback {feedback_id}: {label} ({score})")

    return {"processed": processed}
