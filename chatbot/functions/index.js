const { Firestore } = require('@google-cloud/firestore');

const db = new Firestore();

// Dialogflow fulfillment webhook handler
exports.fulfillment = async (req, res) => {
  const intent = req.body.queryResult.intent.displayName;
  const params = req.body.queryResult.parameters;
  const sessionId = req.body.session;

  let responseText = '';

  switch (intent) {
    case 'AppointmentLookup':
      responseText = await lookupAppointment(params.referenceCode);
      break;
    case 'WellnessInquiry':
      responseText = await getWellnessInfo(params.serviceType);
      break;
    case 'SubmitConcern':
      responseText = await submitConcern(params.concern, sessionId);
      break;
    case 'FAQ':
      responseText = await getFAQ(params.topic);
      break;
    default:
      responseText = 'I can help you navigate SAWS, look up appointments, or answer wellness questions.';
  }

  res.json({ fulfillmentText: responseText });
};

async function lookupAppointment(referenceCode) {
  const snap = await db.collection('appointments').doc(referenceCode).get();
  if (!snap.exists) return `No appointment found for reference code ${referenceCode}.`;
  const appt = snap.data();
  return `Appointment ${referenceCode}: ${appt.service} on ${appt.date} at ${appt.time}. Status: ${appt.status}.`;
}

async function getWellnessInfo(serviceType) {
  const snap = await db.collection('services').where('type', '==', serviceType).limit(3).get();
  if (snap.empty) return `No services found for "${serviceType}".`;
  const names = snap.docs.map((d) => d.data().name).join(', ');
  return `Available ${serviceType} services: ${names}.`;
}

async function submitConcern(concern, sessionId) {
  await db.collection('concerns').add({ concern, sessionId, createdAt: new Date(), status: 'PENDING' });
  return 'Your concern has been submitted. A wellness coordinator will follow up with you shortly.';
}

async function getFAQ(topic) {
  const snap = await db.collection('faq').where('topic', '==', topic).limit(1).get();
  if (snap.empty) return `I don't have information on "${topic}" yet. Please contact a coordinator.`;
  return snap.docs[0].data().answer;
}
