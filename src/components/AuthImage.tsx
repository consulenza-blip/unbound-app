import React, { useEffect, useState } from 'react';
import { Image, Platform, View, type ImageProps } from 'react-native';
import { authHeaders } from '../lib/api';

/**
 * Foto servite solo con l'accesso (profili, copertine degli eventi).
 * Sul telefono l'immagine si scarica con l'intestazione di accesso; nel browser (app web per computer)
 * le immagini non possono avere intestazioni: si scarica il file con fetch e si mostra da un indirizzo blob:.
 */
const webCache = new Map<string, Promise<string>>();

function webUri(url: string): Promise<string> {
  let p = webCache.get(url);
  if (!p) {
    p = fetch(url, { headers: authHeaders() })
      .then((r) => {
        if (!r.ok) throw new Error(`image_${r.status}`);
        return r.blob();
      })
      .then((b) => URL.createObjectURL(b))
      .catch((e) => {
        webCache.delete(url);
        throw e;
      });
    webCache.set(url, p);
  }
  return p;
}

export function AuthImage({ url, ...props }: Omit<ImageProps, 'source'> & { url: string }) {
  const [uri, setUri] = useState<string | null>(Platform.OS === 'web' ? null : url);
  useEffect(() => {
    if (Platform.OS !== 'web') {
      setUri(url);
      return undefined;
    }
    let alive = true;
    webUri(url)
      .then((u) => alive && setUri(u))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [url]);
  if (!uri) return <View style={props.style} />;
  return <Image {...props} source={Platform.OS === 'web' ? { uri } : { uri, headers: authHeaders() }} />;
}
