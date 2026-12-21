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

/** Segnalazione di un profilo, di un messaggio o di un contenuto della Community, con blocco facoltativo della persona */
export default function Report() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{
    userId?: string;
    name?: string;
    messageId?: string;
    photoId?: string;
    postId?: string;
    commentId?: string;
    groupId?: string;
    eventId?: string;
  }>();
  const num = (v?: string) => (v && Number(v) > 0 ? Number(v) : undefined);
  const userId = num(params.userId);
  // Gruppi ed eventi: si segnala il contenuto, senza bloccare nessuna
  const canBlock = !!userId && !params.groupId && !params.eventId;
  const { options } = useOptions();
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [block, setBlock] = useState(!params.postId && !params.commentId);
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
      const blocking = canBlock && block;
      await social.report({
        user_id: userId,
        reason,
        note: note.trim() || undefined,
        message_id: num(params.messageId),
        photo_id: num(params.photoId),
        post_id: num(params.postId),
        comment_id: num(params.commentId),
        group_id: num(params.groupId),
        event_id: num(params.eventId),
        block: blocking,
      });
      if (blocking) refreshMatches();
      Alert.alert(t('report.thanksTitle'), t('report.thanksBody'));
      if (blocking) router.dismissAll();
      else router.back();
    } catch (e) {
      setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
    } finally {
      setSending(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space.l, paddingBottom: space.xl * 2 }} keyboardShouldPersistTaps="handled">
      <Body>
        {params.messageId
          ? t('report.introMessage', { name })
          : params.postId
            ? t('report.introPost', { name })
            : params.commentId
              ? t('report.introComment', { name })
              : params.groupId
                ? t('report.introGroup', { name })
                : params.eventId
                  ? t('report.introEvent', { name })
                  : t('report.intro', { name })}
      </Body>
      <SectionLabel>{t('report.reason')}</SectionLabel>
      <Chips
        items={(options.report_reason ?? []).map((code) => ({ code, label: optionLabel('report_reason', code) }))}
        selected={reason ? [reason] : []}
        onToggle={(code) => setReason(code)}
      />
      <View style={{ height: space.l }} />
      <Field label={t('report.note')} value={note} onChangeText={setNote} multiline maxLength={500} placeholder={t('report.notePlaceholder')} />
      {canBlock ? <Checkbox checked={block} onChange={setBlock}>{t('report.alsoBlock', { name })}</Checkbox> : null}
      <ErrorBanner message={error} />
      <Button title={t('report.submit')} onPress={submit} loading={sending} />
      <Body muted>{t('report.privacy')}</Body>
    </ScrollView>
  );
}
