import { api } from './client.js';
import { pdfOrPrintable } from '../lib/pdfFallback.js';

export const installmentsApi = {
  list: (params) => api.get('/installments', { params }).then((r) => r.data),
  summary: (params) => api.get('/installments/summary', { params }).then((r) => r.data.data),
  accounts: (search) => api.get('/installments/accounts', { params: { search } }).then((r) => r.data.data),
  create: (payload) => api.post('/installments', payload).then((r) => r.data.data),
  logPayment: (id, payload) => api.post(`/installments/${id}/log-payment`, payload).then((r) => r.data.data),
  editPayment: (id, payload) => api.patch(`/installments/${id}/payment`, payload).then((r) => r.data.data),
  undoPayment: (id) => api.delete(`/installments/${id}/payment`).then((r) => r.data.data),
  receipt: (id) => pdfOrPrintable(
    () => api.get(`/installments/${id}/receipt`, { responseType: 'blob' }).then((r) => r.data),
    () => api.get(`/installments/${id}/receipt`, { params: { format: 'html' }, responseType: 'text', transformResponse: [(d) => d] }).then((r) => r.data),
  ),
  sendWhatsAppTemplate: (id, payload) => api.post(`/installments/${id}/whatsapp-template`, payload).then((r) => r.data.data),
  verify: (id) => api.patch(`/installments/${id}/verify`).then((r) => r.data.data),
  addComment: (id, body) => api.post(`/installments/${id}/comments`, { body }).then((r) => r.data.data),
  remove: (id) => api.delete(`/installments/${id}`).then((r) => r.data.data),
};
