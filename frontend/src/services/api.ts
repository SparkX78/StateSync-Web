import axios from 'axios';
import { connectivityService } from '../statesync/offline/connectivityService';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle connectivity tracking and 401 expiry safely
api.interceptors.response.use(
  (response) => {
    connectivityService.reportBackendReachable();
    return response;
  },
  (error) => {
    if (connectivityService.isNetworkError(error)) {
      connectivityService.reportNetworkFailure();
    } else if (error.response) {
      // HTTP response received -> backend is reachable; do NOT mark offline
      connectivityService.reportBackendReachable();

      if (error.response.status === 401) {
        if (
          !window.location.pathname.includes('/login') &&
          !window.location.pathname.includes('/register')
        ) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          window.dispatchEvent(new CustomEvent('statesync:auth-expired'));
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
