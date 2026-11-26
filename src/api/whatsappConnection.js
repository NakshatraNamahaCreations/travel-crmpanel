import { api } from './client.js';

// The organization's own linked WhatsApp number. The gateway's own credentials never reach the
// browser — the server holds them and hands back only the QR image and the link state.
export const whatsappConnectionApi = {
  get: () => api.get('/whatsapp-connection').then((r) => r.data.data),
  qr: () => api.get('/whatsapp-connection/qr').then((r) => r.data.data),
  connect: () => api.post('/whatsapp-connection/connect').then((r) => r.data.data),
  disconnect: () => api.post('/whatsapp-connection/disconnect').then((r) => r.data.data),
  remove: () => api.delete('/whatsapp-connection').then((r) => r.data.data),
};
