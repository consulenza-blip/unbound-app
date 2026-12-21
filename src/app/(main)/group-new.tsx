import React, { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { community } from '../../lib/community';
import { errorMessage, optionLabel } from '../../lib/i18n';
import { useOptions } from '../../lib/options';
import { Body, Button, Chips, ErrorBanner, Field, Loading, SectionLabel } from '../../components/ui';
import { space } from '../../theme';

/** Proposta di un nuovo gruppo: diventa visibile dopo l'approvazione (subito, se la crea un'amministratrice) */
export default function NewGroup() {
  const { t } = useTranslation();
  const router = useRouter();
  const { me } = useAuth();
  const { options } = useOptions();
  const isAdmin = me?.role === 'admin';
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [country, setCountry] = useState(me?.profile.country ?? '');
  const [city, setCity] = useState(me?.profile.city ?? '');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  if (!options) return <Loading />;

  const fieldError = (k: string) => (fields[k] ? t(`fieldErrors.${fields[k]}`, { defaultValue: t('errors.invalid_input') }) : null);

  const submit = async () => {
    const local: Record<string, string> = {};
    if (name.trim().length < 3) local.name = 'length';
    if (city.trim().length === 1) local.city = 'length';
    setFields(local);
    if (Object.keys(local).length) return;
    setSending(true);
    setError(null);
    try {
      const r = await community.propose({ name: name.trim(), description: description.trim(), country, city: city.trim() });
      if (isAdmin) {
        router.replace(`/group/${r.group.id}`);
      } else {
        Alert.alert(t('groups.proposedTitle'), t('groups.proposedBody'));
        router.back();
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === 'invalid_input') setFields(e.fields);
      setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
    } finally {
      setSending(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space.l, paddingBottom: space.xl * 2 }} keyboardShouldPersistTaps="handled">
      <Body muted>{isAdmin ? t('groups.createIntro') : t('groups.proposeIntro')}</Body>
      <View style={{ height: space.m }} />
      <Field label={t('groups.name')} value={name} onChangeText={setName} maxLength={60} error={fieldError('name')} hint={t('groups.nameHint')} />
      <Field label={t('groups.description')} value={description} onChangeText={setDescription} multiline maxLength={1000} error={fieldError('description')} placeholder={t('groups.descriptionPlaceholder')} />
      <SectionLabel hint={t('groups.placeHint')}>{t('groups.place')}</SectionLabel>
      <Chips
        items={[{ code: '', label: t('groups.anyCountry') }, ...(options.country ?? []).map((code) => ({ code, label: optionLabel('country', code) }))]}
        selected={[country]}
        onToggle={setCountry}
      />
      <View style={{ height: space.m }} />
      <Field label={t('groups.city')} value={city} onChangeText={setCity} maxLength={80} error={fieldError('city')} placeholder={t('groups.cityPlaceholder')} />
      <ErrorBanner message={error} />
      <Button title={isAdmin ? t('groups.create') : t('groups.sendProposal')} onPress={submit} loading={sending} />
    </ScrollView>
  );
}
