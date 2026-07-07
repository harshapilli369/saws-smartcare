import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';

// 3-stage sequential MFA login: Cognito password -> security Q/A -> Caesar cipher.
// Each stage's response carries the mfaToken the next stage must present, so a
// client can't skip ahead to a later stage without passing the one before it.
export default function LoginPage() {
  const navigate = useNavigate();
  const [stage, setStage] = useState(1);
  const [formData, setFormData] = useState({});
  const [session, setSession] = useState({ userId: '', mfaToken: '', securityQuestion: '', cipherClue: '' });
  const [error, setError] = useState('');

  const update = (field) => (e) => setFormData({ ...formData, [field]: e.target.value });

  const handleStage1 = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const data = await authAPI.loginStage1({ userId: formData.userId, password: formData.password });
      setSession({ userId: data.userId, mfaToken: data.mfaToken, securityQuestion: data.securityQuestion, cipherClue: '' });
      setStage(2);
    } catch {
      setError('Invalid credentials');
    }
  };

  const handleStage2 = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const data = await authAPI.loginStage2({ userId: session.userId, mfaToken: session.mfaToken, answer: formData.answer });
      setSession((prev) => ({ ...prev, cipherClue: data.cipherClue }));
      setStage(3);
    } catch {
      setError('Incorrect security answer');
    }
  };

  const handleStage3 = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const data = await authAPI.loginStage3({ userId: session.userId, mfaToken: session.mfaToken, cipherCode: formData.cipherCode });
      localStorage.setItem('idToken', data.idToken);
      localStorage.setItem('accessToken', data.accessToken);
      localStorage.setItem('refreshToken', data.refreshToken);
      localStorage.setItem('role', data.role);
      navigate('/profile');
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
          <input placeholder="Email" onChange={update('userId')} />
          <input type="password" placeholder="Password" onChange={update('password')} />
          <button type="submit">Next</button>
        </form>
      )}

      {stage === 2 && (
        <form onSubmit={handleStage2}>
          <p>Security Question: {session.securityQuestion}</p>
          <input placeholder="Your answer" onChange={update('answer')} />
          <button type="submit">Next</button>
        </form>
      )}

      {stage === 3 && (
        <form onSubmit={handleStage3}>
          <p>
            Enter this code exactly as shown: <strong>{session.cipherClue}</strong>
          </p>
          <input placeholder="Cipher code" onChange={update('cipherCode')} />
          <button type="submit">Login</button>
        </form>
      )}

      <p>
        <Link to="/register">Need an account? Register</Link>
      </p>
    </div>
  );
}