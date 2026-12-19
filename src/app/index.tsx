import React from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/auth';
import { Body, Button, Loading, Logo, Screen, Title } from '../components/ui';

/** Schermata d'avvio: caricamento, oppure avviso se manca la connessione */
export default function Index() {
  const { status, reload } = useAuth();
  const { t } = useTranslation();

  if (status !== 'offline') return <Loading />;

  return (
    <Screen>
      <Logo size={120} />
      <Title>{t('offline.title')}</Title>
      <Body>{t('offline.body')}</Body>
      <Button title={t('common.retry')} onPress={reload} />
    </Screen>
  );
}
