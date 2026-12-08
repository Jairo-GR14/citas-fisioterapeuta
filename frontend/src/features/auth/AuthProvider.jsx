import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { services } from '../../di/container.js';
import { createAuthController } from './session-controller.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const controller = useMemo(() => createAuthController(services), []);
  const [state, setState] = useState(controller.getState);
  useEffect(() => {
    const unsubscribe = controller.subscribe(setState);
    // getSession has no errors by contract. Invalidation during StrictMode is benign.
    controller.bootstrap().catch(() => {});
    return () => {
      unsubscribe();
      controller.invalidate();
    };
  }, [controller]);
  const value = useMemo(() => ({
    ...state, login: controller.login, logout: controller.logout, refresh: controller.refresh,
  }), [state, controller]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider.');
  return context;
}
