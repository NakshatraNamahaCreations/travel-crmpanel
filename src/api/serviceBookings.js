import { api } from './client.js';
import { pdfOrPrintable } from '../lib/pdfFallback.js';

export const serviceBookingsApi = {
  list: (queryId, kind) => api.get('/service-bookings', { params: { query: queryId, ...(kind ? { kind } : {}) } }).then((r) => r.data.data),
  generate: (queryId, quoteId, kind) => api.post('/service-bookings/generate', { query: queryId, quote: quoteId, ...(kind ? { kind } : {}) }).then((r) => r.data.data),
  // Re-sync the trip's lines with its converted quote (adds missing ones, flags worked ones).
  resync: (queryId, quoteId) => api.post('/service-bookings/resync', { query: queryId, quote: quoteId }).then((r) => r.data.data),
  update: (id, patch) => api.patch(`/service-bookings/${id}`, patch).then((r) => r.data.data),
  remove: (id) => api.delete(`/service-bookings/${id}`).then((r) => r.data.data),

  hotelInfo: (id) => api.get(`/service-bookings/${id}/hotel-info`).then((r) => r.data.data),
  voucherHtml: (id, payload) => api.post(`/service-bookings/${id}/voucher?format=html`, payload).then((r) => r.data),
  voucherPdf: (id, payload) => pdfOrPrintable(
    () => api.post(`/service-bookings/${id}/voucher`, payload, { responseType: 'blob' }),
    () => api.post(`/service-bookings/${id}/voucher?format=html`, payload, { responseType: 'text', transformResponse: [(d) => d] }),
  ),
};
