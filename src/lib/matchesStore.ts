import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { ApiError } from './api';
import { social, type MatchItem } from './social';

/**
 * Elenco dei match condiviso tra le schermate (scheda Match e numero sul badge).
 * Si aggiorna ogni 30 secondi solo mentre l'app è aperta: niente notifiche push in questa fase.
 */
type State = { matches: MatchItem[] | null; error: string | null; loading: boolean };

const LIST_POLL_MS = 30_000;
let state: State = { matches: null, error: null, loading: false };
const listeners = new Set<() => void>();
let inFlight: Promise<void> | null = null;

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function refreshMatches(): Promise<void> {
  if (!inFlight) {
    set({ loading: true });
    inFlight = social
      .matches()
      .then((r) => set({ matches: r.matches, error: null }))
      .catch((e) => set({ error: e instanceof ApiError ? e.code : 'generic' }))
      .finally(() => {
        set({ loading: false });
        inFlight = null;
      });
  }
  return inFlight;
}

/** Toglie subito un match dall'elenco (annullato o bloccato), prima del prossimo aggiornamento */
export function dropMatch(matchId: number) {
  if (state.matches) set({ matches: state.matches.filter((m) => m.id !== matchId) });
}

/** Segna come letti i messaggi di un match mentre la chat è aperta */
export function markMatchRead(matchId: number) {
  if (state.matches?.some((m) => m.id === matchId && m.unread > 0)) {
    set({ matches: state.matches.map((m) => (m.id === matchId ? { ...m, unread: 0 } : m)) });
  }
}

export function clearMatches() {
  set({ matches: null, error: null, loading: false });
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useMatches(): State {
  return useSyncExternalStore(subscribe, () => state);
}

/** Da montare una sola volta nelle schede: aggiorna l'elenco a intervalli, solo con l'app in primo piano */
export function useMatchesPolling(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return undefined;
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (timer) return;
      refreshMatches();
      timer = setInterval(refreshMatches, LIST_POLL_MS);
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
      clearMatches(); // uscita dall'account: niente dati della sessione precedente
    };
  }, [enabled]);
}
