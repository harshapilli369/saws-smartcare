const { LanguageServiceClient } = require('@google-cloud/language');
const { Firestore } = require('@google-cloud/firestore');

const language = new LanguageServiceClient();
const db = new Firestore();

// Turn a Natural Language sentiment score into a coarse label for the UI/dashboard.
// score is -1.0 (negative) .. +1.0 (positive); the ±0.25 band is treated as neutral.
function labelFor(score) {
  if (score >= 0.25) return 'POSITIVE';
  if (score <= -0.25) return 'NEGATIVE';
  return 'NEUTRAL';
}

// HTTP Cloud Function (gen2). The frontend POSTs feedback here; we score it with
// the Google Natural Language API and store the feedback + sentiment together in
// Firestore `feedback` so the dashboard and frontend can read it back.
exports.analyzeFeedback = async (req, res) => {
  // CORS for the React frontend (origin is tightened in Sprint 3).
  res.set('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') {
    res.set('Access-Control-Allow-Methods', 'POST');
    res.set('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(204).send('');
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'POST only' });
  }

  const { patientUsername, serviceId, text, rating } = req.body || {};
  if (!text || !text.trim()) {
    return res.status(400).json({ error: 'text is required' });
  }

  try {
    const [result] = await language.analyzeSentiment({
      document: { content: text, type: 'PLAIN_TEXT' },
    });
    const { score, magnitude } = result.documentSentiment;

    const doc = {
      patientUsername: patientUsername || 'anonymous',
      serviceId: serviceId || null,
      text: text.trim(),
      rating: rating ?? null,
      sentiment: { score, magnitude, label: labelFor(score) },
      createdAt: new Date(),
    };
    const ref = await db.collection('feedback').add(doc);

    console.log(`Feedback ${ref.id} scored ${score.toFixed(2)} (${doc.sentiment.label})`);
    return res.status(201).json({ id: ref.id, sentiment: doc.sentiment });
  } catch (err) {
    console.error('analyzeFeedback failed:', err);
    return res.status(500).json({ error: 'sentiment analysis failed' });
  }
};
