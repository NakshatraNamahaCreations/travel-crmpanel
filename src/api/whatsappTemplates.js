import { api } from './client.js';

export const whatsappTemplatesApi = {
  list: (params) => api.get('/whatsapp-templates', { params }).then((r) => r.data),
  // Only the templates an agent may actually send, in picker order.
  active: () =>
    api.get('/whatsapp-templates', { params: { isActive: 'true', limit: 200 } }).then((r) => r.data.data),
  get: (id) => api.get(`/whatsapp-templates/${id}`).then((r) => r.data.data),
  create: (payload) => api.post('/whatsapp-templates', payload).then((r) => r.data.data),
  update: (id, payload) => api.put(`/whatsapp-templates/${id}`, payload).then((r) => r.data.data),
  remove: (id) => api.delete(`/whatsapp-templates/${id}`).then((r) => r.data.data),
  duplicate: (id) => api.post(`/whatsapp-templates/${id}/duplicate`).then((r) => r.data.data),
  meta: () => api.get('/whatsapp-templates/meta').then((r) => r.data.data),
  seedDefaults: () => api.post('/whatsapp-templates/seed-defaults').then((r) => r.data.data),
};
