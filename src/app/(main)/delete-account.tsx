import React, { useLayoutEffect, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/i18n';
import { Body, Button, Checkbox, ErrorBanner, Field, SectionLabel } from '../../components/ui';
import { space } from '../../theme';

/**
 * Eliminazione dell'account, anche come conseguenza della revoca del consenso ai dati particolari
 * (mode=consent): senza quei dati UNBOUND non può funzionare.
 */
export default function DeleteAccount() {
  const { t } = useTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const { signOut } = useAuth();
  const consent = useLocalSearchParams<{ mode?: string }>().mode === 'consent';
  const [password, setPassword] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({ title: consent ? t('deleteAccount.consentTitle') : t('deleteAccount.title') });
  }, [navigation, consent, t]);

  const submit = async () => {
    setError(null);
    setPwError(null);
    if (!understood) {
      setError(t('deleteAccount.confirmFirst'));
      return;
    }
    if (!password) {
      setPwError(t('fieldErrors.required'));
      return;
    }
    setBusy(true);
    try {
      await api('/me/delete', { method: 'POST', body: { password, reason: consent ? 'consent_withdrawn' : 'user_request' } });
      Alert.alert(t('deleteAccount.doneTitle'), t('deleteAccount.doneBody'));
      await signOut({ local: true });
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'generic';
      if (code === 'invalid_password') setPwError(errorMessage(code));
      else setError(errorMessage(code));
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space.l, paddingBottom: space.xl * 2 }} keyboardShouldPersistTaps="handled">
      {consent ? (
        <>
          <Body>{t('deleteAccount.consentIntro')}</Body>
          <View style={{ height: space.s }} />
          <Body muted>{t('deleteAccount.consentAlternative')}</Body>
          <Button title={t('home.editProfile')} variant="ghost" onPress={() => router.replace('/edit-profile')} />
        </>
      ) : (
        <Body>{t('deleteAccount.intro')}</Body>
      )}
      <SectionLabel>{t('deleteAccount.whatTitle')}</SectionLabel>
      <Body muted>{t('deleteAccount.what')}</Body>
      <View style={{ height: space.s }} />
      <Body muted>{t('deleteAccount.exportFirst')}</Body>
      <View style={{ height: space.l }} />
      <Field
        label={t('deleteAccount.password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        error={pwError}
      />
      <Checkbox checked={understood} onChange={setUnderstood}>{t('deleteAccount.understood')}</Checkbox>
      <ErrorBanner message={error} />
      <Button title={consent ? t('deleteAccount.consentSubmit') : t('deleteAccount.submit')} onPress={submit} loading={busy} variant="danger" />
      <Button title={t('common.cancel')} onPress={() => router.back()} variant="ghost" />
    </ScrollView>
  );
}
