import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { api, authHeaders } from './api';
import type { Attachment, Message } from './social';

/**
 * Allegati della chat: si scaricano una volta (con il token di accesso) nella cache del telefono
 * e da lì si mostrano o si riproducono. Nella versione da computer restano in memoria (indirizzo blob:)
 * finché la pagina è aperta. Quando un messaggio viene eliminato o un video scade, la copia locale si cancella.
 */

export const LIMITS = {
  voiceMs: 120_000,
  videoMs: 60_000,
  videoBytes: 60 * 1024 * 1024,
  photoSide: 1600,
};

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
  'audio/mpeg': 'mp3',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
  'audio/3gpp': '3gp',
  'audio/amr': 'amr',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/3gpp': '3gp',
  'video/webm': 'webm',
};

const cache = new Map<number, Promise<string>>();

/** Indirizzo locale dell'allegato di un messaggio, scaricandolo se serve */
export function localMedia(m: Message): Promise<string> {
  if (!m.media) return Promise.reject(new Error('no_media'));
  let p = cache.get(m.id);
  if (!p) {
    p = download(m).catch((e) => {
      cache.delete(m.id);
      throw e;
    });
    cache.set(m.id, p);
  }
  return p;
}

/** Il token dura un'ora: se il download fallisce, una chiamata alle API lo rinnova e si riprova */
async function download(m: Message): Promise<string> {
  try {
    return await downloadOnce(m);
  } catch {
    await api('/me').catch(() => null);
    return downloadOnce(m);
  }
}

async function downloadOnce(m: Message): Promise<string> {
  const media = m.media!;
  if (Platform.OS === 'web') {
    const res = await fetch(media.url, { headers: authHeaders() });
    if (!res.ok) throw new Error(`download_${res.status}`);
    return URL.createObjectURL(await res.blob());
  }
  const dir = chatDir();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const file = new File(dir, `${m.id}.${EXT[media.mime] ?? 'bin'}`);
  if (file.exists && (file.size ?? 0) > 0) return file.uri;
  const out = await File.downloadFileAsync(media.url, file, { headers: authHeaders(), idempotent: true });
  return out.uri;
}

function chatDir(): Directory {
  return new Directory(Paths.cache, 'chat');
}

/** Cancella la copia locale dell'allegato di un messaggio (eliminato, scaduto o nascosto) */
export function forgetMedia(id: number): void {
  const p = cache.get(id);
  cache.delete(id);
  if (Platform.OS === 'web') {
    p?.then((url) => URL.revokeObjectURL(url)).catch(() => undefined);
    return;
  }
  try {
    const dir = chatDir();
    if (!dir.exists) return;
    for (const ext of new Set([...Object.values(EXT), 'bin'])) {
      const f = new File(dir, `${id}.${ext}`);
      if (f.exists) f.delete();
    }
  } catch {
    // la cache la svuota comunque il sistema quando serve spazio
  }
}

/** Dopo ogni aggiornamento della chat: via le copie locali di messaggi eliminati e video scaduti */
export function purgeMedia(list: Message[]): void {
  for (const m of list) {
    if (m.kind !== 'text' && (m.deleted || m.media_expired || !m.media)) forgetMedia(m.id);
  }
}

/** All'uscita dall'account: nessun allegato dell'account precedente resta sul dispositivo */
export function clearMediaCache(): void {
  const urls = [...cache.values()];
  cache.clear();
  pending = null;
  if (Platform.OS === 'web') {
    for (const p of urls) p.then((url) => URL.revokeObjectURL(url)).catch(() => undefined);
    return;
  }
  try {
    const dir = chatDir();
    if (dir.exists) dir.delete();
  } catch {
    // come sopra
  }
}

/** Allegato pronto per l'invio dalla schermata di registrazione video alla chat */
type Pending = { matchId: number; kind: 'video'; file: Attachment; durationMs?: number };
let pending: Pending | null = null;

export function setPendingMedia(p: Pending): void {
  pending = p;
}

export function takePendingMedia(matchId: number): Pending | null {
  if (!pending || pending.matchId !== matchId) return null;
  const p = pending;
  pending = null;
  return p;
}

/** 75 secondi → «1:15» */
export function formatDuration(ms: number | null | undefined): string {
  const total = Math.max(0, Math.round((ms ?? 0) / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
