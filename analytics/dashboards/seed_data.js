// Seeds Firestore with sample feedback + appointments so the Looker Studio
// dashboard has data to chart before the live pipelines are wired end to end.
//
// Shapes mirror what the AWS side replicates into Firestore:
//   - feedback: the saws-feedback row (incl. the flat sentiment* fields the
//     Comprehend Lambda writes — see erd.md §2.4 and backend/feedback).
//   - appointments: the lightweight mirror record Member 3 produces.
//
// Usage:
//   export GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json
//   export GCLOUD_PROJECT=<your-gcp-project-id>
//   node analytics/dashboards/seed_data.js

const { Firestore } = require('@google-cloud/firestore');

const db = new Firestore();

const feedback = [
  { feedbackId: 'FB-001', patientUsername: 'anita',  appointmentId: 'APT-1001', serviceId: 'Physiotherapy',        feedbackText: 'The physiotherapist was wonderful and really listened.', sentimentScore: 0.82,  sentimentMagnitude: 0.9,  sentimentLabel: 'POSITIVE' },
  { feedbackId: 'FB-002', patientUsername: 'ben',    appointmentId: 'APT-1002', serviceId: 'Nutrition Counselling', feedbackText: 'Helpful advice but the wait was a bit long.',            sentimentScore: 0.15,  sentimentMagnitude: 0.6,  sentimentLabel: 'NEUTRAL'  },
  { feedbackId: 'FB-003', patientUsername: 'carlos', appointmentId: 'APT-1003', serviceId: 'Mental Health',        feedbackText: 'Terrible experience, felt rushed and unheard.',          sentimentScore: -0.78, sentimentMagnitude: 0.85, sentimentLabel: 'NEGATIVE' },
  { feedbackId: 'FB-004', patientUsername: 'divya',  appointmentId: 'APT-1005', serviceId: 'Physiotherapy',        feedbackText: 'Okay overall, nothing special.',                         sentimentScore: 0.05,  sentimentMagnitude: 0.2,  sentimentLabel: 'NEUTRAL'  },
  { feedbackId: 'FB-005', patientUsername: 'evan',   appointmentId: 'APT-1005', serviceId: 'Physiotherapy',        feedbackText: 'Fantastic care, I feel so much better already!',         sentimentScore: 0.9,   sentimentMagnitude: 0.95, sentimentLabel: 'POSITIVE' },
  { feedbackId: 'FB-006', patientUsername: 'farah',  appointmentId: 'APT-1007', serviceId: 'Mental Health',        feedbackText: 'Rude staff and confusing booking process.',              sentimentScore: -0.55, sentimentMagnitude: 0.7,  sentimentLabel: 'NEGATIVE' },
];

const appointments = [
  { refCode: 'APT-1001', date: '2026-07-02', service: 'Physiotherapy',        status: 'APPROVED' },
  { refCode: 'APT-1002', date: '2026-07-03', service: 'Nutrition Counselling', status: 'PENDING' },
  { refCode: 'APT-1003', date: '2026-07-03', service: 'Mental Health',        status: 'APPROVED' },
  { refCode: 'APT-1004', date: '2026-07-04', service: 'Physiotherapy',        status: 'CANCELLED' },
  { refCode: 'APT-1005', date: '2026-07-05', service: 'Physiotherapy',        status: 'APPROVED' },
  { refCode: 'APT-1006', date: '2026-07-05', service: 'General Consultation', status: 'REJECTED' },
  { refCode: 'APT-1007', date: '2026-07-06', service: 'Mental Health',        status: 'PENDING' },
];

async function seed() {
  const batch = db.batch();

  for (const f of feedback) {
    batch.set(db.collection('feedback').doc(f.feedbackId), { ...f, createdAt: new Date() });
  }
  // Appointments are keyed by refCode to match the mirror's document id.
  for (const a of appointments) {
    batch.set(db.collection('appointments').doc(a.refCode), a);
  }

  await batch.commit();
  console.log(`Seeded ${feedback.length} feedback docs and ${appointments.length} appointments.`);
}

seed().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
