import { apiClient } from './client';

export const documentsApi = {
  async upload(file, onUploadProgress) {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post('/api/documents/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress,
    });
    return data;
  },
  async list() {
    const { data } = await apiClient.get('/api/documents');
    return data;
  },
  async getById(id) {
    const { data } = await apiClient.get(`/api/documents/${id}`);
    return data;
  },
  async remove(id) {
    const { data } = await apiClient.delete(`/api/documents/${id}`);
    return data;
  },
};
