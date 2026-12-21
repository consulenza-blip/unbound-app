import React, { useCallback, useLayoutEffect, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import { community, type Group, type Post } from '../../../lib/community';
import { errorMessage } from '../../../lib/i18n';
import { actionMenu, AuthorRow, GroupStatusTag, groupPlace } from '../../../components/Community';
import { HeaderIcon } from '../../../components/HeaderIcons';
import { Body, Button, EmptyState, ErrorBanner, Loading } from '../../../components/ui';
import { colors, radius, space } from '../../../theme';

export default function GroupScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const { me } = useAuth();
  const isAdmin = me?.role === 'admin';
  const id = Number(useLocalSearchParams<{ id: string }>().id);

  const [group, setGroup] = useState<Group | null>(null);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [gone, setGone] = useState(false);

  const fail = (e: unknown) => {
    const code = e instanceof ApiError ? e.code : 'generic';
    if (code === 'not_found') setGone(true);
    else setError(errorMessage(code));
  };

  const load = useCallback(async () => {
    try {
      const g = (await community.group(id)).group;
      setGroup(g);
      if ((g.joined || isAdmin) && g.status !== 'pending' && g.status !== 'rejected') {
        const r = await community.posts(id);
        setPosts(r.posts);
        setHasMore(r.has_more);
      } else {
        setPosts(null);
      }
      setError(null);
    } catch (e) {
      fail(e);
    }
  }, [id, isAdmin]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const loadMore = async () => {
    if (!hasMore || loadingMore || !posts?.length) return;
    setLoadingMore(true);
    try {
      const r = await community.posts(id, posts[posts.length - 1].id);
      setPosts([...posts, ...r.posts.filter((p) => !posts.some((x) => x.id === p.id))]);
      setHasMore(r.has_more);
    } catch (e) {
      fail(e);
    } finally {
      setLoadingMore(false);
    }
  };

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await load();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const leave = () =>
    Alert.alert(t('groups.leaveTitle'), t('groups.leaveBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('groups.leave'), style: 'destructive', onPress: () => run(() => community.leave(id)) },
    ]);

  const close = () =>
    Alert.alert(t('groups.closeTitle'), t('groups.closeBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('groups.close'), style: 'destructive', onPress: () => run(() => community.closeGroup(id)) },
    ]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: group?.name ?? '',
      headerRight: group
        ? () => (
            <HeaderIcon
              name="ellipsis-horizontal"
              label={t('community.more')}
              onPress={() =>
                actionMenu(
                  group.name,
                  [
                    ...(group.joined && group.status === 'active' ? [{ label: t('groups.leave'), onPress: leave }] : []),
                    ...(isAdmin && group.status === 'active' ? [{ label: t('groups.close'), onPress: close, destructive: true }] : []),
                    ...(!group.proposed_by_me ? [{ label: t('groups.report'), onPress: () => router.push({ pathname: '/report', params: { groupId: String(id), name: group.name } }) }] : []),
                  ],
                  t('common.cancel'),
                )
              }
            />
          )
        : undefined,
    });
  });

  if (gone) return <EmptyState title={t('groups.goneTitle')} body={t('groups.gone')} />;
  if (!group) return error ? <View style={{ padding: space.l }}><ErrorBanner message={error} /></View> : <Loading />;

  const canRead = posts !== null;
  const active = group.status === 'active';

  const header = (
    <View style={{ padding: space.l, gap: space.s }}>
      <View style={{ flexDirection: 'row', gap: space.s, alignItems: 'center', flexWrap: 'wrap' }}>
        <Text style={{ color: colors.textMuted, flexShrink: 1 }}>{groupPlace(group, t('groups.online'))}</Text>
        <GroupStatusTag group={group} />
      </View>
      {group.description ? <Body>{group.description}</Body> : null}
      {active ? <Text style={{ color: colors.lilac }}>{t('groups.members', { count: group.members })} · {t('groups.posts', { count: group.posts })}</Text> : null}
      {group.status === 'pending' ? <Body muted>{t('groups.pendingInfo')}</Body> : null}
      {group.status === 'rejected' ? (
        <View style={{ gap: space.xs }}>
          <Body muted>{t('groups.rejectedInfo')}</Body>
          {group.review_note ? <Body>«{group.review_note}»</Body> : null}
        </View>
      ) : null}
      {group.status === 'closed' ? <Body muted>{t('groups.closedInfo')}</Body> : null}
      <ErrorBanner message={error} />
      {active && !group.joined ? <Button title={t('groups.join')} onPress={() => run(() => community.join(id))} loading={busy} /> : null}
      {active && group.joined ? (
        <Button title={t('posts.new')} onPress={() => router.push({ pathname: '/post-new', params: { groupId: String(id), name: group.name } })} />
      ) : null}
      {active && !group.joined && !isAdmin ? <Body muted center>{t('groups.joinToRead')}</Body> : null}
    </View>
  );

  const card = ({ item }: { item: Post }) => (
    <Pressable
      onPress={() => router.push(`/post/${item.id}`)}
      style={({ pressed }) => [{ marginHorizontal: space.l, marginBottom: space.m, backgroundColor: colors.surface, borderRadius: radius.m, borderWidth: 1, borderColor: colors.border, padding: space.m, gap: space.s }, pressed && { opacity: 0.7 }]}
    >
      <AuthorRow author={item.author} createdAt={item.created_at} />
      <Text style={{ color: colors.text, fontSize: 15, lineHeight: 22 }} numberOfLines={6}>{item.body}</Text>
      <Text style={{ color: colors.lilac, fontSize: 13 }}>{t('posts.comments', { count: item.comments })}</Text>
    </Pressable>
  );

  return (
    <FlatList
      data={canRead ? posts : []}
      keyExtractor={(p) => String(p.id)}
      renderItem={card}
      ListHeaderComponent={header}
      onEndReached={loadMore}
      onEndReachedThreshold={0.4}
      contentContainerStyle={{ paddingBottom: space.xl * 2 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
          tintColor={colors.magenta}
          colors={[colors.magenta]}
        />
      }
      ListEmptyComponent={canRead ? <EmptyState title={t('posts.emptyTitle')} body={t('posts.empty')} /> : undefined}
      ListFooterComponent={loadingMore ? <Loading /> : undefined}
    />
  );
}
