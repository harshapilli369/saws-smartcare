-- SAWS coordinator dashboard + public sentiment view — BigQuery (Standard SQL).
-- Each query becomes a Looker Studio "Custom Query" data source (see looker-setup.md).
-- Dataset saws_analytics is populated from the Firestore collections the cross-cloud
-- mirror replicates from AWS DynamoDB.

-- Metric 1: total registered patients.
-- role = 'Patient' excludes coordinators; role matches the Cognito group name (erd.md).
SELECT COUNT(DISTINCT username) AS total_patients
FROM saws_analytics.login_events
WHERE role = 'Patient';

-- Metric 2: login statistics (logins per day).
SELECT DATE(timestamp) AS day,
       COUNT(*)        AS logins
FROM saws_analytics.login_events
GROUP BY day
ORDER BY day;

-- Metric 3: appointment trends by status.
SELECT status,
       COUNT(*) AS count
FROM saws_analytics.appointments
GROUP BY status
ORDER BY count DESC;

-- Metric 4: popular wellness services by bookings.
SELECT service,
       COUNT(*) AS bookings
FROM saws_analytics.appointments
GROUP BY service
ORDER BY bookings DESC;

-- Public sentiment view (visible to all user types per the project requirement): summary.
SELECT sentimentLabel,
       COUNT(*)                      AS count,
       ROUND(AVG(sentimentScore), 3) AS avg_score
FROM saws_analytics.feedback
GROUP BY sentimentLabel
ORDER BY count DESC;

-- Public sentiment view: feedback detail rows.
SELECT serviceId,
       feedbackText,
       sentimentLabel,
       sentimentScore,
       createdAt
FROM saws_analytics.feedback
ORDER BY createdAt DESC;
