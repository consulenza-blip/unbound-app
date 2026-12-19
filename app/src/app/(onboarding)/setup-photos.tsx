import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/i18n';
import type { Me } from '../../lib/types';
import PhotoManager from '../../components/PhotoManager';
import { Body, Button, ErrorBanner, Screen, Title } from '../../components/ui';

/** Onboarding, passo 2 di 2: foto (facoltative). «Continua» chiude l'onboarding. */
export default function SetupPhotos() {
  const { t } = useTranslation();
  const { setMe } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const finish = async () => {
    setLoading(true);
    setError(null);
    try {
      const updated = await api<Me>('/me/complete', { method: 'POST' });
      setMe(updated); // _layout.tsx porta alla home
    } catch (e) {
      setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <Body muted>{t('onboarding.step', { n: 2, total: 2 })}</Body>
      <Title>{t('photos.title')}</Title>
      <Body muted>{t('photos.intro')}</Body>
      <PhotoManager />
      <ErrorBanner message={error} />
      <Body muted>{t('photos.optionalNote')}</Body>
      <Button title={t('common.continue')} onPress={finish} loading={loading} />
    </Screen>
  );
}
