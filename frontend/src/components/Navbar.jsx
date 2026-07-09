import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const role = localStorage.getItem('role');
  const isLoggedIn = Boolean(localStorage.getItem('idToken'));

  const handleLogout = () => {
    localStorage.removeItem('idToken');
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('role');
    navigate('/login');
  };

  return (
    <header className="navbar" key={location.pathname}>
      <Link to="/" className="navbar-brand">
        <span className="navbar-brand-icon">🩺</span>
        SAWS
      </Link>
      <nav className="navbar-links">
        <Link className="navbar-link" to="/feedback">
          Feedback
        </Link>
        {isLoggedIn ? (
          <>
            {role === 'Patient' && (
              <Link className="navbar-link" to="/dashboard">
                Dashboard
              </Link>
            )}
            {role === 'Coordinator' && (
              <Link className="navbar-link" to="/coordinator">
                Dashboard
              </Link>
            )}
            <Link className="navbar-link" to="/profile">
              Profile {role && <span className="badge">{role}</span>}
            </Link>
            <button className="btn btn-secondary" style={{ width: 'auto', padding: '0.4rem 1rem' }} onClick={handleLogout}>
              Log out
            </button>
          </>
        ) : (
          <>
            <Link className="navbar-link" to="/login">
              Login
            </Link>
            <Link className="navbar-link" to="/register">
              Register
            </Link>
          </>
        )}
        <Link to={role === 'Patient' ? '/dashboard#book' : '/login'}>
          <button className="btn btn-inline">Book appointment</button>
        </Link>
      </nav>
    </header>
  );
}