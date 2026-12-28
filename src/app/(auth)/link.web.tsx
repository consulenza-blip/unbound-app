import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Text, View } from 'react-native';
import QRCode from 'qrcode';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import type { LoginResponse } from '../../lib/types';
import { Body, Button, ErrorBanner, Logo, Screen, Title } from '../../components/ui';
import { colors, radius, space } from '../../theme';

const POLL_MS = 2000;
const MAX_CODES = 5; // dopo 5 codici scaduti (circa 10 minuti) si aspetta un clic

type Qr = { id: string; qr: string; poll: string; expires_in: number };
type Poll = { status: 'pending' | 'expired' } | ({ status: 'approved' } & LoginResponse);

/**
 * App web per computer: si entra inquadrando questo codice con l'app sul telefono,
 * come WhatsApp Web. Il codice dura 2 minuti e si rinnova da solo.
 */
export default function LinkWeb() {
  const { t } = useTranslation();
  const { signInWithTokens } = useAuth();
  const [image, setImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const current = useRef<Qr | null>(null);
  const codes = useRef(0);

  const newCode = useCallback(async () => {
    setError(null);
    setImage(null);
    try {
      const q = await api<Qr>('/auth/qr', { method: 'POST', body: {}, auth: false });
      current.current = q;
      codes.current += 1;
      setImage(await QRCode.toDataURL(q.qr, { width: 480, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0B0610', light: '#FFFFFF' } }));
    } catch {
      current.current = null;
      setError(t('web.qrError'));
    }
  }, [t]);

  useEffect(() => {
    newCode();
  }, [newCode]);

  useEffect(() => {
    if (paused) return undefined;
    const id = setInterval(async () => {
      const q = current.current;
      if (!q) return;
      try {
        const r = await api<Poll>('/auth/qr/poll', { method: 'POST', body: { id: q.id, poll: q.poll }, auth: false });
        if (r.status === 'approved') {
          current.current = null;
          await signInWithTokens(r); // _layout.tsx porta a Scopri
        } else if (r.status === 'expired') {
          current.current = null;
          if (codes.current >= MAX_CODES) setPaused(true);
          else newCode();
        }
      } catch {
        // rete assente per un momento: si riprova al giro dopo
      }
    }, POLL_MS);
    return () => clearInterval(id);
  }, [paused, newCode, signInWithTokens]);

  return (
    <Screen>
      <Logo size={90} />
      <Title>{t('web.title')}</Title>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.l, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 264, height: 264, borderRadius: radius.m, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
          {paused ? (
            <Button title={t('web.reload')} onPress={() => { codes.current = 0; setPaused(false); newCode(); }} />
          ) : image ? (
            <Image source={{ uri: image }} style={{ width: 240, height: 240 }} accessibilityLabel={t('web.qrLabel')} />
          ) : (
            <ActivityIndicator color={colors.magenta} />
          )}
        </View>
        <View style={{ maxWidth: 320, gap: space.s }}>
          {[t('web.step1'), t('web.step2'), t('web.step3')].map((s, i) => (
            <Text key={i} style={{ color: colors.text, fontSize: 16, lineHeight: 23 }}>
              <Text style={{ color: colors.magenta, fontWeight: '800' }}>{i + 1}. </Text>
              {s}
            </Text>
          ))}
        </View>
      </View>
      <ErrorBanner message={error} />
      {error ? <Button title={t('common.retry')} onPress={newCode} /> : null}
      <Body muted>{t('web.note')}</Body>
    </Screen>
  );
}
