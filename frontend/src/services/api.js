import axios from 'axios';

const envApiUrl = import.meta.env.VITE_API_URL?.trim();
const baseURL = envApiUrl ? envApiUrl.replace(/\/+$/, '') : '/api';

const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request Interceptor: Attach JWT Token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('smartpay_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Handle Unauthorized/Expired Sessions
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message = error.response?.data?.message || error.message || 'An unexpected error occurred';
    const isPinFailure = /upi\s*pin/i.test(message);

    if (error.response?.status === 401 && !isPinFailure) {
      // Clear token if session expired or JWT unauthorized (never for UPI PIN errors)
      if (!window.location.pathname.includes('/login') && !window.location.pathname.includes('/register')) {
        localStorage.removeItem('smartpay_token');
        localStorage.removeItem('smartpay_user');
        window.location.href = '/login?expired=true';
      }
    }
    return Promise.reject({ ...error, message });
  }
);

export default api;
