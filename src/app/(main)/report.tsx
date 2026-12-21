import React, { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../lib/api';
import { errorMessage, optionLabel } from '../../lib/i18n';
import { refreshMatches } from '../../lib/matchesStore';
import { useOptions } from '../../lib/options';
import { social } from '../../lib/social';
import { space } from '../../theme';
import { Body, Button, Checkbox, Chips, ErrorBanner, Field, Loading, SectionLabel } from '../../components/ui';

/** Segnalazione di un profilo o di un messaggio, con blocco facoltativo */
export default function Report() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ userId: string; name?: string; messageId?: string; photoId?: string }>();
  const { options } = useOptions();
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [block, setBlock] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = params.name ?? '';

  if (!options) return <Loading />;

  const submit = async () => {
    if (!reason) {
      setError(t('report.chooseReason'));
      return;
    }
    setSending(true);
    setError(null);
    try {
      await social.report({
        user_id: Number(params.userId),
        reason,
        note: note.trim() || undefined,
        message_id: params.messageId ? Number(params.messageId) : undefined,
        photo_id: params.photoId ? Number(params.photoId) : undefined,
        block,
      });
      if (block) refreshMatches();
      Alert.alert(t('report.thanksTitle'), t('report.thanksBody'));
      if (block) router.dismissAll();
      else router.back();
    } catch (e) {
      setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
    } finally {
      setSending(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space.l, paddingBottom: space.xl * 2 }} keyboardShouldPersistTaps="handled">
      <Body>{params.messageId ? t('report.introMessage', { name }) : t('report.intro', { name })}</Body>
      <SectionLabel>{t('report.reason')}</SectionLabel>
      <Chips
        items={(options.report_reason ?? []).map((code) => ({ code, label: optionLabel('report_reason', code) }))}
        selected={reason ? [reason] : []}
        onToggle={(code) => setReason(code)}
      />
      <View style={{ height: space.l }} />
      <Field label={t('report.note')} value={note} onChangeText={setNote} multiline maxLength={500} placeholder={t('report.notePlaceholder')} />
      <Checkbox checked={block} onChange={setBlock}>{t('report.alsoBlock', { name })}</Checkbox>
      <ErrorBanner message={error} />
      <Button title={t('report.submit')} onPress={submit} loading={sending} />
      <Body muted>{t('report.privacy')}</Body>
    </ScrollView>
  );
}
