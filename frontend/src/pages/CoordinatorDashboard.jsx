import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiError, appointmentAPI, communicationAPI, servicesAPI } from '../services/api';
import { getRole, getUser } from '../services/session';
import DashLayout from '../components/DashLayout';

const LOOKER_URL = process.env.REACT_APP_LOOKER_REPORT_URL;

const NAV = [
  { icon: '▦', label: 'Overview', href: '#top', active: true },
  { icon: '📅', label: 'Appointments', href: '#pending' },
  { icon: '💬', label: 'Messages', href: '#concerns' },
  { icon: '🩺', label: 'Services', href: '#services' },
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

// Audit-trail entries and concern timestamps are raw ISO strings from the
// API — render them as something a coordinator can actually read at a glance.
function formatDateTime(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

// Concerns raised through the chatbot carry the full Dialogflow session path
// as patientId when no real patient is identified — show something readable
// instead of breaking the layout with `projects/.../agent/sessions/…`.
function displayPatientId(id) {
  if (!id) return 'Unknown';
  if (id.includes('@')) return id;
  const sessionMatch = id.match(/sessions\/([^/]+)$/);
  if (sessionMatch) return `Guest (chat ${sessionMatch[1].slice(-8)})`;
  return id.length > 30 ? `${id.slice(0, 12)}…${id.slice(-8)}` : id;
}

// coordinatorId is a raw Firestore auto-ID (20 random chars) — a real
// coordinator username would be an email, so only mask the auto-IDs.
function displayCoordinatorId(id) {
  return /^[A-Za-z0-9]{20}$/.test(id) ? 'a coordinator' : id;
}

export default function CoordinatorDashboard() {
  const navigate = useNavigate();
  const user = getUser();
  const [pending, setPending] = useState([]);
  const [services, setServices] = useState([]);
  const [logs, setLogs] = useState(null); // { appointmentId, entries }
  const [concerns, setConcerns] = useState([]);
  const [notice, setNotice] = useState(null);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [editingId, setEditingId] = useState(null); // serviceId being edited
  const [form, setForm] = useState({});

  const say = (kind, text) => setNotice({ kind, text });

  const startEdit = (s) => {
    setEditingId(s.serviceId);
    setForm({
      doctorName: s.doctorName || '',
      price: s.price ?? '',
      promoLabel: s.promoLabel || '',
      discountedPrice: s.discountedPrice ?? '',
    });
  };

  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const saveService = async (serviceId) => {
    // doctorName / promoLabel are always sent (empty string clears them);
    // price / discountedPrice must be positive, so send them only when filled.
    const payload = { doctorName: form.doctorName.trim(), promoLabel: form.promoLabel.trim() };
    if (String(form.price).trim() !== '') payload.price = Number(form.price);
    if (String(form.discountedPrice).trim() !== '') payload.discountedPrice = Number(form.discountedPrice);
    try {
      const res = await servicesAPI.update(serviceId, payload);
      say('success', res.message || 'Service updated');
      setEditingId(null);
      loadServices();
    } catch (err) {
      say('error', apiError(err, 'Could not update the service'));
    }
  };

  const serviceName = (serviceId) => {
    const svc = services.find((s) => s.serviceId === serviceId);
    return svc ? svc.name : serviceId;
  };

  const loadPending = useCallback(() => {
    appointmentAPI
      .listByStatus('PENDING')
      .then((res) => setPending(res.data || []))
      .catch(() => setPending([]));
  }, []);

  const loadServices = useCallback(() => {
    servicesAPI
      .getAll()
      .then((res) => setServices(res.data || []))
      .catch(() => setServices([]));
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
    loadServices();
    loadConcerns();
  }, [navigate, loadPending, loadServices, loadConcerns]);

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

  const handleSendReply = async (concernId) => {
    const message = (replyDrafts[concernId] || '').trim();
    if (!message) return;
    try {
      await communicationAPI.sendReply({ concernId, sender: 'coordinator', senderId: user ? user.username : '', message });
      setReplyDrafts((prev) => ({ ...prev, [concernId]: '' }));
      loadConcerns();
    } catch (err) {
      say('error', apiError(err, 'Could not send your reply'));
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
                        <span className="status">{serviceName(a.serviceId)}</span>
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
                          <td>{formatDateTime(entry.createdAt)}</td>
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
                <span className="avatar">{initialsOf(displayPatientId(c.patientId))}</span>
                <div className="msg-body">
                  <div className="msg-name">{displayPatientId(c.patientId)}</div>
                  <p className="msg-text">{c.concern}</p>
                  <div className="msg-meta">
                    <span className={`status ${String(c.status).toLowerCase()}`}>{c.status}</span>{' '}
                    {c.coordinatorId ? `assigned to ${displayCoordinatorId(c.coordinatorId)}` : 'awaiting a coordinator'} ·{' '}
                    {formatDateTime(c.createdAt)}
                  </div>

                  {(c.messages || []).length > 1 && (
                    <div style={{ margin: '0.5rem 0', paddingLeft: '0.75rem', borderLeft: '2px solid var(--color-border)' }}>
                      {c.messages.slice(1).map((m) => (
                        <p key={m.messageId} className="msg-text" style={{ margin: '0.25rem 0' }}>
                          <strong>{m.sender === 'coordinator' ? 'You' : 'Patient'}:</strong> {m.text}
                        </p>
                      ))}
                    </div>
                  )}

                  {communicationAPI.isReplyConfigured() && (
                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                      <input
                        placeholder="Type a reply…"
                        style={{ flex: 1 }}
                        value={replyDrafts[c.id] || ''}
                        onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                        onKeyDown={(e) => e.key === 'Enter' && handleSendReply(c.id)}
                      />
                      <button className="btn btn-inline" type="button" onClick={() => handleSendReply(c.id)}>
                        Send
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="card section" id="services" style={{ maxWidth: 'none' }}>
        <h3 className="card-title">Manage services</h3>
        <p className="card-subtitle">Set the doctor/specialist and promotional package for each service.</p>
        {services.length === 0 ? (
          <p className="card-subtitle">No services yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Doctor / specialist</th>
                  <th>Price</th>
                  <th>Promotion</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {services.map((s) =>
                  editingId === s.serviceId ? (
                    <tr key={s.serviceId}>
                      <td><strong>{s.name}</strong></td>
                      <td>
                        <input className="input" value={form.doctorName} onChange={setField('doctorName')} placeholder="Dr. Name" />
                      </td>
                      <td>
                        <input className="input" type="number" min="0" step="0.01" value={form.price} onChange={setField('price')} style={{ width: '6rem' }} />
                      </td>
                      <td>
                        <input className="input" value={form.promoLabel} onChange={setField('promoLabel')} placeholder="Bundle: 3 sessions" />
                        <input className="input" type="number" min="0" step="0.01" value={form.discountedPrice} onChange={setField('discountedPrice')} placeholder="Discounted price" style={{ marginTop: '0.35rem' }} />
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                          <button className="btn btn-inline" type="button" onClick={() => saveService(s.serviceId)}>Save</button>
                          <button className="btn btn-secondary btn-inline" type="button" onClick={() => setEditingId(null)}>Cancel</button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    <tr key={s.serviceId}>
                      <td><strong>{s.name}</strong></td>
                      <td>{s.doctorName || <span className="card-subtitle">—</span>}</td>
                      <td>${s.price}</td>
                      <td>
                        {s.promoLabel && s.discountedPrice ? (
                          <span><span className="status open">{s.promoLabel}</span> ${s.discountedPrice}</span>
                        ) : (
                          <span className="card-subtitle">—</span>
                        )}
                      </td>
                      <td>
                        <button className="btn btn-secondary btn-inline" type="button" onClick={() => startEdit(s)}>Edit</button>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        )}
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
