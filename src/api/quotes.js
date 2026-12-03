import { api } from './client.js';
import { pdfOrPrintable } from '../lib/pdfFallback.js';

export const quotesApi = {
  listForQuery: (queryId) => api.get('/quotes', { params: { query: queryId } }).then((r) => r.data.data),
  suggestions: (params) => api.get('/quotes/suggestions', { params }).then((r) => r.data.data),
  clone: (id, queryId) => api.post(`/quotes/${id}/clone`, { query: queryId }).then((r) => r.data.data),
  get: (id) => api.get(`/quotes/${id}`).then((r) => r.data.data),
  create: (payload) => api.post('/quotes', payload).then((r) => r.data.data),
  update: (id, payload) => api.put(`/quotes/${id}`, payload).then((r) => r.data.data),
  revise: (id, payload) => api.post(`/quotes/${id}/revise`, payload).then((r) => r.data.data),
  setStatus: (id, status) => api.patch(`/quotes/${id}/status`, { status }).then((r) => r.data.data),
  remove: (id) => api.delete(`/quotes/${id}`).then((r) => r.data.data),
  // PDF from the server; if it cannot make one, the same document opened to print (see pdfFallback).
  pdf: (id) => pdfOrPrintable(
    () => api.get(`/quotes/${id}/pdf`, { responseType: 'blob' }),
    () => api.get(`/quotes/${id}/pdf`, { params: { format: 'html' }, responseType: 'text', transformResponse: [(d) => d] }),
  ),
  // Same document as the PDF, as raw HTML — powers the on-screen preview.
  pdfHtml: (id) => api.get(`/quotes/${id}/pdf`, { params: { format: 'html' }, responseType: 'text', transformResponse: [(d) => d] }).then((r) => r.data),
  // The quotation document for an unsaved quote (the form's current state) — live preview.
  previewHtml: (payload) => api.post('/quotes/preview', payload, { responseType: 'text', transformResponse: [(d) => d] }).then((r) => r.data),
  // The same preview as the real PDF, so it shows the actual pages and page breaks.
  previewPdf: (payload) => api.post('/quotes/preview', payload, { params: { format: 'pdf' }, responseType: 'blob' }).then((r) => r.data),
  voucherHtml: (id, params) => api.get(`/quotes/${id}/voucher`, { params: { ...params, format: 'html' }, responseType: 'text' }).then((r) => r.data),
  voucherPdf: (id, params) => pdfOrPrintable(
    () => api.get(`/quotes/${id}/voucher`, { params, responseType: 'blob' }),
    () => api.get(`/quotes/${id}/voucher`, { params: { ...params, format: 'html' }, responseType: 'text', transformResponse: [(d) => d] }),
  ),
  email: (id, email) => api.post(`/quotes/${id}/email`, email ? { email } : {}).then((r) => r.data.data),
  shareEmail: (id, payload) => api.post(`/quotes/${id}/share-email`, payload).then((r) => r.data.data),
  emailStatus: () => api.get('/quotes/email-status').then((r) => r.data.data),
  whatsappStatus: () => api.get('/quotes/whatsapp-status').then((r) => r.data.data),
  shareWhatsApp: (id, payload) => api.post(`/quotes/${id}/whatsapp-share`, payload).then((r) => r.data.data),
};

export const lookupApi = {
  hotelRate: (params) => api.get('/lookups/hotel-rate', { params }).then((r) => r.data.data),
  activityRate: (params) => api.get('/lookups/activity-rate', { params }).then((r) => r.data.data),
  transportRate: (params) => api.get('/lookups/transport-rate', { params }).then((r) => r.data.data),
};
