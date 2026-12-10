'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from './api';
import { clearAccessToken, onUnauthorized, setAccessToken } from './tokens';
import type { AuthUser, LoginInput, LoginResponse, RegisterInput } from '@/types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (input: LoginInput) => Promise<AuthUser>;
  register: (input: RegisterInput) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const me = await api.get<AuthUser>('/auth/me');
      setUser(me);
      return me;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    void refreshUser().finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [refreshUser]);

  useEffect(() => onUnauthorized(() => {
    clearAccessToken();
    setUser(null);
  }), []);

  const login = useCallback(async (input: LoginInput) => {
    const result = await api.post<LoginResponse>('/auth/login', input);
    setAccessToken(result.accessToken);
    const me = await refreshUser();
    const nextUser = me ?? result.user;
    setUser(nextUser);
    return nextUser;
  }, [refreshUser]);

  const register = useCallback(async (input: RegisterInput) => {
    const result = await api.post<LoginResponse>('/auth/register', input);
    setAccessToken(result.accessToken);
    const me = await refreshUser();
    const nextUser = me ?? result.user;
    setUser(nextUser);
    return nextUser;
  }, [refreshUser]);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout', {});
    } catch {
      // Always clear local state, even if the server session has already expired.
    } finally {
      clearAccessToken();
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    login,
    register,
    logout,
    refreshUser,
  }), [user, loading, login, register, logout, refreshUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
