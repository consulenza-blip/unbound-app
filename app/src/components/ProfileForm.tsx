import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../lib/api';
import { errorMessage, optionLabel } from '../lib/i18n';
import { useOptions } from '../lib/options';
import { MAX_INTERESTS } from '../config';
import type { Me, Profile } from '../lib/types';
import { colors } from '../theme';
import { Body, Button, Chips, ErrorBanner, Field, Loading, SectionLabel } from './ui';

type Props = {
  me: Me;
  submitLabel: string;
  onSaved: (me: Me) => void;
};

/** Modulo del profilo, usato sia nell'onboarding sia in «Modifica profilo» */
export default function ProfileForm({ me, submitLabel, onSaved }: Props) {
  const { t } = useTranslation();
  const { options, error: optError, retry } = useOptions();
  const p = me.profile;

  const [displayName, setDisplayName] = useState(p.display_name ?? '');
  const [country, setCountry] = useState(p.country ?? '');
  const [city, setCity] = useState(p.city ?? '');
  const [bio, setBio] = useState(p.bio ?? '');
  const [identity, setIdentity] = useState<string | null>(p.identity);
  const [status, setStatus] = useState<string | null>(p.relationship_status);
  const [preferences, setPreferences] = useState<string[]>(p.preferences);
  const [lookingFor, setLookingFor] = useState<string[]>(p.looking_for);
  const [interests, setInterests] = useState<string[]>(p.interests);
  const [languages, setLanguages] = useState<string[]>(p.spoken_languages);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (optError) {
    return (
      <View>
        <ErrorBanner message={errorMessage(optError)} />
        <Button title={t('common.retry')} onPress={retry} />
      </View>
    );
  }
  if (!options) return <Loading />;

  const items = (kind: string) => (options[kind] ?? []).map((code) => ({ code, label: optionLabel(kind, code) }));
  const toggleIn = (list: string[], set: (v: string[]) => void, code: string, max?: number) => {
    if (list.includes(code)) set(list.filter((c) => c !== code));
    else if (!max || list.length < max) set([...list, code]);
  };
  const single = (value: string | null, set: (v: string | null) => void) => (code: string) => set(value === code ? null : code);
  const fieldError = (k: string) => (errors[k] ? t(`fieldErrors.${errors[k]}`, { defaultValue: t('fieldErrors.invalid') }) : null);

  const save = async () => {
    const local: Record<string, string> = {};
    if (displayName.trim().length < 2) local.display_name = 'length';
    if (!country) local.country = 'required';
    if (city.trim().length < 2) local.city = 'length';
    setErrors(local);
    if (Object.keys(local).length) {
      setBanner(errorMessage('invalid_input'));
      return;
    }
    setSaving(true);
    setBanner(null);
    try {
      const body: Partial<Profile> = {
        display_name: displayName,
        country,
        city,
        bio,
        identity,
        relationship_status: status,
        preferences,
        looking_for: lookingFor,
        interests,
        spoken_languages: languages,
      };
      const updated = await api<Me>('/me/profile', { method: 'PUT', body });
      onSaved(updated);
    } catch (e) {
      if (e instanceof ApiError) {
        setErrors(e.fields);
        setBanner(errorMessage(e.code));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <View>
      <ErrorBanner message={banner} />

      <Field label={t('profile.displayName')} value={displayName} onChangeText={setDisplayName} maxLength={40} error={fieldError('display_name')} />

      <SectionLabel>{t('profile.country')}</SectionLabel>
      <Chips items={items('country')} selected={country ? [country] : []} onToggle={(c) => setCountry(c)} />
      {fieldError('country') ? <Text style={{ color: colors.error, marginTop: 4 }}>{fieldError('country')}</Text> : null}

      <View style={{ marginTop: 16 }}>
        <Field label={t('profile.city')} value={city} onChangeText={setCity} maxLength={80} hint={t('profile.cityHint')} error={fieldError('city')} />
      </View>

      <Field
        label={t('profile.bio')}
        value={bio}
        onChangeText={setBio}
        multiline
        maxLength={1000}
        placeholder={t('profile.bioPlaceholder')}
        hint={`${bio.length}/1000 · ${t('common.optional')}`}
        error={fieldError('bio')}
      />

      <SectionLabel hint={t('common.optional')}>{t('profile.spokenLanguages')}</SectionLabel>
      <Chips items={items('spoken_language')} selected={languages} onToggle={(c) => toggleIn(languages, setLanguages, c)} />

      <SectionLabel hint={t('profile.identityHint')}>{t('profile.identity')}</SectionLabel>
      <Chips items={items('identity')} selected={identity ? [identity] : []} onToggle={single(identity, setIdentity)} />

      <SectionLabel hint={t('profile.statusHint')}>{t('profile.relationshipStatus')}</SectionLabel>
      <Chips items={items('relationship_status')} selected={status ? [status] : []} onToggle={single(status, setStatus)} />

      <SectionLabel hint={t('profile.preferencesHint')}>{t('profile.preferences')}</SectionLabel>
      <Chips items={items('preference')} selected={preferences} onToggle={(c) => toggleIn(preferences, setPreferences, c)} />

      <SectionLabel hint={t('common.optional')}>{t('profile.lookingFor')}</SectionLabel>
      <Chips items={items('looking_for')} selected={lookingFor} onToggle={(c) => toggleIn(lookingFor, setLookingFor, c)} />

      <SectionLabel hint={t('profile.interestsHint', { n: interests.length, max: MAX_INTERESTS })}>{t('profile.interests')}</SectionLabel>
      <Chips items={items('interest')} selected={interests} onToggle={(c) => toggleIn(interests, setInterests, c, MAX_INTERESTS)} />

      <View style={{ marginTop: 32 }}>
        <Body muted>{t('profile.privacyNote')}</Body>
        <Button title={submitLabel} onPress={save} loading={saving} />
      </View>
    </View>
  );
}
