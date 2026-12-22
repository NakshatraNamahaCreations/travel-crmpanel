import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { supplierAuthApi, getSupplierToken, setSupplierToken, clearSupplierToken } from '../api/supplier.js';

// Supplier Marketplace session — separate from the CRM's AuthContext.
const SupplierAuthContext = createContext(null);

export function SupplierAuthProvider({ children }) {
  const [supplier, setSupplier] = useState(null);
  const [loading, setLoading] = useState(!!getSupplierToken());

  useEffect(() => {
    if (!getSupplierToken()) return;
    supplierAuthApi.me()
      .then(setSupplier)
      .catch(() => clearSupplierToken())
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (creds) => {
    const { supplier: s, token } = await supplierAuthApi.login(creds);
    setSupplierToken(token);
    setSupplier(s);
    return s;
  }, []);

  const logout = useCallback(() => {
    clearSupplierToken();
    setSupplier(null);
  }, []);

  const value = { supplier, setSupplier, loading, login, logout, isHotel: supplier?.type === 'hotel' };
  return <SupplierAuthContext.Provider value={value}>{children ?? <Outlet />}</SupplierAuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSupplierAuth() {
  const ctx = useContext(SupplierAuthContext);
  if (!ctx) throw new Error('useSupplierAuth must be used within SupplierAuthProvider');
  return ctx;
}

/** Signed-in suppliers only; others go to the supplier sign-in page. */
export function SupplierProtected({ children, type }) {
  const { supplier, loading } = useSupplierAuth();
  const location = useLocation();
  if (loading) return <div className="flex h-screen items-center justify-center text-gray-500">Loading…</div>;
  if (!supplier) return <Navigate to="/supplier/login" state={{ from: location }} replace />;
  if (type && supplier.type !== type) return <Navigate to="/supplier/dashboard" replace />;
  return children ?? <Outlet />;
}
