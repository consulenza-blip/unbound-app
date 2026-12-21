import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import { community, type Group } from '../../../lib/community';
import { errorMessage } from '../../../lib/i18n';
import { GroupStatusTag, groupPlace } from '../../../components/Community';
import { Button, EmptyState, ErrorBanner, Loading, Segmented } from '../../../components/ui';
import { colors, radius, space } from '../../../theme';

type Scope = 'mine' | 'all';

export default function Community() {
  const { t } = useTranslation();
  const router = useRouter();
  const { me } = useAuth();
  const isAdmin = me?.role === 'admin';
  const [scope, setScope] = useState<Scope>('mine');
  const [q, setQ] = useState('');
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const request = useRef(0);
  const lastLoad = useRef(0);

  const load = useCallback(async () => {
    const n = ++request.current;
    lastLoad.current = Date.now();
    try {
      const [list, review] = await Promise.all([
        community.groups(scope, scope === 'all' ? q : undefined),
        isAdmin ? community.pending() : Promise.resolve(null),
      ]);
      if (n !== request.current) return; // nel frattempo è cambiata la ricerca
      setGroups(list.groups);
      if (review) setPending(review.groups.length);
      setError(null);
    } catch (e) {
      if (n === request.current) setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
    }
  }, [scope, q, isAdmin]);

  // Ricerca: aspetta che si smetta di scrivere
  useEffect(() => {
    const timer = setTimeout(load, q ? 400 : 0);
    return () => clearTimeout(timer);
  }, [load, q]);

  // Al ritorno sulla scheda (es. dopo essersi iscritta a un gruppo)
  const loadRef = useRef(load);
  loadRef.current = load;
  useFocusEffect(
    useCallback(() => {
      if (Date.now() - lastLoad.current > 2000) loadRef.current();
    }, []),
  );

  const changeScope = (s: Scope) => {
    setGroups(null);
    setScope(s);
  };

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const header = (
    <View style={{ paddingHorizontal: space.l, paddingTop: space.m, gap: space.m }}>
      <Segmented
        items={[
          { code: 'mine', label: t('groups.mine') },
          { code: 'all', label: t('groups.all') },
        ]}
        value={scope}
        onChange={changeScope}
      />
      {scope === 'all' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.s, paddingHorizontal: space.m }}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={t('groups.search')}
            placeholderTextColor={colors.textMuted}
            style={{ flex: 1, color: colors.text, paddingVertical: 10, paddingHorizontal: space.s, fontSize: 16 }}
            returnKeyType="search"
            maxLength={60}
          />
        </View>
      ) : null}
      {isAdmin && pending > 0 ? (
        <Pressable onPress={() => router.push('/groups-review')} style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, backgroundColor: colors.deepPurple, borderRadius: radius.m, padding: space.m }}>
          <Ionicons name="shield-checkmark-outline" size={22} color={colors.magenta} />
          <Text style={{ color: colors.text, flex: 1, fontWeight: '600' }}>{t('groups.reviewBanner', { count: pending })}</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      ) : null}
      <ErrorBanner message={error} />
    </View>
  );

  const card = ({ item }: { item: Group }) => (
    <Pressable
      onPress={() => router.push(`/group/${item.id}`)}
      style={({ pressed }) => [{ marginHorizontal: space.l, marginTop: space.m, backgroundColor: colors.surface, borderRadius: radius.m, borderWidth: 1, borderColor: colors.border, padding: space.m }, pressed && { opacity: 0.7 }]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.s }}>
        <Text style={{ color: colors.text, fontSize: 17, fontWeight: '700', flex: 1 }} numberOfLines={2}>{item.name}</Text>
        <GroupStatusTag group={item} />
      </View>
      <Text style={{ color: colors.textMuted, marginTop: 2 }}>{groupPlace(item, t('groups.online'))}</Text>
      {item.description ? <Text style={{ color: colors.text, marginTop: space.s, lineHeight: 20 }} numberOfLines={2}>{item.description}</Text> : null}
      {item.status === 'active' ? (
        <Text style={{ color: colors.lilac, marginTop: space.s, fontSize: 13 }}>
          {t('groups.members', { count: item.members })} · {t('groups.posts', { count: item.posts })}
        </Text>
      ) : null}
    </Pressable>
  );

  if (groups === null && !error) return <Loading />;

  return (
    <FlatList
      data={groups ?? []}
      keyExtractor={(g) => String(g.id)}
      renderItem={card}
      ListHeaderComponent={header}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: space.xl * 2, flexGrow: 1 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.magenta} colors={[colors.magenta]} />}
      ListEmptyComponent={
        <EmptyState title={scope === 'mine' ? t('groups.emptyMineTitle') : t('groups.emptyAllTitle')} body={scope === 'mine' ? t('groups.emptyMine') : t('groups.emptyAll')}>
          {scope === 'mine' ? <Button title={t('groups.explore')} variant="secondary" onPress={() => changeScope('all')} /> : null}
        </EmptyState>
      }
      ListFooterComponent={
        <View style={{ paddingHorizontal: space.l, marginTop: space.l }}>
          <Button title={isAdmin ? t('groups.create') : t('groups.propose')} variant="secondary" onPress={() => router.push('/group-new')} />
        </View>
      }
    />
  );
}
