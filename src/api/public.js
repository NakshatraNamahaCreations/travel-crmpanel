import { api } from './client.js';

// The only endpoints a visitor can reach before signing in.
export const publicApi = {
  /** The price list behind the landing page. */
  plans: () => api.get('/public/plans').then((r) => r.data.data),
  /** Is online signup switched on, and under which Razorpay key? */
  signupConfig: () => api.get('/public/signup/config').then((r) => r.data.data),
  /** Start a signup: prices the plan server-side and opens a Razorpay order. */
  startSignup: (payload) => api.post('/public/signup/order', payload).then((r) => r.data.data),
  /** Finish a demo signup — no payment. Refused unless the server is in demo mode. */
  completeDemo: (orderId) => api.post('/public/signup/complete-demo', { orderId }).then((r) => r.data.data),
  /** Hand back what Razorpay returned; the company is created only if it verifies. */
  verifySignup: (payload) => api.post('/public/signup/verify', payload).then((r) => r.data.data),
};
