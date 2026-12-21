import * as SecureStore from 'expo-secure-store';
import { API_URL } from '../config';
import type { Tokens } from './types';

/** Errore restituito dalle API: codice stabile + eventuali errori per campo */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    public fields: Record<string, string> = {},
    public detail?: string, // messaggio tecnico originale, mostrato solo nelle build di prova
  ) {
    super(code);
  }
}

const ACCESS_KEY = 'unbound_access';
const REFRESH_KEY = 'unbound_refresh';

let accessToken: string | null = null;
let refreshToken: string | null = null;
let onSessionExpired: (() => void) | null = null;
let refreshing: Promise<boolean> | null = null;

/** Carica i token salvati nel portachiavi del telefono. Restituisce true se esiste una sessione. */
export async function loadTokens(): Promise<boolean> {
  accessToken = await SecureStore.getItemAsync(ACCESS_KEY);
  refreshToken = await SecureStore.getItemAsync(REFRESH_KEY);
  return !!refreshToken;
}

export async function saveTokens(t: Pick<Tokens, 'access_token' | 'refresh_token'>): Promise<void> {
  accessToken = t.access_token;
  refreshToken = t.refresh_token;
  await SecureStore.setItemAsync(ACCESS_KEY, t.access_token);
  await SecureStore.setItemAsync(REFRESH_KEY, t.refresh_token);
}

export async function clearTokens(): Promise<void> {
  accessToken = null;
  refreshToken = null;
  await SecureStore.deleteItemAsync(ACCESS_KEY);
  await SecureStore.deleteItemAsync(REFRESH_KEY);
}

export function setSessionExpiredHandler(fn: () => void): void {
  onSessionExpired = fn;
}

/** Header di autenticazione (anche per le immagini). X-Auth-Token aiuta sugli hosting che tolgono Authorization. */
export function authHeaders(): Record<string, string> {
  return accessToken ? { Authorization: `Bearer ${accessToken}`, 'X-Auth-Token': accessToken } : {};
}

async function doRefresh(): Promise<boolean> {
  if (!refreshToken) return false;
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) return false;
    await saveTokens(await res.json());
    return true;
  } catch {
    return false;
  }
}

function tryRefresh(): Promise<boolean> {
  if (!refreshing) {
    refreshing = doRefresh().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  form?: FormData;
  auth?: boolean; // false per login, registrazione, ecc.
};

export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const useAuth = opts.auth !== false;

  const send = () => {
    const headers: Record<string, string> = { Accept: 'application/json', ...(useAuth ? authHeaders() : {}) };
    let body: string | FormData | undefined;
    if (opts.form) {
      body = opts.form;
    } else if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(opts.body);
    }
    return fetch(`${API_URL}${path}`, { method: opts.method ?? 'GET', headers, body });
  };

  let res: Response;
  try {
    res = await send();
    if (res.status === 401 && useAuth && refreshToken) {
      if (await tryRefresh()) {
        res = await send();
      } else {
        await clearTokens();
        onSessionExpired?.();
        throw new ApiError(401, 'session_expired');
      }
    }
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(0, 'network_error', {}, e instanceof Error ? e.message : String(e));
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = data?.error ?? {};
    throw new ApiError(res.status, err.code ?? 'server_error', err.fields ?? {});
  }
  return data as T;
}
