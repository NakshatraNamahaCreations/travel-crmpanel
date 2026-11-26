import { api } from './client.js';

export const orgProfileApi = {
  get: () => api.get('/org-profile').then((r) => r.data.data),
  update: (payload) => api.put('/org-profile', payload).then((r) => r.data.data),
  // The palette and starter Terms the quotation falls back to when this organization has not
  // customised them — served by the API so the editor's "reset" offers the real defaults
  // rather than a second copy of them that could drift.
  quotationDefaults: () => api.get('/org-profile/quotation-defaults').then((r) => r.data.data),
};
