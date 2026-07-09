import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiError, appointmentAPI, feedbackAPI, messagingAPI, servicesAPI } from '../services/api';
import { getUser, isLoggedIn } from '../services/session';
import ChatbotWidget from '../components/ChatbotWidget';

const CANCELLABLE = ['PENDING', 'APPROVED'];

export default function PatientDashboard() {
  const navigate = useNavigate();
  const user = getUser();
  const [services, setServices] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [booking, setBooking] = useState({ serviceId: '', date: '', time: '' });
  const [feedback, setFeedback] = useState({ appointmentId: '', feedbackText: '' });
  const [concern, setConcern] = useState('');
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(false);

  const say = (kind, text) => setNotice({ kind, text });

  const loadAppointments = useCallback(() => {
    appointmentAPI
      .getMine()
      .then((res) => setAppointments(res.data || []))
      .catch(() => setAppointments([]));
  }, []);

  useEffect(() => {
    if (!isLoggedIn()) {
      navigate('/login');
      return;
    }
    servicesAPI
      .getAll()
      .then((res) => setServices(res.data || []))
      .catch(() => setServices([]));
    loadAppointments();
  }, [navigate, loadAppointments]);

  const handleBook = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await appointmentAPI.book(booking);
      say('success', `${res.message} — reference ${res.data.appointmentId} (${res.data.status})`);
      setBooking({ serviceId: '', date: '', time: '' });
      loadAppointments();
    } catch (err) {
      say('error', apiError(err, 'Booking failed — is the appointments API reachable?'));
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async (appointmentId) => {
    try {
      const res = await appointmentAPI.cancel(appointmentId);
      say('success', res.message);
      loadAppointments();
    } catch (err) {
      say('error', apiError(err, 'Could not cancel this appointment'));
    }
  };

  const handleFeedback = async (e) => {
    e.preventDefault();
    const appointment = appointments.find((a) => a.appointmentId === feedback.appointmentId);
    try {
      const res = await feedbackAPI.submit({
        appointmentId: feedback.appointmentId,
        serviceId: appointment ? appointment.serviceId : '',
        feedbackText: feedback.feedbackText,
      });
      say('success', `${res.message} — sentiment analysis runs shortly`);
      setFeedback({ appointmentId: '', feedbackText: '' });
    } catch (err) {
      say('error', apiError(err, 'Could not submit feedback'));
    }
  };

  const handleConcern = async (e) => {
    e.preventDefault();
    try {
      const res = await messagingAPI.submitConcern({
        patientId: user ? user.username : '',
        concern,
        sessionId: `web-${Date.now()}`,
      });
      say('success', `Concern sent to a coordinator (message ${res.messageId})`);
      setConcern('');
    } catch (err) {
      say('error', apiError(err, 'Could not submit your concern'));
    }
  };

  return (
    <div className="page">
      <div className="container">
        <h1>Patient dashboard</h1>
        <p className="card-subtitle">Signed in as {user ? user.username : '—'}</p>

        {notice && <div className={`alert alert-${notice.kind === 'success' ? 'success' : 'error'}`}>{notice.text}</div>}

        <div className="grid section">
          <div className="card card-wide">
            <h3 className="card-title">Book an appointment</h3>
            <form onSubmit={handleBook}>
              <div className="field">
                <label>Service</label>
                {services.length > 0 ? (
                  <select
                    value={booking.serviceId}
                    onChange={(e) => setBooking({ ...booking, serviceId: e.target.value })}
                    required
                  >
                    <option value="">Choose a service…</option>
                    {services.map((s) => (
                      <option key={s.serviceId} value={s.serviceId}>
                        {s.name} — ${s.price} / {s.durationMinutes} min
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    placeholder="Service ID (service list unavailable)"
                    value={booking.serviceId}
                    onChange={(e) => setBooking({ ...booking, serviceId: e.target.value })}
                    required
                  />
                )}
              </div>
              <div className="field">
                <label>Date</label>
                <input
                  type="date"
                  value={booking.date}
                  onChange={(e) => setBooking({ ...booking, date: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>Time</label>
                <input
                  type="time"
                  value={booking.time}
                  onChange={(e) => setBooking({ ...booking, time: e.target.value })}
                  required
                />
              </div>
              <button className="btn" type="submit" disabled={loading}>
                {loading ? 'Booking…' : 'Book appointment'}
              </button>
            </form>
          </div>

          <div className="card card-wide">
            <h3 className="card-title">Raise a concern</h3>
            <p className="card-subtitle">Sent to an available wellness coordinator via our messaging service.</p>
            <form onSubmit={handleConcern}>
              <div className="field">
                <label>Your concern</label>
                <textarea
                  rows={4}
                  placeholder="Describe your concern…"
                  value={concern}
                  onChange={(e) => setConcern(e.target.value)}
                  required
                />
              </div>
              <button className="btn" type="submit" disabled={!messagingAPI.isConfigured()}>
                Submit concern
              </button>
              {!messagingAPI.isConfigured() && (
                <p className="field-hint">Set REACT_APP_PUBLISH_CONCERN_URL to enable this form.</p>
              )}
            </form>
          </div>
        </div>

        <div className="card card-wide section">
          <h3 className="card-title">My appointments</h3>
          {appointments.length === 0 ? (
            <p className="card-subtitle">No appointments yet — book your first one above.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Service</th>
                    <th>Date</th>
                    <th>Time</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {appointments.map((a) => (
                    <tr key={a.appointmentId}>
                      <td>{a.appointmentId}</td>
                      <td>{a.serviceId}</td>
                      <td>{a.date}</td>
                      <td>{a.time}</td>
                      <td>
                        <span className={`status ${String(a.status).toLowerCase()}`}>{a.status}</span>
                      </td>
                      <td>
                        {CANCELLABLE.includes(a.status) && (
                          <button
                            className="btn btn-secondary btn-inline"
                            type="button"
                            onClick={() => handleCancel(a.appointmentId)}
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card card-wide section">
          <h3 className="card-title">Leave feedback</h3>
          <form onSubmit={handleFeedback}>
            <div className="field">
              <label>Appointment</label>
              <select
                value={feedback.appointmentId}
                onChange={(e) => setFeedback({ ...feedback, appointmentId: e.target.value })}
                required
              >
                <option value="">Choose an appointment…</option>
                {appointments.map((a) => (
                  <option key={a.appointmentId} value={a.appointmentId}>
                    {a.appointmentId} — {a.serviceId} on {a.date}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Feedback</label>
              <textarea
                rows={3}
                placeholder="How was your experience?"
                value={feedback.feedbackText}
                onChange={(e) => setFeedback({ ...feedback, feedbackText: e.target.value })}
                required
              />
            </div>
            <button className="btn" type="submit">
              Submit feedback
            </button>
          </form>
        </div>
      </div>
      <ChatbotWidget />
    </div>
  );
}
