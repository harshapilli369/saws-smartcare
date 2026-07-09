import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { feedbackAPI } from '../services/api';
import { getRole } from '../services/session';

// Public page: guests can browse all patient feedback with the sentiment the
// analytics module attaches. Patients submit feedback from their dashboard.
export default function FeedbackPage() {
  const [feedback, setFeedback] = useState(null); // null = loading, [] = empty/error
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    feedbackAPI
      .getAll()
      .then((res) => setFeedback(res.data || []))
      .catch(() => {
        setFailed(true);
        setFeedback([]);
      });
  }, []);

  return (
    <div className="page">
      <div className="container">
        <h1>Patient feedback</h1>
        <p className="card-subtitle">
          What patients say about our services, with sentiment analysed automatically.
          {getRole() === 'Patient' && (
            <>
              {' '}
              Share yours from your <Link to="/dashboard">dashboard</Link>.
            </>
          )}
        </p>

        {feedback === null ? (
          <p className="card-subtitle">Loading…</p>
        ) : failed ? (
          <div className="alert alert-error">Feedback service is unreachable right now — try again later.</div>
        ) : feedback.length === 0 ? (
          <p className="card-subtitle">No feedback submitted yet.</p>
        ) : (
          <div className="grid section">
            {feedback.map((f) => (
              <div className="tile" key={f.feedbackId}>
                <p style={{ marginTop: 0 }}>“{f.feedbackText}”</p>
                <p className="card-subtitle" style={{ marginBottom: '0.5rem' }}>
                  {f.serviceId} · {f.createdAt}
                </p>
                {f.sentimentLabel && (
                  <span className={`status ${String(f.sentimentLabel).toLowerCase()}`}>{f.sentimentLabel}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
