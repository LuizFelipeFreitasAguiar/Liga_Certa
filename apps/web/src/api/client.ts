import axios from 'axios';
import { clearAuthToken, getAuthToken } from '@/utils/auth';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = String(error.config?.url || '');
    // Não derruba a sessão em falhas de login / troca de senha (401 esperado)
    const isAuthForm =
      /\/auth\/(login|register|forgot-password|change-password)/.test(url) ||
      url.includes('auth/login') ||
      url.includes('auth/register') ||
      url.includes('auth/change-password') ||
      url.includes('auth/forgot-password');

    if (status === 401 && !isAuthForm) {
      clearAuthToken();
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  },
);

export default api;
