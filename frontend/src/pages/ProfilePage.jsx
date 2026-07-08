import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { authAPI } from '../services/api';

// Proves role-based access: fetches /auth/me behind the Cognito JWT authorizer
// and displays the roles/group membership carried in the token's claims.
export default function ProfilePage() {
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const idToken = localStorage.getItem('idToken');
    if (!idToken) {
      setError('Not logged in');
      return;
    }
    authAPI
      .getProfile(idToken)
      .then(setProfile)
      .catch(() => setError('Session expired, please login again'));
  }, []);

  if (error) {
    return (
      <div className="page page-center">
        <div className="card">
          <div className="alert alert-error">{error}</div>
          <Link to="/login">
            <button className="btn">Go to login</button>
          </Link>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="page page-center">
        <p className="card-subtitle">Loading…</p>
      </div>
    );
  }

  return (
    <div className="page page-center">
      <div className="card">
        <h2 className="card-title">My Profile</h2>
        <p className="card-subtitle">Data verified server-side from your Cognito JWT claims.</p>

        <div className="profile-row">
          <span>User ID</span>
          <span>{profile.userId}</span>
        </div>
        <div className="profile-row">
          <span>Email</span>
          <span>{profile.email}</span>
        </div>
        <div className="profile-row">
          <span>Role(s)</span>
          <span>
            {profile.roles.map((r) => (
              <span key={r} className="badge" style={{ marginLeft: '0.3rem' }}>
                {r}
              </span>
            ))}
          </span>
        </div>
      </div>
    </div>
  );
}