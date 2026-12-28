import { useSyncExternalStore } from 'react';
import { storage } from './storage';
import type { Filters } from './social';

/** Filtri di Scopri, salvati sul telefono */
const KEY = 'unbound_filters';
let filters: Filters = {};
let loaded = false;
const listeners = new Set<() => void>();

export async function loadFilters(): Promise<Filters> {
  if (!loaded) {
    try {
      const raw = await storage.getItemAsync(KEY);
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
  await storage.setItemAsync(KEY, JSON.stringify(f));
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
