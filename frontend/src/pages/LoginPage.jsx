import React, { useState } from 'react';
import { authAPI } from '../services/api';

// 3-stage MFA login flow: Cognito → Security Q/A → Caesar cipher
export default function LoginPage() {
  const [stage, setStage] = useState(1);
  const [formData, setFormData] = useState({});
  const [error, setError] = useState('');

  const handleStage1 = async (e) => {
    e.preventDefault();
    try {
      await authAPI.loginStage1({ userId: formData.userId, password: formData.password });
      setStage(2);
    } catch {
      setError('Invalid credentials');
    }
  };

  const handleStage2 = async (e) => {
    e.preventDefault();
    try {
      await authAPI.loginStage2({ userId: formData.userId, answer: formData.answer });
      setStage(3);
    } catch {
      setError('Incorrect security answer');
    }
  };

  const handleStage3 = async (e) => {
    e.preventDefault();
    try {
      await authAPI.loginStage3({ userId: formData.userId, cipherCode: formData.cipherCode });
      // redirect to dashboard
    } catch {
      setError('Invalid cipher code');
    }
  };

  return (
    <div>
      <h2>Login — Stage {stage} of 3</h2>
      {error && <p style={{ color: 'red' }}>{error}</p>}

      {stage === 1 && (
        <form onSubmit={handleStage1}>
          <input placeholder="User ID" onChange={(e) => setFormData({ ...formData, userId: e.target.value })} />
          <input type="password" placeholder="Password" onChange={(e) => setFormData({ ...formData, password: e.target.value })} />
          <button type="submit">Next</button>
        </form>
      )}

      {stage === 2 && (
        <form onSubmit={handleStage2}>
          <p>Security Question: {formData.question}</p>
          <input placeholder="Your answer" onChange={(e) => setFormData({ ...formData, answer: e.target.value })} />
          <button type="submit">Next</button>
        </form>
      )}

      {stage === 3 && (
        <form onSubmit={handleStage3}>
          <p>Enter the decoded Caesar cipher code sent to you</p>
          <input placeholder="Cipher code" onChange={(e) => setFormData({ ...formData, cipherCode: e.target.value })} />
          <button type="submit">Login</button>
        </form>
      )}
    </div>
  );
}
