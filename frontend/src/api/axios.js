import axios from 'axios';

/**
 * Central axios instance for the Almora API.
 *
 * Base URL comes from VITE_API_URL (e.g. http://localhost:8081/api).
 * A bare origin (http://localhost:8081) is normalised to include the /api
 * prefix so every service can keep using resource-relative paths such as
 * '/products' or '/cart'.
 */
const stripTrailingSlashes = (value) => String(value).trim().replace(/\/+$/, '');

const resolveBaseUrl = () => {
  const configured =
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_API_BASE_URL || // legacy name, kept as a fallback
    'http://localhost:8081/api';

  const base = stripTrailingSlashes(configured);
  return /\/api$/i.test(base) ? base : `${base}/api`;
};

export const API_BASE_URL = resolveBaseUrl();

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// Request interceptor - attach a bearer token when the backend starts issuing one
axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Endpoints where a 401 means "bad credentials" rather than an expired session,
// so the interceptor must not bounce the user to /login.
const isAuthRequest = (url = '') =>
  url.includes('/auth/login') ||
  url.includes('/auth/verify-email') ||
  url.includes('/auth/resetPassword') ||
  url.includes('/users/register') ||
  url.includes('/users/byEmail');

const isOnAuthPage = () =>
  ['/login', '/register', '/forgot-password', '/email-confirmation'].some((path) =>
    window.location.pathname.startsWith(path)
  );

// Response interceptor - a 401 on a normal request means the session is gone
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !isAuthRequest(error.config?.url) && !isOnAuthPage()) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('userEmail');

      const current = `${window.location.pathname}${window.location.search}`;
      window.location.href = `/login?redirect=${encodeURIComponent(current)}`;
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;
