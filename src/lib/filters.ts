import { useSyncExternalStore } from 'react';
import * as SecureStore from 'expo-secure-store';
import type { Filters } from './social';

/** Filtri di Scopri, salvati sul telefono */
const KEY = 'unbound_filters';
let filters: Filters = {};
let loaded = false;
const listeners = new Set<() => void>();

export async function loadFilters(): Promise<Filters> {
  if (!loaded) {
    try {
      const raw = await SecureStore.getItemAsync(KEY);
      filters = raw ? (JSON.parse(raw) as Filters) : {};
    } catch {
      filters = {};
    }
    loaded = true;
    listeners.forEach((l) => l());
  }
  return filters;
}

export async function saveFilters(f: Filters): Promise<void> {
  filters = f;
  loaded = true;
  listeners.forEach((l) => l());
  await SecureStore.setItemAsync(KEY, JSON.stringify(f));
}

/** Quanti filtri sono attivi (per il numerino sul pulsante) */
export function activeFilterCount(f: Filters): number {
  return Object.values(f).filter((v) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== '')).length;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useFilters(): Filters {
  return useSyncExternalStore(subscribe, () => filters);
}
