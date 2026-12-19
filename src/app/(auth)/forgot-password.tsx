import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/i18n';
import { Body, Button, ErrorBanner, Field, Screen, SuccessBanner, Title } from '../../components/ui';

export default function ForgotPassword() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    setError(null);
    try {
      await api('/auth/forgot-password', { method: 'POST', auth: false, body: { email: email.trim() } });
      setSent(true);
    } catch (e) {
      setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <Title>{t('forgot.title')}</Title>
      <Body muted>{t('forgot.body')}</Body>
      <ErrorBanner message={error} />
      <SuccessBanner message={sent ? t('forgot.sent') : null} />
      <Field label={t('login.email')} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <Button title={t('forgot.submit')} onPress={submit} loading={loading} disabled={!email} />
    </Screen>
  );
}
