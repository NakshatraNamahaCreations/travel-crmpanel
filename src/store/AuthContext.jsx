import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { authApi } from '../api/auth.js';
import { getToken, setToken, clearToken } from '../api/client.js';
import { resolveModules } from '../config/modules.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // On boot, if we have a token, fetch the current user.
  useEffect(() => {
    // Whichever session this tab's area owns — the owner panel's or the tenant app's.
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    authApi
      .me()
      .then(setUser)
      .catch(() => clearToken())
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (credentials) => {
    const { user: u, token } = await authApi.login(credentials);
    setToken(token, u?.role);
    setUser(u);
    return u;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      /* ignore */
    }
    clearToken();
    setUser(null);
  }, []);

  const org = user?.organization && typeof user.organization === 'object' ? user.organization : null;
  // Modules this company may use. The server already resolves this, so a
  // session from before modules existed sends nothing and falls back to the
  // full catalog rather than hiding the whole app.
  const modules = resolveModules(org?.modules);

  const value = {
    user,
    loading,
    login,
    logout,
    isAuthenticated: !!user,
    isOwner: user?.role === 'owner',
    // Populated org object from /me ({ name, isActive, subscription }) — an id
    // string right after login until the next /me fetch.
    organization: org,
    modules,
    // Subscription-module check, e.g. hasModule('accounting'). Owners are not
    // module-gated — the owner panel is outside the tenant app.
    hasModule: (key) => (user?.role === 'owner' ? true : modules.includes(key)),
    hasRole: (...roles) => (user ? roles.includes(user.role) : false),
    // Fine-grained permission check, e.g. can('payments.cancel').
    // Falls back to true when the server didn't send a permission list (older sessions).
    can: (key) => (user?.permissions ? user.permissions.includes(key) : true),
    // Any one of several keys, e.g. canAny('hotels.create', 'hotels.edit').
    canAny: (...keys) => (user?.permissions ? keys.some((k) => user.permissions.includes(k)) : true),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
