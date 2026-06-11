# Architecture Decisions - SAWS (SmartCare Appointment & Wellness System)

This document records the architectural decisions made during Sprint 1, the alternatives we considered and rejected, the assumptions we are working under, and the open questions and risks we have identified. It complements the Sprint 1
report: the report states *what* the architecture is, while this document captures *why* we chose it and *what is still open*.

## 1. Design Constraints and Requirements

Before selecting technologies and defining the system architecture, the team reviewed the project requirements to determine which components were mandatory and which allowed flexibility in implementation.

### Mandatory Components

The following technologies were explicitly required by the project specification:

- AWS Cognito for user authentication and multi-factor authentication.
- AWS SNS and SQS for notification delivery and asynchronous notification processing.
- Google Cloud Pub/Sub for message passing between services.

Because both AWS and Google Cloud services are mandated, the system inherently operates in a multi-cloud environment.

### Flexible Components

Several architectural components were left to the team's discretion:

- Chatbot platform (AWS Lex or Google Dialogflow)
- Sentiment analysis service (AWS Comprehend or Google Natural Language API)
- Analytics and reporting tools (Amazon QuickSight or Google Looker Studio)
- Deployment platform (AWS Fargate or Google Cloud Run)
- Database technologies (DynamoDB or Firestore)

The decisions discussed in the following sections focus on these configurable elements.

# 2. Multi-Cloud Distribution Strategy

One of the most significant architectural decisions involved determining how system modules should be distributed across AWS and Google Cloud Platform.

After evaluating multiple alternatives, the team adopted a balanced deployment strategy in which the six major system modules are distributed evenly across both cloud providers.

## Final Distribution
### AWS
Authentication and Multi-Factor Authentication
Notification Services
Appointment Management and Scheduling Data

### Google Cloud Platform
Chatbot Services
Message Passing Services
Analytics and Reporting Services
Frontend Deployment

### Rationale
Rather than distributing individual services across clouds, the team chose to keep complete modules together within a single cloud environment.

This approach provides several advantages:

- Reduced cross-cloud communication.
- Lower network latency.
- Simplified identity and access management.
- Easier maintenance and troubleshooting.
- Better data locality between related services.

By keeping module components together, each module can use a common runtime environment and data store, reducing unnecessary complexity.

### Alternative Considered

The team also considered an AWS-heavy architecture where most services would reside on AWS and Google Cloud would only host the mandatory Pub/Sub service.

Although this option would simplify deployment and reduce integration complexity, it could be interpreted as only minimally satisfying the multi-cloud requirement. Since demonstrating meaningful **multi-cloud integration** is an important project objective, the balanced distribution was selected.

### Decision Outcome

The balanced architecture provides clear evidence of multi-cloud deployment while maintaining manageable integration complexity. The team believes this approach offers the best balance between technical simplicity and project requirements.
