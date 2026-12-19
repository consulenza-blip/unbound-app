import React, { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/i18n';
import { Body, Button, ErrorBanner, Screen, SuccessBanner, Title } from '../../components/ui';

export default function CheckEmail() {
  const router = useRouter();
  const { t } = useTranslation();
  const { email = '', resend: resendNow } = useLocalSearchParams<{ email?: string; resend?: string }>();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const resend = async () => {
    setLoading(true);
    setError(null);
    try {
      await api('/auth/resend-verification', { method: 'POST', auth: false, body: { email } });
      setSent(true);
    } catch (e) {
      setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (resendNow === '1' && email) resend();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Screen>
      <Title>{t('checkEmail.title')}</Title>
      <Body>{t('checkEmail.body', { email })}</Body>
      <Body muted>{t('checkEmail.spam')}</Body>
      <ErrorBanner message={error} />
      <SuccessBanner message={sent ? t('checkEmail.resent') : null} />
      <Button title={t('login.submit')} onPress={() => router.replace('/login')} />
      <Button title={t('checkEmail.resend')} onPress={resend} loading={loading} variant="secondary" disabled={!email} />
    </Screen>
  );
}
