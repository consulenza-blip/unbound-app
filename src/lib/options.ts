import { useEffect, useState } from 'react';
import { api } from './api';
import type { Options } from './types';

let cache: Options | null = null;

/** Catalogo delle opzioni dal server (paesi, interessi, preferenze...), letto una volta sola */
export function useOptions(): { options: Options | null; error: string | null; retry: () => void } {
  const [options, setOptions] = useState<Options | null>(cache);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (cache) return;
    let alive = true;
    api<Options>('/options', { auth: false })
      .then((o) => {
        cache = o;
        if (alive) setOptions(o);
      })
      .catch((e) => alive && setError(e.code ?? 'generic'));
    return () => {
      alive = false;
    };
  }, [attempt]);

  return { options, error, retry: () => { setError(null); setAttempt((a) => a + 1); } };
}
