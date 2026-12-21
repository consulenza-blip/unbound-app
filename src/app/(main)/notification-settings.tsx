import React, { useEffect, useState } from 'react';
import { Linking, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/i18n';
import { notificationSettings, pushPermissionDenied, pushSupported, registerPush, type NotificationSettings } from '../../lib/notifications';
import { Body, Button, Checkbox, ErrorBanner, Loading, SectionLabel } from '../../components/ui';
import { space } from '../../theme';

const KEYS: (keyof NotificationSettings)[] = ['matches', 'messages', 'community', 'events'];

export default function NotificationSettingsScreen() {
  const { t } = useTranslation();
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    notificationSettings
      .get()
      .then((r) => setSettings(r.settings))
      .catch((e) => setError(errorMessage(e instanceof ApiError ? e.code : 'generic')));
    pushPermissionDenied().then(setDenied);
  }, []);

  const toggle = async (key: keyof NotificationSettings, value: boolean) => {
    if (!settings) return;
    const previous = settings;
    setSettings({ ...settings, [key]: value });
    setError(null);
    try {
      setSettings((await notificationSettings.save({ [key]: value })).settings);
    } catch (e) {
      setSettings(previous);
      setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
    }
  };

  const retryPermission = async () => {
    const r = await registerPush();
    if (r === 'denied') Linking.openSettings();
    setDenied(await pushPermissionDenied());
  };

  if (!settings && !error) return <Loading />;

  return (
    <ScrollView contentContainerStyle={{ padding: space.l, paddingBottom: space.xl * 2 }}>
      <Body muted>{t('notifications.settingsIntro')}</Body>
      <ErrorBanner message={error} />
      {!pushSupported ? (
        <View style={{ marginTop: space.m }}>
          <Body muted>{t('notifications.unsupported')}</Body>
        </View>
      ) : null}
      {denied ? (
        <>
          <ErrorBanner message={t('notifications.denied')} />
          <Button title={t('notifications.openSettings')} variant="secondary" onPress={retryPermission} />
        </>
      ) : null}
      <SectionLabel>{t('notifications.categories')}</SectionLabel>
      {settings
        ? KEYS.map((k) => (
            <Checkbox key={k} checked={settings[k]} onChange={(v) => toggle(k, v)}>
              {t(`notifications.cat.${k}`)}
            </Checkbox>
          ))
        : null}
      <Body muted>{t('notifications.privacyNote')}</Body>
    </ScrollView>
  );
}
