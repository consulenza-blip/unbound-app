import * as Location from 'expo-location';
import { api } from './api';
import type { Me } from './types';

/**
 * Posizione facoltativa, solo per mostrare la distanza in Scopri.
 * Il server la salva arrotondata (circa 5 km) e non la mostra mai ad altre persone.
 */
export type ShareResult = { ok: true; me: Me } | { ok: false; reason: 'denied' | 'unavailable' };

async function currentCoords(): Promise<{ lat: number; lng: number } | null> {
  const last = await Location.getLastKnownPositionAsync({ maxAge: 6 * 3600 * 1000 }).catch(() => null);
  const pos = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }).catch(() => null));
  return pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : null;
}

/** Chiede il permesso (se serve) e invia la posizione approssimativa */
export async function shareLocation(): Promise<ShareResult> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (perm.status !== 'granted') return { ok: false, reason: 'denied' };
  const c = await currentCoords();
  if (!c) return { ok: false, reason: 'unavailable' };
  const me = await api<Me>('/me/location', { method: 'PUT', body: c });
  return { ok: true, me };
}

export async function stopSharingLocation(): Promise<Me> {
  return api<Me>('/me/location', { method: 'DELETE' });
}

let refreshedThisSession = false;

/** Aggiorna in silenzio la posizione già condivisa, una volta per apertura dell'app, se il permesso c'è ancora */
export async function refreshLocationQuietly(): Promise<Me | null> {
  if (refreshedThisSession) return null;
  refreshedThisSession = true;
  try {
    const perm = await Location.getForegroundPermissionsAsync();
    if (perm.status !== 'granted') return null;
    const c = await currentCoords();
    return c ? await api<Me>('/me/location', { method: 'PUT', body: c }) : null;
  } catch {
    return null;
  }
}
