import React, { useState } from 'react';
import { Image, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { authHeaders } from '../lib/api';
import { optionLabel } from '../lib/i18n';
import { Body, SectionLabel } from './ui';
import { colors, radius, space } from '../theme';

export type ProfileData = {
  display_name: string | null;
  age: number | null;
  country: string | null;
  city: string | null;
  distance_km?: number | null;
  bio: string | null;
  identity: string | null;
  relationship_status: string | null;
  preferences: string[];
  looking_for: string[];
  interests: string[];
  spoken_languages: string[];
  photos: { id: number; url: string }[];
};

export function Tags({ kind, codes }: { kind: string; codes: string[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
      {codes.map((c) => (
        <Text
          key={c}
          style={{ color: colors.text, backgroundColor: colors.surfaceAlt, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, overflow: 'hidden' }}
        >
          {optionLabel(kind, c)}
        </Text>
      ))}
    </View>
  );
}

/** Foto scorrevoli in orizzontale, con i pallini di posizione */
function PhotoPager({ photos, width }: { photos: { id: number; url: string }[]; width: number }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const height = (width * 5) / 4;
  if (!photos.length) {
    return (
      <View style={{ width, height, borderRadius: radius.m, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
        <Body muted>{t('home.noPhoto')}</Body>
      </View>
    );
  }
  return (
    <View>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        style={{ width, height, borderRadius: radius.m, backgroundColor: colors.surface }}
      >
        {photos.map((p) => (
          <Image key={p.id} source={{ uri: p.url, headers: authHeaders() }} style={{ width, height }} resizeMode="cover" />
        ))}
      </ScrollView>
      {photos.length > 1 ? (
        <View style={{ position: 'absolute', top: space.s, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
          {photos.map((p, i) => (
            <View key={p.id} style={{ width: 28, height: 4, borderRadius: 2, backgroundColor: i === index ? colors.text : 'rgba(245,238,248,0.35)' }} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Scheda profilo: usata per il proprio profilo, in Scopri e nel profilo delle match */
export function ProfileView({ p, showEmpty = false, horizontalPadding = space.l }: { p: ProfileData; showEmpty?: boolean; horizontalPadding?: number }) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const place = [
    p.city,
    p.country ? optionLabel('country', p.country) : null,
    p.distance_km != null ? t('discover.distance', { km: p.distance_km }) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const section = (label: string, kind: string, codes: string[]) =>
    codes.length || showEmpty ? (
      <>
        <SectionLabel>{label}</SectionLabel>
        {codes.length ? <Tags kind={kind} codes={codes} /> : <Body muted>—</Body>}
      </>
    ) : null;

  return (
    <View>
      <PhotoPager photos={p.photos} width={width - horizontalPadding * 2} />
      <Text style={{ color: colors.text, fontSize: 28, fontWeight: '700', marginTop: space.m }}>
        {p.display_name}
        {p.age !== null ? <Text style={{ fontWeight: '400' }}>, {p.age}</Text> : null}
      </Text>
      {place ? <Body muted>{place}</Body> : null}
      {p.bio ? (
        <View style={{ marginTop: space.m }}>
          <Body>{p.bio}</Body>
        </View>
      ) : null}
      {section(t('profile.identity'), 'identity', p.identity ? [p.identity] : [])}
      {section(t('profile.relationshipStatus'), 'relationship_status', p.relationship_status ? [p.relationship_status] : [])}
      {section(t('profile.preferences'), 'preference', p.preferences)}
      {section(t('profile.lookingFor'), 'looking_for', p.looking_for)}
      {section(t('profile.interests'), 'interest', p.interests)}
      {section(t('profile.spokenLanguages'), 'spoken_language', p.spoken_languages)}
    </View>
  );
}

/** Foto rotonda piccola (elenco match, intestazione chat) */
export function Avatar({ url, size = 52 }: { url: string | null; size?: number }) {
  return url ? (
    <Image source={{ uri: url, headers: authHeaders() }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.surface }} />
  ) : (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.surfaceAlt }} />
  );
}
