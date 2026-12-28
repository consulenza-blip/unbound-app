import React, { useCallback } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../../lib/i18n';
import { refreshMatches, useMatches } from '../../../lib/matchesStore';
import { messageTime, type MatchItem } from '../../../lib/social';
import { Avatar } from '../../../components/ProfileView';
import { Body, Button, ErrorBanner, Loading } from '../../../components/ui';
import { colors, radius, space } from '../../../theme';

export default function Matches() {
  const { t } = useTranslation();
  const router = useRouter();
  const { matches, error, loading } = useMatches();

  useFocusEffect(
    useCallback(() => {
      refreshMatches();
    }, []),
  );

  if (matches === null && !error) return <Loading />;

  const row = ({ item }: { item: MatchItem }) => {
    const last = item.last_message;
    let body = last?.text ?? '';
    if (last?.deleted) body = t('matches.deleted');
    else if (last && last.kind && last.kind !== 'text') body = last.text ? `${t(`matches.${last.kind}`)} · ${last.text}` : t(`matches.${last.kind}`);
    const preview = last ? (last.mine ? t('matches.you', { text: body }) : body) : t('matches.newMatch');
    return (
      <Pressable
        onPress={() => router.push(`/chat/${item.id}`)}
        style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: space.m, paddingVertical: space.s + 4, paddingHorizontal: space.l }, pressed && { backgroundColor: colors.surface }]}
      >
        <Avatar url={item.user.photo_url} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.s }}>
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700', flexShrink: 1 }} numberOfLines={1}>
              {item.user.display_name}
              {item.user.age !== null ? <Text style={{ fontWeight: '400' }}>, {item.user.age}</Text> : null}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 12 }}>{messageTime(last?.created_at ?? item.created_at)}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, marginTop: 2 }}>
            <Text
              numberOfLines={1}
              style={{ flex: 1, color: item.unread > 0 ? colors.text : colors.textMuted, fontWeight: item.unread > 0 ? '600' : '400', fontStyle: last ? 'normal' : 'italic' }}
            >
              {preview}
            </Text>
            {item.unread > 0 ? (
              <Text style={{ color: colors.text, backgroundColor: colors.magenta, borderRadius: radius.pill, overflow: 'hidden', minWidth: 22, textAlign: 'center', paddingHorizontal: 6, fontSize: 12, fontWeight: '700' }}>
                {item.unread > 99 ? '99+' : item.unread}
              </Text>
            ) : null}
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <FlatList
      data={matches ?? []}
      keyExtractor={(m) => String(m.id)}
      renderItem={row}
      contentContainerStyle={{ paddingVertical: space.s, flexGrow: 1 }}
      refreshControl={<RefreshControl refreshing={loading && matches !== null} onRefresh={refreshMatches} tintColor={colors.magenta} colors={[colors.magenta]} />}
      ListHeaderComponent={error ? <View style={{ paddingHorizontal: space.l }}><ErrorBanner message={errorMessage(error)} /></View> : undefined}
      ListEmptyComponent={
        <View style={{ padding: space.l, marginTop: space.xl }}>
          <Text style={{ color: colors.text, fontSize: 20, fontWeight: '700', textAlign: 'center', marginBottom: space.s }}>{t('matches.emptyTitle')}</Text>
          <Body muted center>{t('matches.empty')}</Body>
          <Button title={t('tabs.discover')} variant="secondary" onPress={() => router.push('/discover')} />
        </View>
      }
    />
  );
}
