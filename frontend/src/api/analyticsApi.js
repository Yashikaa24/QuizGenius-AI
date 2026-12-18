import { apiClient } from './client';

export const analyticsApi = {
  async getOverview() {
    const { data } = await apiClient.get('/api/analytics/overview');
    return data;
  },
};
