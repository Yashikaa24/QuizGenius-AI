import { apiClient } from './client';

export const quizzesApi = {
  async start(payload) {
    const { data } = await apiClient.post('/api/quizzes/start', payload);
    return data;
  },
  async submit(attemptId, payload) {
    const { data } = await apiClient.post(`/api/quizzes/${attemptId}/submit`, payload);
    return data;
  },
  async listHistory() {
    const { data } = await apiClient.get('/api/quizzes/history');
    return data;
  },
  async getAttempt(attemptId) {
    const { data } = await apiClient.get(`/api/quizzes/${attemptId}`);
    return data;
  },
};
