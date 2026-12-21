import React, { useState } from 'react';
import { Alert, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth';
import { shareLocation, stopSharingLocation } from '../../lib/location';
import { ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/i18n';
import { Body, Button, Chips, ErrorBanner, SectionLabel } from '../../components/ui';
import { space } from '../../theme';

export default function Settings() {
  const { t } = useTranslation();
  const router = useRouter();
  const { me, setMe, signOut, changeLanguage } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [locBusy, setLocBusy] = useState(false);

  const toggleLocation = async () => {
    setError(null);
    setLocBusy(true);
    try {
      if (me?.location_shared) {
        setMe(await stopSharingLocation());
      } else {
        const r = await shareLocation();
        if (r.ok) setMe(r.me);
        else setError(t(r.reason === 'denied' ? 'location.denied' : 'location.unavailable'));
      }
    } catch (e) {
      setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
    } finally {
      setLocBusy(false);
    }
  };

  const setLang = async (code: string) => {
    setError(null);
    try {
      await changeLanguage(code === 'es' ? 'es' : 'it');
    } catch (e) {
      setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
    }
  };

  const confirmLogout = () =>
    Alert.alert(t('settings.logout'), t('settings.logoutConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('settings.logout'), style: 'destructive', onPress: signOut },
    ]);

  return (
    <ScrollView contentContainerStyle={{ padding: space.l, paddingBottom: space.xl * 2 }}>
      <ErrorBanner message={error} />
      <SectionLabel>{t('settings.language')}</SectionLabel>
      <Chips
        items={[
          { code: 'it', label: 'Italiano' },
          { code: 'es', label: 'Español' },
        ]}
        selected={[me?.language ?? 'it']}
        onToggle={setLang}
      />
      <SectionLabel>{t('location.title')}</SectionLabel>
      <Body muted>{me?.location_shared ? t('location.on') : t('location.off')}</Body>
      <Button
        title={me?.location_shared ? t('location.stop') : t('location.share')}
        onPress={toggleLocation}
        loading={locBusy}
        variant="secondary"
      />
      <SectionLabel>{t('blocked.title')}</SectionLabel>
      <Button title={t('blocked.manage')} onPress={() => router.push('/blocked')} variant="secondary" />
      <SectionLabel>{t('settings.email')}</SectionLabel>
      <Body>{me?.email}</Body>
      <SectionLabel>{t('settings.account')}</SectionLabel>
      <Button title={t('settings.logout')} onPress={confirmLogout} variant="danger" />
    </ScrollView>
  );
}
