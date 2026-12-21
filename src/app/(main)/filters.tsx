import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth';
import { ApiError } from '../../lib/api';
import { errorMessage, optionLabel } from '../../lib/i18n';
import { saveFilters, useFilters } from '../../lib/filters';
import { shareLocation } from '../../lib/location';
import { useOptions } from '../../lib/options';
import type { Filters } from '../../lib/social';
import { Body, Button, Chips, ErrorBanner, Field, Loading, SectionLabel } from '../../components/ui';
import { space } from '../../theme';

const DISTANCES = [10, 25, 50, 100, 250];

export default function FiltersScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { me, setMe } = useAuth();
  const saved = useFilters();
  const { options } = useOptions();
  const [f, setF] = useState<Filters>(saved);
  const [ageMin, setAgeMin] = useState(saved.age_min ? String(saved.age_min) : '');
  const [ageMax, setAgeMax] = useState(saved.age_max ? String(saved.age_max) : '');
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  if (!options) return <Loading />;

  const items = (kind: string) => (options[kind] ?? []).map((code) => ({ code, label: optionLabel(kind, code) }));
  const toggle = (key: 'languages' | 'interests' | 'preferences' | 'looking_for') => (code: string) => {
    const cur = f[key] ?? [];
    setF({ ...f, [key]: cur.includes(code) ? cur.filter((c) => c !== code) : [...cur, code] });
  };

  const apply = async () => {
    const min = ageMin ? Number(ageMin) : undefined;
    const max = ageMax ? Number(ageMax) : undefined;
    const bad = (n?: number) => n !== undefined && (!Number.isInteger(n) || n < 18 || n > 99);
    if (bad(min) || bad(max) || (min && max && min > max)) {
      setError(t('filters.ageInvalid'));
      return;
    }
    await saveFilters({ ...f, age_min: min, age_max: max, city: f.city?.trim() || undefined });
    router.back();
  };

  const reset = async () => {
    await saveFilters({});
    router.back();
  };

  const locate = async () => {
    setLocating(true);
    setError(null);
    try {
      const r = await shareLocation();
      if (r.ok) setMe(r.me);
      else setError(t(r.reason === 'denied' ? 'location.denied' : 'location.unavailable'));
    } catch (e) {
      setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
    } finally {
      setLocating(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space.l, paddingBottom: space.xl * 2 }} keyboardShouldPersistTaps="handled">
      <ErrorBanner message={error} />
      <SectionLabel>{t('filters.age')}</SectionLabel>
      <View style={{ flexDirection: 'row', gap: space.m }}>
        <View style={{ flex: 1 }}>
          <Field label={t('filters.ageFrom')} value={ageMin} onChangeText={(v) => setAgeMin(v.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" placeholder="18" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label={t('filters.ageTo')} value={ageMax} onChangeText={(v) => setAgeMax(v.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" placeholder="99" />
        </View>
      </View>

      <SectionLabel>{t('filters.distance')}</SectionLabel>
      {me?.location_shared ? (
        <Chips
          items={[{ code: '', label: t('filters.anyDistance') }, ...DISTANCES.map((d) => ({ code: String(d), label: `${d} km` }))]}
          selected={[f.max_km ? String(f.max_km) : '']}
          onToggle={(code) => setF({ ...f, max_km: code ? Number(code) : undefined })}
        />
      ) : (
        <>
          <Body muted>{t('filters.distanceNeedsLocation')}</Body>
          <Button title={t('location.share')} variant="secondary" onPress={locate} loading={locating} />
        </>
      )}

      <SectionLabel>{t('profile.country')}</SectionLabel>
      <Chips items={items('country')} selected={f.country ? [f.country] : []} onToggle={(code) => setF({ ...f, country: f.country === code ? undefined : code })} />
      <View style={{ height: space.m }} />
      <Field label={t('profile.city')} value={f.city ?? ''} onChangeText={(v) => setF({ ...f, city: v })} maxLength={80} placeholder={t('filters.anyCity')} />

      <SectionLabel hint={t('filters.anyOf')}>{t('profile.spokenLanguages')}</SectionLabel>
      <Chips items={items('spoken_language')} selected={f.languages ?? []} onToggle={toggle('languages')} />
      <SectionLabel hint={t('filters.anyOf')}>{t('profile.lookingFor')}</SectionLabel>
      <Chips items={items('looking_for')} selected={f.looking_for ?? []} onToggle={toggle('looking_for')} />
      <SectionLabel hint={t('filters.anyOf')}>{t('profile.preferences')}</SectionLabel>
      <Chips items={items('preference')} selected={f.preferences ?? []} onToggle={toggle('preferences')} />
      <SectionLabel hint={t('filters.anyOf')}>{t('profile.interests')}</SectionLabel>
      <Chips items={items('interest')} selected={f.interests ?? []} onToggle={toggle('interests')} />

      <View style={{ marginTop: space.xl }}>
        <Button title={t('filters.apply')} onPress={apply} />
        <Button title={t('filters.reset')} variant="ghost" onPress={reset} />
      </View>
    </ScrollView>
  );
}
