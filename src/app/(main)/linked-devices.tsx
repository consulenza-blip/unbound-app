import React, { useCallback, useState } from 'react';
import { Alert, Platform, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { errorMessage } from '../../lib/i18n';
import { Body, Button, ErrorBanner, Loading } from '../../components/ui';
import { colors, radius, space } from '../../theme';

type WebSession = { id: number; label: string; created_at: string; last_used_at: string; current: boolean };

function when(iso: string, lang: string): string {
  return new Date(iso).toLocaleString(lang === 'es' ? 'es-ES' : 'it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Computer collegati con il QR (come WhatsApp Web): elenco, scollegamento e, dal telefono, «Collega un computer» */
export default function LinkedDevices() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { signOut } = useAuth();
  const [list, setList] = useState<WebSession[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isWeb = Platform.OS === 'web';

  const load = useCallback(() => {
    api<{ sessions: WebSession[] }>('/me/sessions')
      .then((r) => setList(r.sessions))
      .catch((e) => {
        setList([]);
        setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
      });
  }, []);
  useFocusEffect(load);

  const unlink = (s: WebSession) =>
    Alert.alert(t('linked.unlinkTitle'), s.label, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('linked.unlink'),
        style: 'destructive',
        onPress: async () => {
          try {
            await api(`/me/sessions/${s.id}`, { method: 'DELETE' });
            if (s.current) await signOut({ local: true });
            else load();
          } catch (e) {
            setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
          }
        },
      },
    ]);

  if (list === null) return <Loading />;

  return (
    <ScrollView contentContainerStyle={{ padding: space.l, gap: space.m, paddingBottom: space.xl * 2 }}>
      <Body muted>{isWeb ? t('linked.webIntro') : t('linked.intro')}</Body>
      {!isWeb ? <Button title={t('linked.scan')} onPress={() => router.push('/scan-qr')} /> : null}
      <ErrorBanner message={error} />
      {list.length === 0 ? <Body muted>{t('linked.none')}</Body> : null}
      {list.map((s) => (
        <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.m, borderRadius: radius.m, backgroundColor: colors.surface }}>
          <Ionicons name="desktop-outline" size={28} color={colors.lilac} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700' }}>
              {s.label}
              {s.current ? ` · ${t('linked.thisOne')}` : ''}
            </Text>
            <Text style={{ color: colors.textMuted, marginTop: 2 }}>{t('linked.lastUsed', { when: when(s.last_used_at, i18n.language) })}</Text>
          </View>
          <Button title={t('linked.unlink')} onPress={() => unlink(s)} variant="ghost" />
        </View>
      ))}
      <Body muted>{t('linked.expiry')}</Body>
    </ScrollView>
  );
}
