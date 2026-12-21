import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import * as SecureStore from 'expo-secure-store';
import { useAuth } from '../../../lib/auth';
import { ApiError } from '../../../lib/api';
import { errorMessage } from '../../../lib/i18n';
import { activeFilterCount, loadFilters, saveFilters, useFilters } from '../../../lib/filters';
import { refreshLocationQuietly, shareLocation } from '../../../lib/location';
import { refreshMatches } from '../../../lib/matchesStore';
import { hiddenUsers, social, type LikesInfo, type MiniUser, type PublicProfile } from '../../../lib/social';
import { Avatar, ProfileView } from '../../../components/ProfileView';
import { Body, Button, ErrorBanner, Loading } from '../../../components/ui';
import { colors, radius, space } from '../../../theme';
import { HeaderRight } from '../../../components/HeaderIcons';

const LOCATION_PROMPT_KEY = 'unbound_location_prompt';

function resetTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function Discover() {
  const { t } = useTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const { me, setMe, status } = useAuth();
  const filters = useFilters();
  const filtersKey = JSON.stringify(filters);

  const [filtersLoaded, setFiltersLoaded] = useState(false);
  const ready = filtersLoaded && status === 'signedIn';
  const [queue, setQueue] = useState<PublicProfile[] | null>(null);
  const [likes, setLikes] = useState<LikesInfo | null>(null);
  const [pendingLikes, setPendingLikes] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsLocation, setNeedsLocation] = useState(false);
  const [limitReached, setLimitReached] = useState(false);
  const [match, setMatch] = useState<{ id: number; user: MiniUser } | null>(null);
  const [showLocationPrompt, setShowLocationPrompt] = useState(false);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const loadedKey = useRef<string | null>(null);

  const count = activeFilterCount(filters);
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <HeaderRight>
          <Pressable onPress={() => router.push('/filters')} hitSlop={10} style={{ paddingHorizontal: space.s + 2, flexDirection: 'row', alignItems: 'center', gap: 4 }} accessibilityLabel={t('filters.title')}>
            <Ionicons name="options-outline" size={24} color={colors.text} />
            {count > 0 ? <Text style={{ color: colors.magenta, fontWeight: '700' }}>{count}</Text> : null}
          </Pressable>
        </HeaderRight>
      ),
    });
  }, [navigation, router, t, count]);

  // Filtri salvati, posizione aggiornata in silenzio, invito a condividere la posizione
  useEffect(() => {
    loadFilters().then(() => setFiltersLoaded(true));
  }, []);
  useEffect(() => {
    if (status !== 'signedIn') return;
    if (me?.location_shared) {
      refreshLocationQuietly().then((m) => m && setMe(m));
    } else {
      SecureStore.getItemAsync(LOCATION_PROMPT_KEY).then((v) => setShowLocationPrompt(v !== 'no'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNeedsLocation(false);
    try {
      const r = await social.discover(filters);
      setQueue(r.profiles);
      setLikes(r.likes);
      setLimitReached(r.likes.left <= 0);
      loadedKey.current = filtersKey;
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      social.likesSummary().then((s) => setPendingLikes(s.received_pending)).catch(() => {});
    } catch (e) {
      if (e instanceof ApiError && e.fields.max_km === 'location_required') {
        setNeedsLocation(true);
        setQueue([]);
      } else {
        setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
      }
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtersKey]);

  // Ricarica quando cambiano i filtri (anche tornando dalla schermata Filtri)
  useFocusEffect(
    useCallback(() => {
      if (ready && loadedKey.current !== filtersKey) {
        load();
        return;
      }
      // Tornando da una segnalazione o da un blocco, la persona sparisce subito
      setQueue((q) => {
        if (!q || !q.some((p) => hiddenUsers.has(p.id))) return q;
        const rest = q.filter((p) => !hiddenUsers.has(p.id));
        if (rest.length === 0) setTimeout(load, 0);
        return rest;
      });
    }, [ready, filtersKey, load]),
  );

  const current = queue?.[0] ?? null;

  // Finiti i profili caricati, ne chiede altri al server (che non ripropone quelli già valutati)
  const next = (rest: PublicProfile[]) => {
    setQueue(rest);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    if (rest.length === 0) load();
  };

  const rate = async (action: 'like' | 'pass') => {
    if (!current || busy) return;
    if (action === 'like' && limitReached) return;
    setBusy(true);
    setError(null);
    const rest = queue!.slice(1);
    try {
      const r = await social.rate(current.id, action);
      setLikes(r.likes);
      setLimitReached(r.likes.left <= 0);
      if (r.matched && r.match) {
        setMatch(r.match);
        refreshMatches();
      }
      if (pendingLikes > 0) social.likesSummary().then((s) => setPendingLikes(s.received_pending)).catch(() => {});
      next(rest);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'generic';
      if (code === 'daily_like_limit') {
        setLimitReached(true);
      } else if (code === 'already_rated' || code === 'not_found') {
        next(rest);
      } else {
        setError(errorMessage(code));
      }
    } finally {
      setBusy(false);
    }
  };

  const moreActions = () => {
    if (!current) return;
    Alert.alert(current.display_name, undefined, [
      { text: t('safety.report'), onPress: () => router.push({ pathname: '/report', params: { userId: String(current.id), name: current.display_name } }) },
      {
        text: t('safety.block'),
        style: 'destructive',
        onPress: () =>
          Alert.alert(t('safety.blockTitle', { name: current.display_name }), t('safety.blockBody'), [
            { text: t('common.cancel'), style: 'cancel' },
            {
              text: t('safety.block'),
              style: 'destructive',
              onPress: async () => {
                try {
                  await social.block(current.id);
                  next(queue!.slice(1));
                } catch (e) {
                  setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
                }
              },
            },
          ]),
      },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  const askLocation = async () => {
    setShowLocationPrompt(false);
    await SecureStore.setItemAsync(LOCATION_PROMPT_KEY, 'no');
    try {
      const r = await shareLocation();
      if (r.ok) {
        setMe(r.me);
        load();
      } else {
        setError(t(r.reason === 'denied' ? 'location.denied' : 'location.unavailable'));
      }
    } catch (e) {
      setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
    }
  };

  const dismissLocation = async () => {
    setShowLocationPrompt(false);
    await SecureStore.setItemAsync(LOCATION_PROMPT_KEY, 'no');
  };

  if (!ready || (queue === null && loading)) return <Loading />;

  const infoBar = (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: space.m, gap: space.s }}>
      {likes ? <Text style={{ color: colors.textMuted, fontSize: 13 }}>{t('discover.likesLeft', { left: likes.left, limit: likes.limit })}</Text> : <View />}
      {pendingLikes > 0 ? <Text style={{ color: colors.pink, fontSize: 13, flexShrink: 1, textAlign: 'right' }}>{t('discover.pendingLikes', { count: pendingLikes })}</Text> : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView ref={scrollRef} contentContainerStyle={{ padding: space.l, paddingBottom: current ? 140 : space.xl * 2 }}>
        <ErrorBanner message={error} />
        {showLocationPrompt && !me?.location_shared ? (
          <View style={{ backgroundColor: colors.surface, borderRadius: radius.m, padding: space.m, marginBottom: space.m, borderWidth: 1, borderColor: colors.border }}>
            <Body>{t('location.promptTitle')}</Body>
            <Body muted>{t('location.promptBody')}</Body>
            <View style={{ flexDirection: 'row', gap: space.s, marginTop: space.s }}>
              <View style={{ flex: 1 }}>
                <Button title={t('location.share')} onPress={askLocation} />
              </View>
              <View style={{ flex: 1 }}>
                <Button title={t('location.notNow')} onPress={dismissLocation} variant="ghost" />
              </View>
            </View>
          </View>
        ) : null}
        {infoBar}

        {current ? (
          <>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginBottom: space.s }}>
              <Pressable onPress={moreActions} hitSlop={12} accessibilityLabel={t('safety.more')}>
                <Ionicons name="ellipsis-horizontal" size={24} color={colors.textMuted} />
              </Pressable>
            </View>
            <ProfileView p={current} />
          </>
        ) : needsLocation ? (
          <View style={{ marginTop: space.xl }}>
            <Body center>{t('discover.needsLocation')}</Body>
            <Button title={t('location.share')} onPress={askLocation} />
            <Button title={t('discover.removeDistance')} variant="ghost" onPress={() => saveFilters({ ...filters, max_km: undefined })} />
          </View>
        ) : loading ? (
          <ActivityIndicator color={colors.magenta} style={{ marginTop: space.xl }} />
        ) : (
          <View style={{ marginTop: space.xl }}>
            <Text style={{ color: colors.text, fontSize: 20, fontWeight: '700', textAlign: 'center', marginBottom: space.s }}>{t('discover.emptyTitle')}</Text>
            <Body muted center>{count > 0 ? t('discover.emptyWithFilters') : t('discover.empty')}</Body>
            {count > 0 ? <Button title={t('filters.title')} onPress={() => router.push('/filters')} variant="secondary" /> : null}
            <Button title={t('common.retry')} onPress={load} variant="ghost" />
          </View>
        )}
      </ScrollView>

      {current ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: space.m, alignItems: 'center' }}>
          {limitReached && likes ? (
            <Text style={{ color: colors.pink, backgroundColor: colors.surface, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, overflow: 'hidden', marginBottom: space.s, fontSize: 13 }}>
              {t('discover.limitReached', { time: resetTime(likes.resets_at) })}
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', gap: space.xl }}>
            <Pressable
              onPress={() => rate('pass')}
              disabled={busy}
              accessibilityLabel={t('discover.pass')}
              style={({ pressed }) => [roundButton, { borderColor: colors.lilac, backgroundColor: colors.surface }, (pressed || busy) && { opacity: 0.6 }]}
            >
              <Ionicons name="close" size={34} color={colors.lilac} />
            </Pressable>
            <Pressable
              onPress={() => rate('like')}
              disabled={busy || limitReached}
              accessibilityLabel={t('discover.like')}
              style={({ pressed }) => [roundButton, { borderColor: colors.magenta, backgroundColor: colors.magenta }, (pressed || busy || limitReached) && { opacity: 0.45 }]}
            >
              <Ionicons name="heart" size={32} color={colors.text} />
            </Pressable>
          </View>
        </View>
      ) : null}

      <Modal visible={!!match} transparent animationType="fade" onRequestClose={() => setMatch(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(11,6,16,0.92)', alignItems: 'center', justifyContent: 'center', padding: space.l }}>
          {match ? (
            <>
              <View style={{ flexDirection: 'row', marginBottom: space.l }}>
                <Avatar url={me?.photos[0]?.url ?? null} size={96} />
                <View style={{ marginLeft: -16 }}>
                  <Avatar url={match.user.photo_url} size={96} />
                </View>
              </View>
              <Text style={{ color: colors.magenta, fontSize: 32, fontWeight: '800', marginBottom: space.s }}>{t('discover.matchTitle')}</Text>
              <Body center>{t('discover.matchBody', { name: match.user.display_name })}</Body>
              <View style={{ alignSelf: 'stretch', marginTop: space.l }}>
                <Button
                  title={t('discover.writeMessage')}
                  onPress={() => {
                    const id = match.id;
                    setMatch(null);
                    router.push(`/chat/${id}`);
                  }}
                />
                <Button title={t('discover.keepDiscovering')} variant="ghost" onPress={() => setMatch(null)} />
              </View>
            </>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const roundButton = {
  width: 68,
  height: 68,
  borderRadius: 34,
  borderWidth: 2,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  elevation: 4,
};
