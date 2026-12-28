import React, { useState } from 'react';
import { Alert, Linking, Platform, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth';
import { shareLocation, stopSharingLocation } from '../../lib/location';
import { api, ApiError } from '../../lib/api';
import { errorMessage, legalUrl } from '../../lib/i18n';
import { PRIVACY_URL, TERMS_URL } from '../../config';
import { Body, Button, Chips, ErrorBanner, SectionLabel, SuccessBanner } from '../../components/ui';
import { space } from '../../theme';

export default function Settings() {
  const { t } = useTranslation();
  const router = useRouter();
  const { me, setMe, signOut, changeLanguage } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [locBusy, setLocBusy] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const requestExport = () =>
    Alert.alert(t('privacy.exportTitle'), t('privacy.exportBody', { email: me?.email ?? '' }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('privacy.exportSend'),
        onPress: async () => {
          setError(null);
          setNotice(null);
          setExportBusy(true);
          try {
            const r = await api<{ ok: true; email: string }>('/me/export', { method: 'POST', body: {} });
            setNotice(t('privacy.exportSent', { email: r.email }));
          } catch (e) {
            setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
          } finally {
            setExportBusy(false);
          }
        },
      },
    ]);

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
      <SuccessBanner message={notice} />
      <SectionLabel>{t('settings.language')}</SectionLabel>
      <Chips
        items={[
          { code: 'it', label: 'Italiano' },
          { code: 'es', label: 'Español' },
        ]}
        selected={[me?.language ?? 'it']}
        onToggle={setLang}
      />
      <SectionLabel>{t('notifications.title')}</SectionLabel>
      <Button title={t('notifications.manage')} onPress={() => router.push('/notification-settings')} variant="secondary" />
      <SectionLabel>{t('location.title')}</SectionLabel>
      <Body muted>{me?.location_shared ? t('location.on') : t('location.off')}</Body>
      <Button
        title={me?.location_shared ? t('location.stop') : t('location.share')}
        onPress={toggleLocation}
        loading={locBusy}
        variant="secondary"
      />
      <SectionLabel hint={Platform.OS === 'web' ? t('linked.webHint') : t('linked.hint')}>{t('linked.title')}</SectionLabel>
      <Button title={Platform.OS === 'web' ? t('linked.manageWeb') : t('linked.manage')} onPress={() => router.push('/linked-devices')} variant="secondary" />
      <SectionLabel>{t('blocked.title')}</SectionLabel>
      <Button title={t('blocked.manage')} onPress={() => router.push('/blocked')} variant="secondary" />
      <SectionLabel hint={t('privacy.hint')}>{t('privacy.title')}</SectionLabel>
      <Button title={t('privacy.policy')} onPress={() => Linking.openURL(legalUrl(PRIVACY_URL))} variant="secondary" />
      <Button title={t('privacy.terms')} onPress={() => Linking.openURL(legalUrl(TERMS_URL))} variant="secondary" />
      <Button title={t('privacy.export')} onPress={requestExport} loading={exportBusy} variant="secondary" />
      <Button title={t('privacy.revoke')} onPress={() => router.push({ pathname: '/delete-account', params: { mode: 'consent' } })} variant="ghost" />
      <SectionLabel>{t('settings.email')}</SectionLabel>
      <Body>{me?.email}</Body>
      <SectionLabel>{t('settings.account')}</SectionLabel>
      <Button title={t('settings.logout')} onPress={confirmLogout} variant="secondary" />
      <Button title={t('deleteAccount.title')} onPress={() => router.push('/delete-account')} variant="danger" />
    </ScrollView>
  );
}
