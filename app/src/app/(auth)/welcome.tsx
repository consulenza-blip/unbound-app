import React from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { currentLanguage, setAppLanguage } from '../../lib/i18n';
import { Body, Button, Chips, Logo, Screen } from '../../components/ui';
import { colors, space } from '../../theme';

export default function Welcome() {
  const router = useRouter();
  const { t } = useTranslation();

  return (
    <Screen>
      <View style={{ marginTop: space.xl }}>
        <Logo size={220} />
      </View>
      <Text style={{ color: colors.lilac, textAlign: 'center', letterSpacing: 4, marginTop: space.l, fontWeight: '600' }}>
        LOVE BEYOND LABELS
      </Text>
      <View style={{ marginVertical: space.l }}>
        <Body center>{t('welcome.tagline')}</Body>
      </View>

      <Text style={{ color: colors.lilac, fontWeight: '600', marginBottom: space.s }}>{t('welcome.chooseLanguage')}</Text>
      <Chips
        items={[
          { code: 'it', label: 'Italiano' },
          { code: 'es', label: 'Español' },
        ]}
        selected={[currentLanguage()]}
        onToggle={(c) => setAppLanguage(c === 'es' ? 'es' : 'it')}
      />

      <View style={{ marginTop: space.xl }}>
        <Button title={t('welcome.register')} onPress={() => router.push('/register')} />
        <Button title={t('welcome.login')} onPress={() => router.push('/login')} variant="secondary" />
      </View>
    </Screen>
  );
}
