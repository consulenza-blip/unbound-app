import React from 'react';
import { Image, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth';
import { authHeaders } from '../../lib/api';
import { optionLabel } from '../../lib/i18n';
import { Body, Button, Loading, Screen, SectionLabel } from '../../components/ui';
import { colors, radius, space } from '../../theme';

/** Il mio profilo: come lo vedranno le altre (in Fase 2 arriveranno Discovery e chat) */
export default function Home() {
  const router = useRouter();
  const { t } = useTranslation();
  const { me } = useAuth();
  if (!me) return <Loading />;
  const p = me.profile;
  const main = me.photos[0];

  const tags = (kind: string, codes: string[]) =>
    codes.length ? (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
        {codes.map((c) => (
          <Text key={c} style={{ color: colors.text, backgroundColor: colors.surfaceAlt, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, overflow: 'hidden' }}>
            {optionLabel(kind, c)}
          </Text>
        ))}
      </View>
    ) : (
      <Body muted>—</Body>
    );

  return (
    <Screen>
      {main ? (
        <Image source={{ uri: main.url, headers: authHeaders() }} style={{ width: '100%', aspectRatio: 4 / 5, borderRadius: radius.m, backgroundColor: colors.surface }} />
      ) : (
        <View style={{ width: '100%', aspectRatio: 4 / 5, borderRadius: radius.m, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
          <Body muted>{t('home.noPhoto')}</Body>
        </View>
      )}

      <Text style={{ color: colors.text, fontSize: 28, fontWeight: '700', marginTop: space.m }}>
        {p.display_name}
        {me.age !== null ? <Text style={{ fontWeight: '400' }}>, {me.age}</Text> : null}
      </Text>
      <Body muted>{[p.city, p.country ? optionLabel('country', p.country) : null].filter(Boolean).join(' · ')}</Body>

      {p.bio ? (
        <View style={{ marginTop: space.m }}>
          <Body>{p.bio}</Body>
        </View>
      ) : null}

      {p.identity ? (
        <>
          <SectionLabel>{t('profile.identity')}</SectionLabel>
          {tags('identity', [p.identity])}
        </>
      ) : null}
      {p.relationship_status ? (
        <>
          <SectionLabel>{t('profile.relationshipStatus')}</SectionLabel>
          {tags('relationship_status', [p.relationship_status])}
        </>
      ) : null}
      <SectionLabel>{t('profile.preferences')}</SectionLabel>
      {tags('preference', p.preferences)}
      <SectionLabel>{t('profile.lookingFor')}</SectionLabel>
      {tags('looking_for', p.looking_for)}
      <SectionLabel>{t('profile.interests')}</SectionLabel>
      {tags('interest', p.interests)}
      <SectionLabel>{t('profile.spokenLanguages')}</SectionLabel>
      {tags('spoken_language', p.spoken_languages)}

      <View style={{ marginTop: space.xl }}>
        <Button title={t('home.editProfile')} onPress={() => router.push('/edit-profile')} />
        <Button title={t('home.managePhotos')} onPress={() => router.push('/photos')} variant="secondary" />
        <Button title={t('settings.title')} onPress={() => router.push('/settings')} variant="ghost" />
      </View>
    </Screen>
  );
}
