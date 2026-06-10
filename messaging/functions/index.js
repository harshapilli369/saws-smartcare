const { Firestore } = require('@google-cloud/firestore');

const db = new Firestore();

// Pub/Sub subscriber: forwards patient concern to a random coordinator
exports.handleMessage = async (req, res) => {
  const message = req.body.message;
  if (!message) return res.status(400).send('No message');

  const data = JSON.parse(Buffer.from(message.data, 'base64').toString());
  const { patientId, concern, sessionId } = data;

  const coordinator = await assignCoordinator();

  await db.collection('communicationLogs').add({
    patientId,
    coordinatorId: coordinator.id,
    concern,
    sessionId,
    status: 'OPEN',
    createdAt: new Date(),
  });

  console.log(`Concern from patient ${patientId} assigned to coordinator ${coordinator.id}`);
  res.status(200).send('OK');
};

async function assignCoordinator() {
  const snap = await db.collection('coordinators').where('available', '==', true).get();
  if (snap.empty) throw new Error('No coordinators available');
  const coordinators = snap.docs;
  return coordinators[Math.floor(Math.random() * coordinators.length)].data();
}
