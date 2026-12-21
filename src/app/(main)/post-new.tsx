import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../lib/api';
import { community } from '../../lib/community';
import { errorMessage } from '../../lib/i18n';
import { Body, Button, ErrorBanner, Field } from '../../components/ui';
import { space } from '../../theme';

const MAX_POST = 5000;

/** Nuova discussione in un gruppo */
export default function NewPost() {
  const { t } = useTranslation();
  const router = useRouter();
  const { groupId, name } = useLocalSearchParams<{ groupId: string; name?: string }>();
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!body.trim()) {
      setError(t('posts.emptyBody'));
      return;
    }
    setSending(true);
    setError(null);
    try {
      const r = await community.createPost(Number(groupId), body.trim());
      router.replace(`/post/${r.post.id}`);
    } catch (e) {
      setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
      setSending(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space.l, paddingBottom: space.xl * 2 }} keyboardShouldPersistTaps="handled">
      {name ? <Body muted>{t('posts.newIn', { name })}</Body> : null}
      <View style={{ height: space.m }} />
      <Field
        label={t('posts.body')}
        value={body}
        onChangeText={setBody}
        multiline
        maxLength={MAX_POST}
        placeholder={t('posts.bodyPlaceholder')}
        hint={`${body.length}/${MAX_POST}`}
        style={{ minHeight: 200 }}
        autoFocus
      />
      <ErrorBanner message={error} />
      <Button title={t('posts.publish')} onPress={submit} loading={sending} />
      <Body muted>{t('posts.rules')}</Body>
    </ScrollView>
  );
}
