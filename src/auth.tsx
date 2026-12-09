import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { SERVER_URL } from './lib/api';
import { clearToken, getToken, saveToken } from './lib/storage';
import type { Account } from './types';

interface AuthState {
  account: Account | null;
  loading: boolean;
  login: (token: string) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(() => getToken() !== null);
  const [token, setToken] = useState(getToken);

  useEffect(() => {
    if (!token) {
      setAccount(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch(`${SERVER_URL}/auth/me/profile`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => {
        if (res.status === 401) throw new Error('unauthorized');
        return res.json() as Promise<Account>;
      })
      .then((a) => !cancelled && setAccount(a))
      .catch(() => {
        // Token inválido/expirado (ou API fora do ar): volta ao estado deslogado.
        if (cancelled) return;
        clearToken();
        setToken(null);
        setAccount(null);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [token]);

  const login = useCallback((t: string) => {
    saveToken(t);
    setToken(t);
  }, []);

  const logout = useCallback(async () => {
    const t = getToken();
    if (t) {
      // Registra o logout no servidor; falha de rede não impede sair.
      await fetch(`${SERVER_URL}/auth/logout`, { method: 'POST', headers: { Authorization: `Bearer ${t}` } }).catch(() => {});
    }
    clearToken();
    setToken(null);
  }, []);

  return <AuthContext.Provider value={{ account, loading, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth fora do AuthProvider');
  return ctx;
}
