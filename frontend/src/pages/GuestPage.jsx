import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { feedbackAPI, servicesAPI } from '../services/api';
import ChatbotWidget from '../components/ChatbotWidget';

// Public-facing page: visible to all user types without login
export default function GuestPage() {
  const [services, setServices] = useState(null);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    servicesAPI
      .getAll()
      .then((res) => setServices(res.data || []))
      .catch(() => setServices([]));
    feedbackAPI
      .getAll()
      .then((res) => setFeedback((res.data || []).slice(0, 6)))
      .catch(() => setFeedback([]));
  }, []);

  return (
    <div className="page">
      <div className="container">
        <section className="hero">
          <h1>Welcome to SAWS</h1>
          <p>Book healthcare consultations and wellness sessions, track appointments, and chat with our virtual assistant — all in one place.</p>
          <div className="hero-actions">
            <Link to="/register">
              <button className="btn">Get started</button>
            </Link>
            <Link to="/login">
              <button className="btn btn-secondary">I already have an account</button>
            </Link>
          </div>
        </section>

        <section className="section">
          <h2>Available services</h2>
          {services === null ? (
            <p className="card-subtitle">Loading services…</p>
          ) : services.length === 0 ? (
            <p className="card-subtitle">Service list is unavailable right now — check back soon.</p>
          ) : (
            <div className="grid">
              {services.map((s) => (
                <div className="tile" key={s.serviceId}>
                  <h3>{s.name}</h3>
                  <p>{s.description}</p>
                  <p className="card-subtitle">
                    {s.durationMinutes} min · ${s.price}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="section">
          <h2>What patients say</h2>
          {feedback === null ? (
            <p className="card-subtitle">Loading feedback…</p>
          ) : feedback.length === 0 ? (
            <p className="card-subtitle">
              No feedback to show yet — see the <Link to="/feedback">feedback page</Link> later.
            </p>
          ) : (
            <div className="grid">
              {feedback.map((f) => (
                <div className="tile" key={f.feedbackId}>
                  <p style={{ marginTop: 0 }}>“{f.feedbackText}”</p>
                  {f.sentimentLabel && (
                    <span className={`status ${String(f.sentimentLabel).toLowerCase()}`}>{f.sentimentLabel}</span>
                  )}
                </div>
              ))}
            </div>
          )}
          <p className="field-hint">
            <Link to="/feedback">Browse all feedback →</Link>
          </p>
        </section>

        <section className="section">
          <h2>Virtual assistant</h2>
          <p className="card-subtitle">
            Ask our chatbot for navigation help, FAQs, wellness services, or to look up an appointment by its
            reference code — it's the widget in the corner of the page.
          </p>
        </section>
      </div>
      <ChatbotWidget />
    </div>
  );
}
