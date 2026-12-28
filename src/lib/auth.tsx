import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, ApiError, clearTokens, loadTokens, saveTokens, setSessionExpiredHandler } from './api';
import { clearMediaCache } from './chatMedia';
import { initLanguage, setAppLanguage } from './i18n';
import { unregisterPush } from './notifications';
import type { Lang, LoginResponse, Me } from './types';

type Status = 'loading' | 'offline' | 'signedOut' | 'signedIn';

type AuthValue = {
  status: Status;
  me: Me | null;
  signIn: (email: string, password: string) => Promise<void>;
  /** Accesso con token già pronti (computer collegato con il QR) */
  signInWithTokens: (r: LoginResponse) => Promise<void>;
  signOut: (opts?: { local?: boolean }) => Promise<void>;
  setMe: (me: Me) => void;
  reload: () => Promise<void>;
  changeLanguage: (lang: Lang) => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [me, setMeState] = useState<Me | null>(null);

  const setMe = useCallback((m: Me) => setMeState(m), []);

  const reload = useCallback(async () => {
    setStatus('loading');
    const hasSession = await loadTokens();
    if (!hasSession) {
      setStatus('signedOut');
      return;
    }
    try {
      const m = await api<Me>('/me');
      setMeState(m);
      await setAppLanguage(m.language);
      setStatus('signedIn');
    } catch (e) {
      if (e instanceof ApiError && e.code === 'network_error') {
        setStatus('offline'); // niente internet: non cancelliamo la sessione
      } else {
        await clearTokens();
        setStatus('signedOut');
      }
    }
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      clearMediaCache();
      setMeState(null);
      setStatus('signedOut');
    });
    initLanguage().then(reload);
  }, [reload]);

  const signInWithTokens = useCallback(async (r: LoginResponse) => {
    await saveTokens(r);
    await setAppLanguage(r.me.language);
    setMeState(r.me);
    setStatus('signedIn');
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const r = await api<LoginResponse>('/auth/login', { method: 'POST', body: { email, password }, auth: false });
    await signInWithTokens(r);
  }, [signInWithTokens]);

  const signOut = useCallback(async (opts?: { local?: boolean }) => {
    if (!opts?.local) {
      await unregisterPush(); // niente notifiche di questo account sul telefono dopo l'uscita
      try {
        await api('/auth/logout', { method: 'POST' });
      } catch {
        // usciamo comunque dal telefono
      }
    }
    await clearTokens();
    clearMediaCache();
    setMeState(null);
    setStatus('signedOut');
  }, []);

  const changeLanguage = useCallback(async (lang: Lang) => {
    await setAppLanguage(lang);
    if (status === 'signedIn') {
      const m = await api<Me>('/me/language', { method: 'PUT', body: { language: lang } });
      setMeState(m);
    }
  }, [status]);

  const value = useMemo(
    () => ({ status, me, signIn, signInWithTokens, signOut, setMe, reload, changeLanguage }),
    [status, me, signIn, signInWithTokens, signOut, setMe, reload, changeLanguage],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth va usato dentro AuthProvider');
  return ctx;
}
