import { apiClient } from './client';

export const questionsApi = {
  async generate(payload) {
    const { data } = await apiClient.post('/api/questions/generate', payload);
    return data;
  },
  async listSets() {
    const { data } = await apiClient.get('/api/questions/sets');
    return data;
  },
  async getSet(id) {
    const { data } = await apiClient.get(`/api/questions/sets/${id}`);
    return data;
  },
  async deleteSet(id) {
    const { data } = await apiClient.delete(`/api/questions/sets/${id}`);
    return data;
  },
};
