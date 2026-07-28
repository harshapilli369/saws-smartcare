import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';
import { getIdToken, getRole, getUser, isLoggedIn } from '../services/session';

// Auth's job ends at a successful login; this is where the app actually
// renders who's logged in. Local session data (getUser/getRole, decoded
// from the ID token at login) renders immediately with no loading flicker;
// /auth/me is called alongside it to exercise the live authorizer path and
// show the roles Cognito itself reports, in case they ever diverge.
export default function ProfilePage() {
  const navigate = useNavigate();
  const user = getUser();
  const role = getRole();
  const [roles, setRoles] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isLoggedIn()) {
      navigate('/login');
      return;
    }
    authAPI
      .getProfile(getIdToken())
      .then((data) => setRoles(data.roles || []))
      .catch(() => setError('Could not reach the auth service for a live role check — showing your session info instead.'));
  }, [navigate]);

  if (!user) return null;

  const initials = user.username
    .split(/[\s.@_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  return (
    <div className="page page-center">
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.25rem' }}>
          <span className="avatar" style={{ width: 56, height: 56, fontSize: '1.1rem' }}>
            {initials}
          </span>
          <div>
            <h2 className="card-title" style={{ margin: 0 }}>
              {user.username}
            </h2>
            {role && <span className="badge">{role}</span>}
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <div className="field">
          <label>Email</label>
          <p style={{ margin: 0 }}>{user.email || '—'}</p>
        </div>
        <div className="field">
          <label>Role</label>
          <p style={{ margin: 0 }}>{role || '—'}</p>
        </div>
        {roles && (
          <div className="field">
            <label>Cognito groups (live, via /auth/me)</label>
            <p style={{ margin: 0 }}>{roles.length > 0 ? roles.join(', ') : '—'}</p>
          </div>
        )}
      </div>
    </div>
  );
}
