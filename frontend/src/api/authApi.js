import { apiClient } from './client';

export const authApi = {
  async register(payload) {
    const { data } = await apiClient.post('/api/auth/register', payload);
    return data;
  },
  async login(payload) {
    const { data } = await apiClient.post('/api/auth/login', payload);
    return data;
  },
  async getMe() {
    const { data } = await apiClient.get('/api/auth/me');
    return data;
  },
  async checkHealth() {
    const { data } = await apiClient.get('/api/health');
    return data;
  },
};
