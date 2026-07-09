import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiError, appointmentAPI, communicationAPI } from '../services/api';
import { getRole } from '../services/session';

const LOOKER_URL = process.env.REACT_APP_LOOKER_REPORT_URL;

export default function CoordinatorDashboard() {
  const navigate = useNavigate();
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

  return (
    <div className="page">
      <div className="container">
        <h1>Coordinator dashboard</h1>

        {notice && <div className={`alert alert-${notice.kind === 'success' ? 'success' : 'error'}`}>{notice.text}</div>}

        <div className="card card-wide section">
          <h3 className="card-title">Pending appointments</h3>
          {pending.length === 0 ? (
            <p className="card-subtitle">Nothing waiting for review.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Patient</th>
                    <th>Service</th>
                    <th>Date</th>
                    <th>Time</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pending.map((a) => (
                    <tr key={a.appointmentId}>
                      <td>{a.appointmentId}</td>
                      <td>{a.patientUsername}</td>
                      <td>{a.serviceId}</td>
                      <td>{a.date}</td>
                      <td>{a.time}</td>
                      <td>
                        <button className="btn btn-inline" type="button" onClick={() => handleApprove(a.appointmentId)}>
                          Approve
                        </button>{' '}
                        <button
                          className="btn btn-secondary btn-inline"
                          type="button"
                          onClick={() => handleReject(a.appointmentId)}
                        >
                          Reject
                        </button>{' '}
                        <button
                          className="btn btn-secondary btn-inline"
                          type="button"
                          onClick={() => handleViewLogs(a.appointmentId)}
                        >
                          Logs
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {logs && (
            <div className="section">
              <h3 className="card-title">Audit trail — {logs.appointmentId}</h3>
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

        <div className="card card-wide section">
          <h3 className="card-title">Patient concerns</h3>
          <p className="card-subtitle">Assigned via Pub/Sub → communicationLogs (messaging module).</p>
          {!communicationAPI.isConfigured() ? (
            <p className="field-hint">Set REACT_APP_GCP_PROJECT_ID (and REACT_APP_FIREBASE_API_KEY) to load concerns.</p>
          ) : concerns.length === 0 ? (
            <p className="card-subtitle">No concerns logged yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Concern</th>
                    <th>Coordinator</th>
                    <th>Status</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {concerns.map((c) => (
                    <tr key={c.id}>
                      <td>{c.patientId}</td>
                      <td>{c.concern}</td>
                      <td>{c.coordinatorId || '—'}</td>
                      <td>
                        <span className={`status ${String(c.status).toLowerCase()}`}>{c.status}</span>
                      </td>
                      <td>{c.createdAt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card card-wide section">
          <h3 className="card-title">Analytics dashboard</h3>
          {LOOKER_URL ? (
            <iframe className="looker-embed" title="SAWS analytics (Looker Studio)" src={LOOKER_URL} allowFullScreen />
          ) : (
            <p className="field-hint">Set REACT_APP_LOOKER_REPORT_URL to embed the Looker Studio report.</p>
          )}
        </div>
      </div>
    </div>
  );
}
