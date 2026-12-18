import { apiClient } from './client';

export const usersApi = {
  async updateProfile(payload) {
    const { data } = await apiClient.put('/api/users/profile', payload);
    return data;
  },
  async changePassword(payload) {
    const { data } = await apiClient.put('/api/users/password', payload);
    return data;
  },
};
