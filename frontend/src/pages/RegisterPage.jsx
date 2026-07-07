import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ role: 'PATIENT' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const update = (field) => (e) => setFormData({ ...formData, [field]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await authAPI.register(formData);
      setSuccess(true);
      setTimeout(() => navigate('/login'), 1500);
    } catch (err) {
      setError(err?.response?.data?.message || 'Registration failed');
    }
  };

  if (success) {
    return <p>Registration successful — redirecting to login…</p>;
  }

  return (
    <div>
      <h2>Register</h2>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <form onSubmit={handleSubmit}>
        <input placeholder="Email" onChange={update('email')} />
        <input type="password" placeholder="Password" onChange={update('password')} />
        <select onChange={update('role')} value={formData.role}>
          <option value="PATIENT">Registered Patient</option>
          <option value="COORDINATOR">Wellness Coordinator</option>
        </select>
        <input placeholder="Security question (e.g. What is your pet's name?)" onChange={update('securityQuestion')} />
        <input placeholder="Security answer" onChange={update('securityAnswer')} />
        <input placeholder="Healthcare code word (used for your Caesar cipher clue)" onChange={update('healthcareCode')} />
        <button type="submit">Create account</button>
      </form>
      <p>
        <Link to="/login">Already have an account? Login</Link>
      </p>
    </div>
  );
}