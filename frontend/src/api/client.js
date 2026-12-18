import axios from 'axios';

const rawBase = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').trim().replace(/\/+$/, '');
const API_BASE_URL = rawBase === '/api' || rawBase.endsWith('/api') ? rawBase : `${rawBase}/api`;

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('aquamonitor_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401 && !error.config?.url?.includes('/auth/login')) {
      localStorage.removeItem('aquamonitor_token');
      window.dispatchEvent(new Event('aquamonitor:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(err, fallback = 'Request failed.') {
  if (err?.code === 'ERR_NETWORK' && !err?.response) {
    return `Cannot reach AquaMonitor backend at ${API_BASE_URL}. Make sure the backend server is running (or set VITE_API_BASE_URL in Vercel).`;
  }
  return err?.response?.data?.message || err?.message || fallback;
}
