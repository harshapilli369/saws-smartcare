import React from 'react';

// Public-facing page: visible to all user types without login
export default function GuestPage() {
  return (
    <div>
      <h1>Welcome to SAWS</h1>
      <section>
        <h2>Available Services</h2>
        {/* TODO: fetch from servicesAPI.getAll() */}
      </section>
      <section>
        <h2>Feedback & Sentiment</h2>
        {/* TODO: fetch sentiment results from Firestore */}
      </section>
      <section>
        <h2>Virtual Assistant</h2>
        {/* TODO: embed Dialogflow chatbot widget */}
      </section>
    </div>
  );
}
