import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'quizgenius_token';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || '';

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 120000,
  headers: {
    Accept: 'application/json',
  },
});

export function extractApiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  if (error.userMessage) return error.userMessage;

  const data = error.response?.data;
  if (typeof data?.detail === 'string' && data.detail.trim()) {
    return data.detail;
  }
  if (Array.isArray(data?.detail) && data.detail.length > 0) {
    const messages = data.detail
      .map((item) => item?.msg || item?.message)
      .filter(Boolean);
    if (messages.length > 0) return messages.join(' ');
  }
  if (typeof data?.message === 'string' && data.message.trim()) {
    return data.message;
  }
  if (error.code === 'ECONNABORTED') {
    return 'Request timed out. The AI pipeline may still be loading models—please try again.';
  }
  if (!error.response) {
    return 'Unable to reach the QuizGenius API server. Please ensure the FastAPI backend is running.';
  }
  return fallback;
}

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';
    const isAuthAttempt =
      requestUrl.includes('/api/auth/login') || requestUrl.includes('/api/auth/register');

    if (status === 401 && !isAuthAttempt) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      window.dispatchEvent(new CustomEvent('quizgenius:unauthorized'));
    }

    error.userMessage = extractApiErrorMessage(error);
    return Promise.reject(error);
  }
);
