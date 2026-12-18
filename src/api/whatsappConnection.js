import { api } from './client.js';

// A linked WhatsApp number. The gateway's own credentials never reach the browser — the server
// holds them and hands back only the QR image and the link state. Without `user` this is the
// caller's own number (the company number for an admin); an admin passes a team member's id to
// link or unlink that person's number for them.
const p = (user) => (user ? { params: { user } } : undefined);
export const whatsappConnectionApi = {
  get: (user) => api.get('/whatsapp-connection', p(user)).then((r) => r.data.data),
  qr: (user) => api.get('/whatsapp-connection/qr', p(user)).then((r) => r.data.data),
  connect: (user) => api.post('/whatsapp-connection/connect', null, p(user)).then((r) => r.data.data),
  disconnect: (user) => api.post('/whatsapp-connection/disconnect', null, p(user)).then((r) => r.data.data),
  remove: (user) => api.delete('/whatsapp-connection', p(user)).then((r) => r.data.data),
};
