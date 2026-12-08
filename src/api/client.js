import axios from 'axios';

// The platform owner panel (/owner/*) and the tenant CRM are two different logins sharing one
// browser. They used to share one localStorage key, and localStorage is shared across tabs — so
// signing into the owner panel in a second tab replaced the agent's token in the first. That tab
// then ran as the owner, and every CRM page guarded by role answered "Access denied".
//
// Each app keeps its own key instead, so an agent in one tab and the platform owner in another
// sit side by side without either signing the other out.
export const TENANT_TOKEN_KEY = 'tcrm_token';
export const OWNER_TOKEN_KEY = 'tcrm_owner_token';

/** Is this path part of the owner panel? */
export const isOwnerArea = (path = window.location.pathname) =>
  path === '/owner' || path.startsWith('/owner/');

/** Where to send someone who needs to sign in, from where they are now. */
export const loginPathFor = (path = window.location.pathname) =>
  (isOwnerArea(path) ? '/owner/login' : '/login');

/** Read per call rather than once at load, so moving between the two route trees inside a
 *  single tab picks up that area's session rather than the one the tab booted with. */
export const tokenKey = (path) => (isOwnerArea(path) ? OWNER_TOKEN_KEY : TENANT_TOKEN_KEY);

export const getToken = () => localStorage.getItem(tokenKey());
/** Stored by ROLE, not by the current path: login happens on the login page, which is not yet
 *  inside the area the session belongs to. */
export const setToken = (token, role) =>
  localStorage.setItem(role === 'owner' ? OWNER_TOKEN_KEY : TENANT_TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(tokenKey());

// In dev, '/api' is proxied to the local server (see vite.config.js).
// In production (Netlify), VITE_API_URL points at the deployed backend.
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
});

// Attach the bearer token on every request.
api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Normalize errors, auto-logout on 401, and bounce locked-out organizations to
// the login page. Only a manual suspension by the platform owner locks a tenant
// out — an expired subscription does not, it just shows the renewal banner.
// MODULE_NOT_IN_PLAN is deliberately absent: that 403 surfaces as an error on
// the page, it must not end the session.
const LOCKOUT_CODES = { ORG_SUSPENDED: 'suspended' };

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const status = error.response?.status;
    const code = error.response?.data?.code;
    // A non-admin's edit or delete needs their admin's code: ask for it, then send the same
    // request again. Cancelling rejects with a plain message the page shows as usual.
    if (status === 428 && code === 'APPROVAL_REQUIRED' && error.config && !error.config._approvalRetry) {
      const { askApproval } = await import('../lib/approvalBus.js');
      const approved = await askApproval(error.response.data.approval || {});
      if (approved) return api.request({ ...error.config, _approvalRetry: true });
      const what = error.response.data.approval?.action === 'delete' ? 'delete' : 'save the changes';
      return Promise.reject(Object.assign(error, { message: `Not done: you need your admin's code to ${what}.`, approvalCancelled: true }));
    }
    const message =
      error.response?.data?.message || error.message || 'Something went wrong';
    // Sign out of THIS area only — a 401 in the owner panel must not evict the agent signed
    // in on another tab, and vice versa.
    const loginPath = loginPathFor();
    if (status === 403 && LOCKOUT_CODES[code] && window.location.pathname !== loginPath) {
      clearToken();
      window.location.assign(`${loginPath}?reason=${LOCKOUT_CODES[code]}`);
    } else if (status === 401 && !error.config?._skipAuthRedirect) {
      clearToken();
      if (window.location.pathname !== loginPath) {
        window.location.assign(loginPath);
      }
    }
    return Promise.reject(Object.assign(error, { message }));
  }
);
