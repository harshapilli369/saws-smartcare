import React from 'react';
import { Link } from 'react-router-dom';

// Public-facing page: visible to all user types without login
export default function GuestPage() {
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

        <div className="grid">
          <div className="tile">
            <h3>Available Services</h3>
            <p>Browse doctors, wellness sessions, and consultation timings.</p>
          </div>
          <div className="tile">
            <h3>Feedback & Sentiment</h3>
            <p>See overall patient feedback and sentiment for our services.</p>
          </div>
          <div className="tile">
            <h3>Virtual Assistant</h3>
            <p>Ask our chatbot for navigation help or answers to common questions.</p>
          </div>
        </div>
      </div>
    </div>
  );
}