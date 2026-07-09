import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiError, appointmentAPI, communicationAPI } from '../services/api';
import { getRole, getUser } from '../services/session';
import DashLayout from '../components/DashLayout';

const LOOKER_URL = process.env.REACT_APP_LOOKER_REPORT_URL;

const NAV = [
  { icon: '▦', label: 'Overview', href: '#top', active: true },
  { icon: '📅', label: 'Appointments', href: '#pending' },
  { icon: '💬', label: 'Messages', href: '#concerns' },
  { icon: '📈', label: 'Analytics', href: '#analytics' },
];

function initialsOf(name) {
  return (name || '?')
    .split(/[\s.@_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

export default function CoordinatorDashboard() {
  const navigate = useNavigate();
  const user = getUser();
  const [pending, setPending] = useState([]);
  const [logs, setLogs] = useState(null); // { appointmentId, entries }
  const [concerns, setConcerns] = useState([]);
  const [notice, setNotice] = useState(null);

  const say = (kind, text) => setNotice({ kind, text });

  const loadPending = useCallback(() => {
    appointmentAPI
      .listByStatus('PENDING')
      .then((res) => setPending(res.data || []))
      .catch(() => setPending([]));
  }, []);

  const loadConcerns = useCallback(() => {
    if (!communicationAPI.isConfigured()) return;
    communicationAPI
      .getLogs()
      .then(setConcerns)
      .catch(() => setConcerns([]));
  }, []);

  useEffect(() => {
    if (getRole() !== 'Coordinator') {
      navigate('/login');
      return;
    }
    loadPending();
    loadConcerns();
  }, [navigate, loadPending, loadConcerns]);

  const handleApprove = async (appointmentId) => {
    try {
      const res = await appointmentAPI.approve(appointmentId);
      say('success', res.message);
      loadPending();
    } catch (err) {
      say('error', apiError(err, 'Could not approve this appointment'));
    }
  };

  const handleReject = async (appointmentId) => {
    const rejectionReason = window.prompt('Reason for rejection?');
    if (!rejectionReason) return;
    try {
      const res = await appointmentAPI.reject(appointmentId, rejectionReason);
      say('success', res.message);
      loadPending();
    } catch (err) {
      say('error', apiError(err, 'Could not reject this appointment'));
    }
  };

  const handleViewLogs = async (appointmentId) => {
    try {
      const res = await appointmentAPI.getLogs(appointmentId);
      setLogs({ appointmentId, entries: res.data || [] });
    } catch (err) {
      say('error', apiError(err, 'Could not load the audit trail'));
    }
  };

  const openCount = concerns.filter((c) => c.status === 'OPEN').length;
  const unassignedCount = concerns.filter((c) => c.status === 'UNASSIGNED').length;

  return (
    <DashLayout name={user ? user.username : '—'} role="Coordinator" nav={NAV}>
      <h1 id="top">Dashboard</h1>
      <p className="dash-date">Wellness coordination overview</p>

      {notice && <div className={`alert alert-${notice.kind === 'success' ? 'success' : 'error'}`}>{notice.text}</div>}

      <div className="stat-row">
        <div className="stat-card">
          <div>
            <div className="stat-card-value">{pending.length}</div>
            <div className="stat-card-label">Pending requests</div>
          </div>
          <span className="stat-card-icon">📅</span>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-card-value">{openCount}</div>
            <div className="stat-card-label">Open concerns</div>
          </div>
          <span className="stat-card-icon">💬</span>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-card-value">{unassignedCount}</div>
            <div className="stat-card-label">Unassigned concerns</div>
          </div>
          <span className="stat-card-icon">📥</span>
        </div>
      </div>

      <div className="dash-cols section">
        <div className="card" id="pending" style={{ maxWidth: 'none' }}>
          <h3 className="card-title">Pending requests</h3>
          {pending.length === 0 ? (
            <p className="card-subtitle">Nothing waiting for review.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Service</th>
                    <th>Date</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pending.map((a) => (
                    <tr key={a.appointmentId}>
                      <td>
                        <strong>{a.patientUsername}</strong>
                        <div className="msg-meta">Ref {a.appointmentId}</div>
                      </td>
                      <td>
                        <span className="status">{a.serviceId}</span>
                      </td>
                      <td>
                        {a.date}
                        <div className="msg-meta">{a.time}</div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                          <button className="btn btn-inline" type="button" onClick={() => handleApprove(a.appointmentId)}>
                            Approve
                          </button>
                          <button
                            className="btn btn-secondary btn-inline"
                            type="button"
                            onClick={() => handleReject(a.appointmentId)}
                          >
                            Reject
                          </button>
                          <button
                            className="btn btn-secondary btn-inline"
                            type="button"
                            onClick={() => handleViewLogs(a.appointmentId)}
                          >
                            Logs
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {logs && (
            <div className="section">
              <h3 className="card-title" style={{ fontSize: '1.05rem' }}>
                Audit trail — {logs.appointmentId}
              </h3>
              {logs.entries.length === 0 ? (
                <p className="card-subtitle">No log entries.</p>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Action</th>
                        <th>By</th>
                        <th>Details</th>
                        <th>At</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logs.entries.map((entry) => (
                        <tr key={entry.logId}>
                          <td>{entry.action}</td>
                          <td>{entry.performedBy}</td>
                          <td>{entry.details}</td>
                          <td>{entry.createdAt}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="card" id="concerns" style={{ maxWidth: 'none' }}>
          <h3 className="card-title">Recent patient messages</h3>
          <p className="card-subtitle">Concerns assigned via Pub/Sub → communicationLogs.</p>
          {!communicationAPI.isConfigured() ? (
            <p className="field-hint">Set REACT_APP_GCP_PROJECT_ID (and REACT_APP_FIREBASE_API_KEY) to load concerns.</p>
          ) : concerns.length === 0 ? (
            <p className="card-subtitle">No concerns logged yet.</p>
          ) : (
            concerns.map((c) => (
              <div className="msg" key={c.id}>
                <span className="avatar">{initialsOf(c.patientId)}</span>
                <div className="msg-body">
                  <div className="msg-name">{c.patientId}</div>
                  <p className="msg-text">{c.concern}</p>
                  <div className="msg-meta">
                    <span className={`status ${String(c.status).toLowerCase()}`}>{c.status}</span>{' '}
                    {c.coordinatorId ? `assigned to ${c.coordinatorId}` : 'awaiting a coordinator'} · {c.createdAt}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="card section" id="analytics" style={{ maxWidth: 'none' }}>
        <h3 className="card-title">Analytics dashboard</h3>
        {LOOKER_URL ? (
          <iframe className="looker-embed" title="SAWS analytics (Looker Studio)" src={LOOKER_URL} allowFullScreen />
        ) : (
          <p className="field-hint">Set REACT_APP_LOOKER_REPORT_URL to embed the Looker Studio report.</p>
        )}
      </div>
    </DashLayout>
  );
}
