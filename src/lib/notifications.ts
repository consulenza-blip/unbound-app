import { useEffect, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { useRouter } from 'expo-router';
import i18n from './i18n';
import { api, ApiError } from './api';
import { refreshMatches } from './matchesStore';

// ---------- Elenco delle notifiche nell'app (campanella) ----------

export type AppNotification = {
  id: number;
  type: string;
  data: Record<string, string | number | null>;
  read: boolean;
  created_at: string;
};

export type NotificationSettings = { matches: boolean; messages: boolean; community: boolean; events: boolean };

type State = { items: AppNotification[] | null; unread: number; error: string | null; loading: boolean };

const POLL_MS = 60_000;
let state: State = { items: null, unread: 0, error: null, loading: false };
const listeners = new Set<() => void>();
let inFlight: Promise<void> | null = null;

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function refreshNotifications(): Promise<void> {
  if (!inFlight) {
    set({ loading: true });
    inFlight = api<{ notifications: AppNotification[]; unread: number }>('/notifications')
      .then((r) => set({ items: r.notifications, unread: r.unread, error: null }))
      .catch((e) => set({ error: e instanceof ApiError ? e.code : 'generic' }))
      .finally(() => {
        set({ loading: false });
        inFlight = null;
      });
  }
  return inFlight;
}

/** Segna tutto come letto (all'apertura dell'elenco) */
export async function markAllNotificationsRead(): Promise<void> {
  if (state.unread === 0) return;
  set({ unread: 0, items: state.items?.map((n) => ({ ...n, read: true })) ?? null });
  try {
    await api('/notifications/read', { method: 'POST', body: { all: true } });
  } catch {
    // al prossimo aggiornamento il numero torna giusto
  }
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useNotifications(): State {
  return useSyncExternalStore(subscribe, () => state);
}

/** Da montare una sola volta (nelle schede): aggiorna il numero sulla campanella con l'app in primo piano */
export function useNotificationsPolling(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return undefined;
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (timer) return;
      refreshNotifications();
      timer = setInterval(refreshNotifications, POLL_MS);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    start();
    const sub = AppState.addEventListener('change', (s) => (s === 'active' ? start() : stop()));
    return () => {
      stop();
      sub.remove();
      state = { items: null, unread: 0, error: null, loading: false }; // uscita dall'account
    };
  }, [enabled]);
}

const SAFE_PATH = /^\/(chat|group|post|event)\/\d+$|^\/groups-review$/;

/** Schermata da aprire per una notifica dell'elenco */
export function notificationPath(n: Pick<AppNotification, 'type' | 'data'>): string | null {
  const d = n.data;
  switch (n.type) {
    case 'match_new':
      return d.match_id ? `/chat/${d.match_id}` : null;
    case 'group_pending':
      return '/groups-review';
    case 'group_approved':
    case 'group_rejected':
      return d.group_id ? `/group/${d.group_id}` : null;
    case 'comment_new':
      return d.post_id ? `/post/${d.post_id}` : null;
    case 'event_new':
    case 'event_changed':
    case 'event_cancelled':
    case 'event_reminder':
      return d.event_id ? `/event/${d.event_id}` : null;
    default:
      return null;
  }
}

export const notificationSettings = {
  get: () => api<{ settings: NotificationSettings }>('/me/notification-settings'),
  save: (s: Partial<NotificationSettings>) => api<{ settings: NotificationSettings }>('/me/notification-settings', { method: 'PUT', body: s }),
};

// ---------- Notifiche push ----------

const PUSH_KEY = 'unbound_push_token';

/**
 * Le push funzionano solo nell'APK (o in una development build): non nel browser e non in Expo Go,
 * che dall'SDK 53 non le riceve più su Android.
 */
export const pushSupported = Platform.OS !== 'web' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

if (pushSupported) {
  // Con l'app aperta la notifica si vede comunque in alto
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

export type PushStatus = 'ok' | 'denied' | 'unsupported' | 'error';

/** Chiede il permesso (se serve), prende il token del telefono e lo manda al server */
export async function registerPush(): Promise<PushStatus> {
  if (!pushSupported) return 'unsupported';
  try {
    if (Platform.OS === 'android') {
      // Su Android 13+ la richiesta di permesso compare solo dopo aver creato un canale
      await Notifications.setNotificationChannelAsync('default', {
        name: i18n.t('notifications.channel'),
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return 'denied';
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) return 'unsupported';
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api('/push/token', { method: 'POST', body: { token, platform: Platform.OS === 'ios' ? 'ios' : 'android' } });
    await SecureStore.setItemAsync(PUSH_KEY, token);
    return 'ok';
  } catch {
    return 'error';
  }
}

/** All'uscita dall'account il telefono smette di ricevere le notifiche di quell'account */
export async function unregisterPush(): Promise<void> {
  const token = await SecureStore.getItemAsync(PUSH_KEY);
  if (!token) return;
  try {
    await api('/push/token/remove', { method: 'POST', body: { token } });
  } catch {
    // il server lo toglie comunque quando il telefono passa a un altro account
  }
  await SecureStore.deleteItemAsync(PUSH_KEY);
}

export async function pushPermissionDenied(): Promise<boolean> {
  if (!pushSupported) return false;
  const { status } = await Notifications.getPermissionsAsync();
  return status === 'denied';
}

const handled = new Set<string>();

/**
 * Da montare una sola volta dopo l'accesso: registra il telefono, apre la schermata giusta
 * quando si tocca una notifica e aggiorna campanella e match quando ne arriva una.
 */
export function usePushNotifications(enabled: boolean) {
  const router = useRouter();
  useEffect(() => {
    if (!enabled || !pushSupported) return undefined;
    registerPush();

    const open = (r: Notifications.NotificationResponse | null) => {
      if (!r) return;
      const id = r.notification.request.identifier;
      if (handled.has(id)) return;
      handled.add(id);
      const path = r.notification.request.content.data?.path;
      if (typeof path === 'string' && SAFE_PATH.test(path)) router.push(path as never);
    };
    open(Notifications.getLastNotificationResponse()); // app aperta toccando una notifica
    const tap = Notifications.addNotificationResponseReceivedListener(open);
    const received = Notifications.addNotificationReceivedListener(() => {
      refreshNotifications();
      refreshMatches();
    });
    return () => {
      tap.remove();
      received.remove();
    };
  }, [enabled, router]);
}
