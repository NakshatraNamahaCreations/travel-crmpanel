import { api } from './client.js';

// Platform-owner panel endpoints (role 'owner' only).
export const ownerApi = {
  // Platform totals + a client-wise rollup row per company.
  getOverview: () => api.get('/owner/overview').then((r) => r.data.data),
  listOrganizations: () => api.get('/owner/organizations').then((r) => r.data.data),
  createOrganization: (payload) => api.post('/owner/organizations', payload).then((r) => r.data.data),
  getOrganization: (id) => api.get(`/owner/organizations/${id}`).then((r) => r.data.data),
  updateOrganization: (id, payload) => api.patch(`/owner/organizations/${id}`, payload).then((r) => r.data.data),
  setUserStatus: (id, userId, isActive) => api.patch(`/owner/organizations/${id}/users/${userId}/status`, { isActive }).then((r) => r.data.data),
  recordSubscription: (id, payload) => api.post(`/owner/organizations/${id}/subscription`, payload).then((r) => r.data.data),

  // A company's own WhatsApp number, linked by the owner on its behalf. The gateway's
  // credentials stay on the server — only the QR image and the link state come back.
  getWhatsapp: (id) => api.get(`/owner/organizations/${id}/whatsapp`).then((r) => r.data.data),
  getWhatsappQr: (id) => api.get(`/owner/organizations/${id}/whatsapp/qr`).then((r) => r.data.data),
  connectWhatsapp: (id) => api.post(`/owner/organizations/${id}/whatsapp/connect`).then((r) => r.data.data),
  disconnectWhatsapp: (id) => api.post(`/owner/organizations/${id}/whatsapp/disconnect`).then((r) => r.data.data),
  removeWhatsapp: (id) => api.delete(`/owner/organizations/${id}/whatsapp`).then((r) => r.data.data),

  listPlans: () => api.get('/owner/plans').then((r) => r.data.data),
  createPlan: (payload) => api.post('/owner/plans', payload).then((r) => r.data.data),
  updatePlan: (id, payload) => api.patch(`/owner/plans/${id}`, payload).then((r) => r.data.data),
};
