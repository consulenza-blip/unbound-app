import React, { useState } from 'react';
import { Linking, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../../lib/api';
import { currentLanguage, errorMessage, legalUrl } from '../../lib/i18n';
import { ageFromIso, formatDateInput, toIsoDate } from '../../lib/dates';
import { PRIVACY_URL, TERMS_URL } from '../../config';
import { Body, Button, Checkbox, ErrorBanner, Field, Screen, Title } from '../../components/ui';
import { colors } from '../../theme';

export default function Register() {
  const router = useRouter();
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [birth, setBirth] = useState('');
  const [adult, setAdult] = useState(false);
  const [terms, setTerms] = useState(false);
  const [sensitive, setSensitive] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const fe = (k: string) => (errors[k] ? t(`fieldErrors.${errors[k]}`, { defaultValue: t('fieldErrors.invalid') }) : null);

  const submit = async () => {
    const local: Record<string, string> = {};
    const iso = toIsoDate(birth);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) local.email = 'invalid';
    if (password.length < 8 || !/\d/.test(password) || !/[A-Za-zÀ-ÿ]/.test(password)) local.password = 'weak';
    if (!iso) local.birth_date = 'invalid';
    else if (ageFromIso(iso) < 18) local.birth_date = 'underage';
    if (!adult) local.confirm_adult = 'required';
    if (!terms) local.accept_terms = 'required';
    if (!sensitive) local.sensitive_consent = 'required';
    setErrors(local);
    if (Object.keys(local).length) {
      setBanner(errorMessage('invalid_input'));
      return;
    }

    setLoading(true);
    setBanner(null);
    try {
      await api('/auth/register', {
        method: 'POST',
        auth: false,
        body: {
          email: email.trim(),
          password,
          birth_date: iso,
          language: currentLanguage(),
          confirm_adult: adult,
          accept_terms: terms,
          accept_privacy: terms,
          sensitive_consent: sensitive,
        },
      });
      router.replace({ pathname: '/check-email', params: { email: email.trim() } });
    } catch (e) {
      if (e instanceof ApiError) {
        setErrors(e.fields);
        setBanner(errorMessage(e.code));
      }
    } finally {
      setLoading(false);
    }
  };

  const link = (label: string, url: string) => (
    <Text style={{ color: colors.pink, textDecorationLine: 'underline' }} onPress={() => Linking.openURL(legalUrl(url))}>
      {label}
    </Text>
  );

  return (
    <Screen>
      <Title>{t('register.title')}</Title>
      <ErrorBanner message={banner} />
      <Field label={t('register.email')} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" error={fe('email')} />
      <Field label={t('register.password')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" hint={t('register.passwordHint')} error={fe('password')} />
      <Field
        label={t('register.birthDate')}
        value={birth}
        onChangeText={(v) => setBirth(formatDateInput(v))}
        placeholder={t('register.birthDatePlaceholder')}
        keyboardType="number-pad"
        maxLength={10}
        hint={t('register.birthDateHint')}
        error={fe('birth_date')}
      />

      <Checkbox checked={adult} onChange={setAdult} error={fe('confirm_adult')}>
        {t('register.adult')}
      </Checkbox>
      <Checkbox checked={terms} onChange={setTerms} error={fe('accept_terms')}>
        <Text style={{ color: colors.text, lineHeight: 22 }}>
          {t('register.termsPrefix')} {link(t('register.termsLink'), TERMS_URL)} {t('register.and')} {link(t('register.privacyLink'), PRIVACY_URL)}
        </Text>
      </Checkbox>
      <Checkbox checked={sensitive} onChange={setSensitive} error={fe('sensitive_consent')}>
        {t('register.sensitive')}
      </Checkbox>
      <Body muted>{t('register.ageNote')}</Body>

      <Button title={t('register.submit')} onPress={submit} loading={loading} />
      <Button title={t('register.haveAccount')} onPress={() => router.replace('/login')} variant="ghost" />
    </Screen>
  );
}
