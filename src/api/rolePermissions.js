import { api } from './client.js';

// What each staff role may do in this company.
export const rolePermissionsApi = {
  get: () => api.get('/role-permissions').then((r) => r.data.data),
  /** Pass `null` for permissions to drop this company's list and go back to the built-in one. */
  save: (role, permissions) =>
    api.put('/role-permissions', { role, permissions }).then((r) => r.data.data),
};
