import React from 'react';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth';
import ProfileForm from '../../components/ProfileForm';
import { Body, Button, Loading, Screen, Title } from '../../components/ui';

/** Onboarding, passo 1 di 2: dati del profilo */
export default function SetupProfile() {
  const router = useRouter();
  const { t } = useTranslation();
  const { me, setMe, signOut } = useAuth();
  if (!me) return <Loading />;

  return (
    <Screen>
      <Body muted>{t('onboarding.step', { n: 1, total: 2 })}</Body>
      <Title>{t('onboarding.profileTitle')}</Title>
      <Body muted>{t('onboarding.profileIntro')}</Body>
      <ProfileForm
        me={me}
        submitLabel={t('common.continue')}
        onSaved={(updated) => {
          setMe(updated);
          router.push('/setup-photos');
        }}
      />
      <Button title={t('settings.logout')} onPress={signOut} variant="ghost" />
    </Screen>
  );
}
