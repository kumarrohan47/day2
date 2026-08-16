'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from '../api/client';
import type { VerifyOtpResponse } from '../api/types';
import { clearSession, getSession, setSession } from './storage';

interface AuthContextValue {
  /** null while the stored session has not been read yet (first client render). */
  ready: boolean;
  isAuthenticated: boolean;
  establishSession: (response: VerifyOtpResponse) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [ready, setReady] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    setIsAuthenticated(getSession() !== null);
    setReady(true);
    const onStorage = () => setIsAuthenticated(getSession() !== null);
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const establishSession = useCallback((response: VerifyOtpResponse) => {
    setSession({
      accessToken: response.accessToken,
      refreshToken: response.refreshToken,
      refreshExpiresAt: response.refreshExpiresAt,
      userId: response.userId,
    });
    setIsAuthenticated(true);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Local sign-out proceeds even if the server call fails.
    }
    clearSession();
    setIsAuthenticated(false);
  }, []);

  return (
    <AuthContext.Provider value={{ ready, isAuthenticated, establishSession, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
};
