import React, { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { community, type Group } from '../../lib/community';
import { errorMessage } from '../../lib/i18n';
import { messageTime } from '../../lib/social';
import { groupPlace } from '../../components/Community';
import { Body, Button, EmptyState, ErrorBanner, Field, Loading } from '../../components/ui';
import { colors, radius, space } from '../../theme';

/** Proposte di gruppo da approvare (solo amministratrici) */
export default function GroupsReview() {
  const { t } = useTranslation();
  const { me } = useAuth();
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setGroups((await community.pending()).groups);
      setError(null);
    } catch (e) {
      setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
      setGroups([]);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (me?.role !== 'admin') return <EmptyState title={t('groups.reviewTitle')} body={t('errors.forbidden')} />;
  if (groups === null) return <Loading />;

  const decide = async (g: Group, approve: boolean) => {
    setBusy(g.id);
    setError(null);
    try {
      await community.review(g.id, approve, approve ? undefined : note);
      setGroups((list) => (list ?? []).filter((x) => x.id !== g.id));
      setRejecting(null);
      setNote('');
    } catch (e) {
      setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
    } finally {
      setBusy(null);
    }
  };

  const card = ({ item }: { item: Group }) => (
    <View style={{ marginHorizontal: space.l, marginTop: space.m, backgroundColor: colors.surface, borderRadius: radius.m, borderWidth: 1, borderColor: colors.border, padding: space.m, gap: space.xs }}>
      <Text style={{ color: colors.text, fontSize: 17, fontWeight: '700' }}>{item.name}</Text>
      <Text style={{ color: colors.textMuted }}>{groupPlace(item, t('groups.online'))} · {messageTime(item.created_at)}</Text>
      {item.description ? <Body>{item.description}</Body> : <Body muted>{t('groups.noDescription')}</Body>}
      {rejecting === item.id ? (
        <View style={{ marginTop: space.s }}>
          <Field label={t('groups.rejectNote')} value={note} onChangeText={setNote} multiline maxLength={300} placeholder={t('groups.rejectNotePlaceholder')} />
          <Button title={t('groups.rejectConfirm')} variant="danger" onPress={() => decide(item, false)} loading={busy === item.id} />
          <Button title={t('common.cancel')} variant="ghost" onPress={() => setRejecting(null)} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: space.s }}>
          <View style={{ flex: 1 }}>
            <Button title={t('groups.approve')} onPress={() => decide(item, true)} loading={busy === item.id} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title={t('groups.reject')} variant="danger" onPress={() => { setRejecting(item.id); setNote(''); }} disabled={busy === item.id} />
          </View>
        </View>
      )}
    </View>
  );

  return (
    <FlatList
      data={groups}
      keyExtractor={(g) => String(g.id)}
      renderItem={card}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: space.xl * 2 }}
      ListHeaderComponent={<View style={{ paddingHorizontal: space.l, paddingTop: space.m }}><Body muted>{t('groups.reviewIntro')}</Body><ErrorBanner message={error} /></View>}
      ListEmptyComponent={<EmptyState title={t('groups.reviewEmptyTitle')} body={t('groups.reviewEmpty')} />}
    />
  );
}
