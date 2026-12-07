import { api } from './client.js';

// Leads › Integrations: Google Ads lead forms, Meta page leads, custom API.
export const integrationsApi = {
  list: () => api.get('/integrations').then((r) => r.data.data),
  get: (id) => api.get(`/integrations/${id}`).then((r) => r.data.data),
  create: (payload) => api.post('/integrations', payload).then((r) => r.data.data),
  update: (id, payload) => api.patch(`/integrations/${id}`, payload).then((r) => r.data.data),
  remove: (id) => api.delete(`/integrations/${id}`).then((r) => r.data.data),
  // New URL / key; the old ones stop working immediately.
  rotate: (id) => api.post(`/integrations/${id}/rotate`).then((r) => r.data.data),
  // Trips this integration created, newest first: { data: [...], meta: { page, total, ... } }.
  leads: (id, params) => api.get(`/integrations/${id}/leads`, { params }).then((r) => r.data),

  // Meta: "Connect with Facebook" → pages → webhook.
  metaConnectUrl: (id) => api.get(`/integrations/${id}/meta/connect-url`).then((r) => r.data.data),
  metaRefresh: (id) => api.post(`/integrations/${id}/meta/refresh`).then((r) => r.data.data),
  metaTogglePage: (id, pageId, enabled) => api.patch(`/integrations/${id}/meta/pages/${pageId}`, { enabled }).then((r) => r.data.data),
  // Google Sheet / Drive link: check a link before saving, and read the sheet now.
  sheetPreview: (url) => api.post('/integrations/sheet/preview', { url }).then((r) => r.data.data),
  sheetSync: (id) => api.post(`/integrations/${id}/sheet/sync`).then((r) => r.data.data),
  metaSync: (id, days) => api.post(`/integrations/${id}/meta/sync`, days ? { days } : {}).then((r) => r.data.data),
};

// Pickers for the "defaults" section.
export const integrationLookups = {
  destinations: () => api.get('/destinations', { params: { limit: 100 } }).then((r) => r.data.data || []),
  users: () => api.get('/users', { params: { limit: 100 } }).then((r) => r.data.data || []),
};
