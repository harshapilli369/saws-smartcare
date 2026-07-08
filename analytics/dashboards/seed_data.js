// Seeds Firestore with sample feedback + appointments so the Looker Studio
// dashboard has data to chart before the live pipelines are wired end to end.
//
// Usage:
//   export GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json
//   export GCLOUD_PROJECT=<your-gcp-project-id>
//   node analytics/dashboards/seed_data.js
//
// Feedback docs are written WITHOUT sentiment on purpose — run each `text`
// through the analyze_feedback function (or add sentiment inline) if you want
// scored rows. Appointments mirror the lightweight shape Member 3 produces.

const { Firestore } = require('@google-cloud/firestore');

const db = new Firestore();

const services = ['Physiotherapy', 'Nutrition Counselling', 'Mental Health', 'General Consultation'];

const feedback = [
  { patientUsername: 'anita',  serviceId: 'Physiotherapy',        text: 'The physiotherapist was wonderful and really listened.', rating: 5 },
  { patientUsername: 'ben',    serviceId: 'Nutrition Counselling', text: 'Helpful advice but the wait was a bit long.',            rating: 4 },
  { patientUsername: 'carlos', serviceId: 'Mental Health',        text: 'Terrible experience, felt rushed and unheard.',          rating: 1 },
  { patientUsername: 'divya',  serviceId: 'General Consultation', text: 'Okay overall, nothing special.',                         rating: 3 },
  { patientUsername: 'evan',   serviceId: 'Physiotherapy',        text: 'Fantastic care, I feel so much better already!',         rating: 5 },
  { patientUsername: 'farah',  serviceId: 'Mental Health',        text: 'Rude staff and confusing booking process.',              rating: 2 },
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
    batch.set(db.collection('feedback').doc(), { ...f, createdAt: new Date() });
  }
  // Appointments are keyed by refCode to match the mirror's document id.
  for (const a of appointments) {
    batch.set(db.collection('appointments').doc(a.refCode), a);
  }

  await batch.commit();
  console.log(`Seeded ${feedback.length} feedback docs and ${appointments.length} appointments across ${services.length} services.`);
}

seed().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
