import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, View } from 'react-native';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import { community, type EventItem } from '../../../lib/community';
import { errorMessage, optionLabel } from '../../../lib/i18n';
import { useOptions } from '../../../lib/options';
import { EventCard } from '../../../components/Community';
import { HeaderIcon, HeaderRight } from '../../../components/HeaderIcons';
import { Chips, EmptyState, ErrorBanner, Loading, Segmented } from '../../../components/ui';
import { colors, space } from '../../../theme';

type Scope = 'upcoming' | 'mine';

export default function Events() {
  const { t } = useTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const { me } = useAuth();
  const { options } = useOptions();
  const isAdmin = me?.role === 'admin';
  const myCity = me?.profile.city ?? '';
  const myCountry = me?.profile.country ?? '';

  const [scope, setScope] = useState<Scope>('upcoming');
  const [nearMe, setNearMe] = useState(false);
  const [category, setCategory] = useState('');
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const request = useRef(0);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <HeaderRight>
          {isAdmin ? <HeaderIcon name="add-circle-outline" label={t('events.create')} onPress={() => router.push('/event-edit')} /> : null}
        </HeaderRight>
      ),
    });
  }, [navigation, router, t, isAdmin]);

  const load = useCallback(async () => {
    const n = ++request.current;
    try {
      const r = await community.events(
        scope === 'mine'
          ? { mine: true }
          : { category: category || undefined, city: nearMe ? myCity : undefined, country: nearMe ? myCountry : undefined },
      );
      if (n !== request.current) return;
      setEvents(r.events);
      setError(null);
    } catch (e) {
      if (n === request.current) setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
    }
  }, [scope, category, nearMe, myCity, myCountry]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const change = (fn: () => void) => {
    setEvents(null);
    fn();
  };

  const header = (
    <View style={{ paddingTop: space.m, gap: space.m }}>
      <View style={{ paddingHorizontal: space.l }}>
        <Segmented
          items={[
            { code: 'upcoming', label: t('events.upcoming') },
            { code: 'mine', label: t('events.mine') },
          ]}
          value={scope}
          onChange={(s) => change(() => setScope(s))}
        />
      </View>
      {scope === 'upcoming' ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.l }}>
          <Chips
            items={[
              ...(myCity ? [{ code: '__near', label: t('events.inCity', { city: myCity }) }] : []),
              { code: '', label: t('events.allCategories') },
              ...(options?.event_category ?? []).map((code) => ({ code, label: optionLabel('event_category', code) })),
            ]}
            selected={[category, ...(nearMe ? ['__near'] : [])]}
            onToggle={(code) => change(() => (code === '__near' ? setNearMe(!nearMe) : setCategory(code)))}
          />
        </ScrollView>
      ) : null}
      {error ? <View style={{ paddingHorizontal: space.l }}><ErrorBanner message={error} /></View> : null}
    </View>
  );

  return (
    <FlatList
      data={events ?? []}
      keyExtractor={(e) => String(e.id)}
      renderItem={({ item }) => <EventCard event={item} onPress={() => router.push(`/event/${item.id}`)} />}
      ListHeaderComponent={header}
      contentContainerStyle={{ paddingBottom: space.xl * 2, flexGrow: 1 }}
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
      ListEmptyComponent={
        events === null && !error ? (
          <View style={{ height: 200 }}><Loading /></View>
        ) : (
          <EmptyState
            title={scope === 'mine' ? t('events.emptyMineTitle') : t('events.emptyTitle')}
            body={scope === 'mine' ? t('events.emptyMine') : nearMe || category ? t('events.emptyFiltered') : t('events.empty')}
          />
        )
      }
    />
  );
}
