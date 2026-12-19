import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth';
import { ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/i18n';
import { Button, ErrorBanner, Field, Screen, Title } from '../../components/ui';

export default function Login() {
  const router = useRouter();
  const { t } = useTranslation();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notVerified, setNotVerified] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    setError(null);
    setNotVerified(false);
    try {
      await signIn(email.trim(), password);
      // il cambio di sezione lo fa _layout.tsx
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'generic';
      setNotVerified(code === 'email_not_verified');
      setError(errorMessage(code));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <Title>{t('login.title')}</Title>
      <ErrorBanner message={error} />
      {notVerified ? (
        <Button
          title={t('login.resend')}
          variant="secondary"
          onPress={() => router.push({ pathname: '/check-email', params: { email: email.trim(), resend: '1' } })}
        />
      ) : null}
      <Field label={t('login.email')} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" />
      <Field label={t('login.password')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" textContentType="password" />
      <Button title={t('login.submit')} onPress={submit} loading={loading} disabled={!email || !password} />
      <Button title={t('login.forgot')} onPress={() => router.push('/forgot-password')} variant="ghost" />
      <Button title={t('login.noAccount')} onPress={() => router.replace('/register')} variant="ghost" />
    </Screen>
  );
}
