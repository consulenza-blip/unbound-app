import { api } from './api';
import type { MiniUser } from './social';

export type GroupStatus = 'pending' | 'active' | 'rejected' | 'closed';

export type Group = {
  id: number;
  name: string;
  description: string | null;
  country: string | null;
  city: string | null;
  status: GroupStatus;
  members: number;
  posts: number;
  joined: boolean;
  proposed_by_me: boolean;
  review_note: string | null;
  created_at: string;
};

export type Post = {
  id: number;
  group_id: number;
  author: MiniUser | null;
  body: string;
  comments: number;
  mine: boolean;
  can_delete: boolean;
  created_at: string;
};

export type Comment = {
  id: number;
  author: MiniUser | null;
  body: string;
  mine: boolean;
  can_delete: boolean;
  created_at: string;
};

export type EventItem = {
  id: number;
  title: string;
  description: string | null;
  category: string;
  country: string;
  city: string;
  venue: string;
  starts_at: string;
  ends_at: string | null;
  organizer_name: string;
  cover_url: string | null;
  participants: number;
  capacity: number | null;
  spots_left: number | null;
  going: boolean;
  visible: boolean | null;
  status: 'active' | 'cancelled';
  past: boolean;
  can_edit: boolean;
  /** Solo nel dettaglio: null = elenco non visibile (chi non partecipa) */
  attendees?: MiniUser[] | null;
};

export type EventInput = {
  title: string;
  description: string;
  category: string;
  country: string;
  city: string;
  venue: string;
  starts_at: string;
  ends_at: string | null;
  capacity: number | null;
  organizer_name: string;
};

export type EventFilters = { country?: string; city?: string; category?: string; mine?: boolean };

function query(params: Record<string, string | undefined>): string {
  const p = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(v as string)}`);
  return p.length ? `?${p.join('&')}` : '';
}

export const community = {
  // Gruppi
  groups: (scope: 'mine' | 'all', q?: string) => api<{ groups: Group[] }>(`/groups${query({ scope, q: q?.trim() })}`),
  group: (id: number) => api<{ group: Group }>(`/groups/${id}`),
  propose: (body: { name: string; description: string; country: string; city: string }) =>
    api<{ group: Group }>('/groups', { method: 'POST', body }),
  join: (id: number) => api<{ group: Group }>(`/groups/${id}/join`, { method: 'POST', body: {} }),
  leave: (id: number) => api<{ ok: true }>(`/groups/${id}/join`, { method: 'DELETE' }),
  pending: () => api<{ groups: Group[] }>('/groups/pending'),
  review: (id: number, approve: boolean, note?: string) =>
    api<{ group: Group }>(`/groups/${id}/review`, { method: 'POST', body: { approve, note: note?.trim() || undefined } }),
  closeGroup: (id: number) => api<{ group: Group }>(`/groups/${id}`, { method: 'PUT', body: { status: 'closed' } }),

  // Discussioni e commenti
  posts: (groupId: number, before?: number) =>
    api<{ group: Group; posts: Post[]; has_more: boolean }>(`/groups/${groupId}/posts${before ? `?before=${before}` : ''}`),
  createPost: (groupId: number, body: string) => api<{ post: Post }>(`/groups/${groupId}/posts`, { method: 'POST', body: { body } }),
  post: (id: number) => api<{ post: Post; comments: Comment[] }>(`/posts/${id}`),
  deletePost: (id: number) => api<{ ok: true }>(`/posts/${id}`, { method: 'DELETE' }),
  comment: (postId: number, body: string) => api<{ comment: Comment }>(`/posts/${postId}/comments`, { method: 'POST', body: { body } }),
  deleteComment: (id: number) => api<{ ok: true }>(`/comments/${id}`, { method: 'DELETE' }),

  // Eventi
  events: (f: EventFilters) =>
    api<{ events: EventItem[] }>(`/events${query({ country: f.country, city: f.city?.trim(), category: f.category, mine: f.mine ? '1' : undefined })}`),
  event: (id: number) => api<{ event: EventItem }>(`/events/${id}`),
  createEvent: (body: EventInput) => api<{ event: EventItem }>('/events', { method: 'POST', body }),
  updateEvent: (id: number, body: Partial<EventInput>) => api<{ event: EventItem }>(`/events/${id}`, { method: 'PUT', body }),
  cancelEvent: (id: number) => api<{ ok: true }>(`/events/${id}/cancel`, { method: 'POST', body: {} }),
  uploadCover: (id: number, form: FormData) => api<{ event: EventItem }>(`/events/${id}/cover`, { method: 'POST', form }),
  rsvp: (id: number, visible: boolean) => api<{ event: EventItem }>(`/events/${id}/rsvp`, { method: 'POST', body: { visible } }),
  unrsvp: (id: number) => api<{ event: EventItem | null }>(`/events/${id}/rsvp`, { method: 'DELETE' }),
};

/** «sab 17 gen, 20:30» nella lingua dell'app, all'ora del telefono */
export function eventWhen(iso: string, lang: string): string {
  const d = new Date(iso);
  const day = d.toLocaleDateString(lang, { weekday: 'short', day: 'numeric', month: 'short' });
  const time = d.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });
  return `${day}, ${time}`;
}

/** Solo l'ora, per la fine dell'evento */
export function eventTime(iso: string, lang: string): string {
  return new Date(iso).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });
}

/** Giorno e mese brevi per il riquadro della data: { day: '17', month: 'GEN' } */
export function eventBadge(iso: string, lang: string): { day: string; month: string } {
  const d = new Date(iso);
  return {
    day: String(d.getDate()),
    month: d.toLocaleDateString(lang, { month: 'short' }).replace('.', '').toUpperCase(),
  };
}
