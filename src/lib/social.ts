import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { api } from './api';

/** Profilo di un'altra persona come arriva dalle API (mai email, data di nascita o coordinate) */
export type PublicProfile = {
  id: number;
  display_name: string;
  age: number | null;
  country: string | null;
  city: string | null;
  distance_km: number | null;
  bio: string | null;
  identity: string | null;
  relationship_status: string | null;
  preferences: string[];
  looking_for: string[];
  interests: string[];
  spoken_languages: string[];
  photos: { id: number; url: string }[];
  match_id?: number | null;
};

export type LikesInfo = { left: number; limit: number; resets_at: string };

export type MiniUser = { id: number; display_name: string; age: number | null; photo_url: string | null };

export type MatchItem = {
  id: number;
  created_at: string;
  user: MiniUser;
  last_message: { text: string; kind: MessageKind; deleted: boolean; mine: boolean; created_at: string } | null;
  unread: number;
};

export type MessageKind = 'text' | 'photo' | 'voice' | 'video';

export type MessageMedia = {
  url: string;
  mime: string;
  bytes: number;
  duration_ms: number | null;
  width: number | null;
  height: number | null;
};

export type Message = {
  id: number;
  mine: boolean;
  kind: MessageKind;
  text: string;
  media: MessageMedia | null;
  /** Video più vecchio di 5 giorni: il file non c'è più */
  media_expired?: boolean;
  /** Per i video: quando verranno cancellati */
  expires_at?: string | null;
  edited: boolean;
  deleted: boolean;
  /** Fino a quando si può modificare (solo i propri messaggi), altrimenti null */
  editable_until: string | null;
  created_at: string;
};

export type MessagesPage = {
  match: { id: number; user: MiniUser };
  messages: Message[];
  /** Messaggi già scaricati e poi modificati o eliminati (con since) */
  changes: Message[];
  has_more: boolean;
  server_time: string;
};

/** File da allegare: sul telefono un uri locale; nel browser (solo prove) un Blob */
export type Attachment = { uri: string; name: string; type: string; blob?: Blob };

export type Filters = {
  age_min?: number;
  age_max?: number;
  country?: string;
  city?: string;
  max_km?: number;
  languages?: string[];
  interests?: string[];
  preferences?: string[];
  looking_for?: string[];
};

export function filtersQuery(f: Filters): string {
  const p: string[] = [];
  const add = (k: string, v: string | number | undefined) => {
    if (v !== undefined && v !== '') p.push(`${k}=${encodeURIComponent(String(v))}`);
  };
  add('age_min', f.age_min);
  add('age_max', f.age_max);
  add('country', f.country);
  add('city', f.city?.trim());
  add('max_km', f.max_km);
  for (const k of ['languages', 'interests', 'preferences', 'looking_for'] as const) {
    const v = f[k];
    if (v && v.length) add(k, v.join(','));
  }
  return p.length ? `?${p.join('&')}` : '';
}

export type ReportBody = {
  user_id?: number;
  reason: string;
  note?: string;
  message_id?: number;
  photo_id?: number;
  post_id?: number;
  comment_id?: number;
  group_id?: number;
  event_id?: number;
  block?: boolean;
};

/** Persone bloccate o segnalate in questa sessione: Scopri le toglie subito, senza aspettare il server */
export const hiddenUsers = new Set<number>();

export const social = {
  discover: (f: Filters) => api<{ profiles: PublicProfile[]; likes: LikesInfo }>(`/discover${filtersQuery(f)}`),
  user: (id: number) => api<PublicProfile>(`/users/${id}`),
  rate: (userId: number, action: 'like' | 'pass') =>
    api<{ matched: boolean; match: { id: number; user: MiniUser } | null; likes: LikesInfo }>('/likes', {
      method: 'POST',
      body: { user_id: userId, action },
    }),
  likesSummary: () => api<{ likes: LikesInfo; received_pending: number }>('/likes/summary'),
  matches: () => api<{ matches: MatchItem[] }>('/matches'),
  unmatch: (matchId: number) => api<{ ok: true }>(`/matches/${matchId}`, { method: 'DELETE' }),
  messages: (matchId: number, opts: { after?: number; before?: number; since?: string } = {}) => {
    const q = opts.after
      ? `?after=${opts.after}${opts.since ? `&since=${encodeURIComponent(opts.since)}` : ''}`
      : opts.before
        ? `?before=${opts.before}`
        : '';
    return api<MessagesPage>(`/matches/${matchId}/messages${q}`);
  },
  send: (matchId: number, text: string) =>
    api<{ message: Message }>(`/matches/${matchId}/messages`, { method: 'POST', body: { text } }),
  sendMedia: (matchId: number, kind: Exclude<MessageKind, 'text'>, file: Attachment, opts: { caption?: string; durationMs?: number } = {}) => {
    const form = new FormData();
    form.append('kind', kind);
    if (opts.caption) form.append('caption', opts.caption);
    if (opts.durationMs != null) form.append('duration_ms', String(Math.round(opts.durationMs)));
    // Sul telefono il fetch di Expo vuole un File di expo-file-system; nel browser un Blob
    if (Platform.OS === 'web' && file.blob) form.append('file', file.blob, file.name);
    else form.append('file', new File(file.uri) as unknown as Blob);
    return api<{ message: Message }>(`/matches/${matchId}/media`, { method: 'POST', form });
  },
  editMessage: (id: number, text: string) => api<{ message: Message }>(`/messages/${id}`, { method: 'PUT', body: { text } }),
  deleteMessage: (id: number, scope: 'me' | 'all') => api<{ ok: true }>(`/messages/${id}?for=${scope}`, { method: 'DELETE' }),
  block: (userId: number) =>
    api<{ ok: true }>('/blocks', { method: 'POST', body: { user_id: userId } }).then((r) => {
      hiddenUsers.add(userId);
      return r;
    }),
  blocked: () => api<{ blocked: { user_id: number; display_name: string | null; blocked_at: string }[] }>('/blocks'),
  unblock: (userId: number) => api<{ ok: true }>(`/blocks/${userId}`, { method: 'DELETE' }),
  report: (body: ReportBody) =>
    api<{ ok: true }>('/reports', { method: 'POST', body }).then((r) => {
      // Profili e messaggi: la persona sparisce subito da Scopri; contenuti della Community: solo se bloccata
      if (body.user_id && (body.block || (!body.post_id && !body.comment_id))) hiddenUsers.add(body.user_id);
      return r;
    }),
};

/** Ora del messaggio: solo l'orario se è di oggi, altrimenti anche il giorno */
export function messageTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  if (d.toDateString() === now.toDateString()) return `${hh}:${mm}`;
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${hh}:${mm}`;
}
