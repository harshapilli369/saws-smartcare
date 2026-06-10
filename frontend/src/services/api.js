import axios from 'axios';

const API_BASE = process.env.REACT_APP_API_BASE_URL;

export const authAPI = {
  register: (data) => axios.post(`${API_BASE}/auth/register`, data),
  loginStage1: (data) => axios.post(`${API_BASE}/auth/login/stage1`, data),
  loginStage2: (data) => axios.post(`${API_BASE}/auth/login/stage2`, data),
  loginStage3: (data) => axios.post(`${API_BASE}/auth/login/stage3`, data),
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
