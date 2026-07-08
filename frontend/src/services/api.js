import axios from 'axios';

const API_BASE = process.env.REACT_APP_API_BASE_URL;

export const authAPI = {
  register: (data) => axios.post(`${API_BASE}/auth/register`, data).then((res) => res.data),
  loginStage1: (data) => axios.post(`${API_BASE}/auth/login/stage1`, data).then((res) => res.data),
  loginStage2: (data) => axios.post(`${API_BASE}/auth/login/stage2`, data).then((res) => res.data),
  loginStage3: (data) => axios.post(`${API_BASE}/auth/login/stage3`, data).then((res) => res.data),
  getProfile: (idToken) =>
    axios
      .get(`${API_BASE}/auth/me`, { headers: { Authorization: `Bearer ${idToken}` } })
      .then((res) => res.data),
};

export const appointmentAPI = {
  book: (data) => axios.post(`${API_BASE}/appointments`, data),
  getHistory: (userId) => axios.get(`${API_BASE}/appointments/${userId}`),
  cancel: (appointmentId) => axios.delete(`${API_BASE}/appointments/${appointmentId}`),
};

export const servicesAPI = {
  getAll: () => axios.get(`${API_BASE}/services`),
  getById: (id) => axios.get(`${API_BASE}/services/${id}`),
};

export const feedbackAPI = {
  submit: (data) => axios.post(`${API_BASE}/feedback`, data),
  getAll: () => axios.get(`${API_BASE}/feedback`),
};

// Sentiment analysis (GCP Cloud Function) — separate host from the AWS API_BASE.
// Posts { patientUsername, serviceId, text, rating } and returns { id, sentiment }.
const SENTIMENT_URL = process.env.REACT_APP_SENTIMENT_URL;

export const sentimentAPI = {
  submitFeedback: (data) => axios.post(SENTIMENT_URL, data).then((res) => res.data),
};