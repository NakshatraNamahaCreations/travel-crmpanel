import { api } from './client.js';

export const queriesApi = {
  list: (params) => api.get('/queries', { params }).then((r) => r.data),
  importSample: () => api.get('/queries/import-sample', { responseType: 'blob' })
    .then((r) => ({ blob: r.data, filename: 'leads-import-sample.xlsx' })),
  // The leads the list is showing (same filters), as a CSV or Excel file to download.
  exportFile: async (params, format = 'csv') => {
    const r = await api.get('/queries/export', { params: { ...params, format }, responseType: 'blob' });
    const m = /filename="?([^";]+)"?/i.exec(r.headers?.['content-disposition'] || '');
    return { blob: r.data, filename: m ? m[1] : `Leads.${format}`, rows: Number(r.headers?.['x-total-rows']) || 0 };
  },
  stats: () => api.get('/queries/stats').then((r) => r.data.data),
  get: (id) => api.get(`/queries/${id}`).then((r) => r.data.data),
  create: (payload) => api.post('/queries', payload).then((r) => r.data.data),
  update: (id, payload) => api.put(`/queries/${id}`, payload).then((r) => r.data.data),
  // Every stage move needs a comment (and the lead quality marked) — the server refuses otherwise.
  setStatus: (id, status, lostReason, reminderOn, comment) =>
    api.patch(`/queries/${id}/status`, { status, lostReason, reminderOn, comment }).then((r) => r.data.data),
  // Into Dead Leads (with a reason) or back out of it; the comment is required either way.
  // followUpAt: the next follow-up, required when the lead lands in an open stage.
  moveDead: (id, { status, deadReason, comment, followUpAt }) =>
    api.patch(`/queries/${id}/status`, { status, deadReason, comment, followUpAt }).then((r) => r.data.data),
  remove: (id) => api.delete(`/queries/${id}`).then((r) => r.data.data),
  // What the company's next trip reference will be — a look, not a claim on it.
  nextReference: () => api.get('/queries/next-reference').then((r) => r.data.data.referenceId),
  sendWhatsAppTemplate: (id, payload) =>
    api.post(`/queries/${id}/whatsapp-template`, payload).then((r) => r.data.data),
  uploadCsv: (file, { source, owner } = {}) => {
    const fd = new FormData();
    fd.append('file', file);
    if (source) fd.append('source', source);
    if (owner) fd.append('owner', owner);
    return api.post('/queries/upload-csv', fd).then((r) => r.data.data);
  },
};
