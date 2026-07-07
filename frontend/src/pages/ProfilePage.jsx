import React, { useEffect, useState } from 'react';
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

  if (error) return <p style={{ color: 'red' }}>{error}</p>;
  if (!profile) return <p>Loading…</p>;

  return (
    <div>
      <h2>My Profile</h2>
      <p>User ID: {profile.userId}</p>
      <p>Email: {profile.email}</p>
      <p>Role(s): {profile.roles.join(', ')}</p>
    </div>
  );
}