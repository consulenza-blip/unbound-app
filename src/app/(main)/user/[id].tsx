import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../../lib/api';
import { errorMessage } from '../../../lib/i18n';
import { dropMatch } from '../../../lib/matchesStore';
import { social, type PublicProfile } from '../../../lib/social';
import { ProfileView } from '../../../components/ProfileView';
import { Body, Button, ErrorBanner, Loading } from '../../../components/ui';
import { space } from '../../../theme';

/** Profilo di un'altra persona (aperto dalla chat) */
export default function UserProfile() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; matchId?: string }>();
  const userId = Number(params.id);
  const [p, setP] = useState<PublicProfile | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    social
      .user(userId)
      .then(setP)
      .catch((e) => {
        if (e instanceof ApiError && e.code === 'not_found') setMissing(true);
        else setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
      });
  }, [userId]);

  if (missing) {
    return (
      <View style={{ padding: space.l }}>
        <Body muted center>{t('userProfile.notAvailable')}</Body>
      </View>
    );
  }
  if (!p) return error ? <View style={{ padding: space.l }}><ErrorBanner message={error} /></View> : <Loading />;

  const block = () =>
    Alert.alert(t('safety.blockTitle', { name: p.display_name }), t('safety.blockBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('safety.block'),
        style: 'destructive',
        onPress: async () => {
          try {
            await social.block(p.id);
            if (p.match_id) dropMatch(p.match_id);
            router.dismissTo('/matches');
          } catch (e) {
            setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
          }
        },
      },
    ]);

  return (
    <ScrollView contentContainerStyle={{ padding: space.l, paddingBottom: space.xl * 2 }}>
      <ErrorBanner message={error} />
      <ProfileView p={p} />
      <View style={{ marginTop: space.xl }}>
        {p.match_id && !params.matchId ? <Button title={t('discover.writeMessage')} onPress={() => router.push(`/chat/${p.match_id}`)} /> : null}
        <Button
          title={t('safety.report')}
          variant="secondary"
          onPress={() => router.push({ pathname: '/report', params: { userId: String(p.id), name: p.display_name } })}
        />
        <Button title={t('safety.block')} variant="danger" onPress={block} />
      </View>
    </ScrollView>
  );
}
