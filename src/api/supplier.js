import axios from 'axios';
import { api, SUPPLIER_TOKEN_KEY } from './client.js';

// Supplier Marketplace. Suppliers sign in separately from the CRM, so they get their own axios
// instance and token key: a supplier session never rides on a CRM request and vice versa.

export const getSupplierToken = () => localStorage.getItem(SUPPLIER_TOKEN_KEY);
export const setSupplierToken = (t) => localStorage.setItem(SUPPLIER_TOKEN_KEY, t);
export const clearSupplierToken = () => localStorage.removeItem(SUPPLIER_TOKEN_KEY);

export const supplierHttp = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  // Bearer only. The CRM's sign-in cookie must not travel with supplier calls.
  withCredentials: false,
});

supplierHttp.interceptors.request.use((config) => {
  const token = getSupplierToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Signed out, or blocked by the platform owner mid-session: back to the supplier sign-in page.
const LOCKOUT = { SUPPLIER_BLOCKED: 'blocked', SUPPLIER_PENDING: 'pending', SUPPLIER_REJECTED: 'rejected' };
const PUBLIC_PAGES = ['/supplier/login', '/supplier/signup'];

supplierHttp.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error.response?.status;
    const code = error.response?.data?.code;
    const message = error.response?.data?.message || error.message || 'Something went wrong';
    const onPublic = PUBLIC_PAGES.includes(window.location.pathname);
    if (!onPublic && (status === 401 || (status === 403 && LOCKOUT[code]))) {
      clearSupplierToken();
      window.location.assign(`/supplier/login${LOCKOUT[code] ? `?reason=${LOCKOUT[code]}` : ''}`);
    }
    return Promise.reject(Object.assign(error, { message, code }));
  }
);

const data = (r) => r.data.data;

const uploadVia = (path) => (file) => {
  const fd = new FormData();
  fd.append('file', file);
  return supplierHttp.post(path, fd).then(data);
};

export const supplierAuthApi = {
  signup: (payload) => supplierHttp.post('/supplier-auth/signup', payload).then(data),
  login: (payload) => supplierHttp.post('/supplier-auth/login', payload).then(data),
  me: () => supplierHttp.get('/supplier-auth/me').then((r) => r.data.data.supplier),
  // Sign-up documents, before the supplier has an account. Returns { url, name, type }.
  uploadPublic: uploadVia('/supplier-auth/upload'),
};

export const supplierApi = {
  dashboard: () => supplierHttp.get('/supplier/dashboard').then(data),
  profile: () => supplierHttp.get('/supplier/profile').then(data),
  updateProfile: (p) => supplierHttp.patch('/supplier/profile', p).then(data),
  updateBank: (p) => supplierHttp.patch('/supplier/profile/bank', p).then(data),
  changePassword: (p) => supplierHttp.post('/supplier/profile/password', p).then(data),
  upload: uploadVia('/supplier/uploads'),

  hotels: () => supplierHttp.get('/supplier/hotels').then(data),
  hotel: (id) => supplierHttp.get(`/supplier/hotels/${id}`).then(data),
  createHotel: (p) => supplierHttp.post('/supplier/hotels', p).then(data),
  updateHotel: (id, p) => supplierHttp.patch(`/supplier/hotels/${id}`, p).then(data),
  setHotelStatus: (id, status) => supplierHttp.patch(`/supplier/hotels/${id}/status`, { status }).then(data),
  deleteHotel: (id) => supplierHttp.delete(`/supplier/hotels/${id}`).then(data),
  addRoom: (id, p) => supplierHttp.post(`/supplier/hotels/${id}/rooms`, p).then(data),
  updateRoom: (id, roomId, p) => supplierHttp.patch(`/supplier/hotels/${id}/rooms/${roomId}`, p).then(data),
  deleteRoom: (id, roomId) => supplierHttp.delete(`/supplier/hotels/${id}/rooms/${roomId}`).then(data),
  availability: (id, roomId, from, to) =>
    supplierHttp.get(`/supplier/hotels/${id}/rooms/${roomId}/availability`, { params: { from, to } }).then(data),
  setAvailability: (id, roomId, p) =>
    supplierHttp.put(`/supplier/hotels/${id}/rooms/${roomId}/availability`, p).then(data),

  vehicles: () => supplierHttp.get('/supplier/vehicles').then(data),
  vehicle: (id) => supplierHttp.get(`/supplier/vehicles/${id}`).then(data),
  createVehicle: (p) => supplierHttp.post('/supplier/vehicles', p).then(data),
  updateVehicle: (id, p) => supplierHttp.patch(`/supplier/vehicles/${id}`, p).then(data),
  setVehicleStatus: (id, status) => supplierHttp.patch(`/supplier/vehicles/${id}/status`, { status }).then(data),
  deleteVehicle: (id) => supplierHttp.delete(`/supplier/vehicles/${id}`).then(data),
};

// Owner panel side (uses the owner's session on the normal client).
export const ownerSuppliersApi = {
  list: (params) => api.get('/owner/suppliers', { params }).then((r) => ({ ...r.data.data, meta: r.data.meta })),
  get: (id) => api.get(`/owner/suppliers/${id}`).then((r) => r.data.data),
  approve: (id) => api.post(`/owner/suppliers/${id}/approve`).then((r) => r.data.data),
  reject: (id, reason) => api.post(`/owner/suppliers/${id}/reject`, { reason }).then((r) => r.data.data),
  block: (id, reason) => api.post(`/owner/suppliers/${id}/block`, { reason }).then((r) => r.data.data),
  unblock: (id) => api.post(`/owner/suppliers/${id}/unblock`).then((r) => r.data.data),
  // Every supplier hotel or vehicle, with platform-wide counts in `summary`.
  listings: (params) => api.get('/owner/suppliers/listings', { params }).then((r) => ({ ...r.data.data, meta: r.data.meta })),
};

// Company CRM side: read-only Supplier Marketplace (live listings from approved suppliers).
export const marketplaceApi = {
  hotels: (params) => api.get('/marketplace/hotels', { params }).then((r) => ({ ...r.data.data, meta: r.data.meta })),
  vehicles: (params) => api.get('/marketplace/vehicles', { params }).then((r) => ({ ...r.data.data, meta: r.data.meta })),
};
