import React, { useCallback, useLayoutEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import { community, eventTime, eventWhen, type EventItem } from '../../../lib/community';
import { currentLanguage, errorMessage, optionLabel } from '../../../lib/i18n';
import { actionMenu, EventCover, EventStatusTag } from '../../../components/Community';
import { HeaderIcon } from '../../../components/HeaderIcons';
import { Avatar } from '../../../components/ProfileView';
import { Body, Button, Checkbox, EmptyState, ErrorBanner, Loading, SectionLabel, Tag } from '../../../components/ui';
import { colors, radius, space } from '../../../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function InfoRow({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.s, alignItems: 'flex-start' }}>
      <Ionicons name={icon} size={18} color={colors.lilac} style={{ marginTop: 2 }} />
      <Text style={{ color: colors.text, fontSize: 15, flex: 1, lineHeight: 22 }}>{children}</Text>
    </View>
  );
}

export default function EventScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const { me } = useAuth();
  const isAdmin = me?.role === 'admin';
  const lang = currentLanguage();
  const id = Number(useLocalSearchParams<{ id: string }>().id);

  const [event, setEvent] = useState<EventItem | null>(null);
  const [visible, setVisible] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const e = (await community.event(id)).event;
      setEvent(e);
      if (e.going && e.visible !== null) setVisible(e.visible);
      setError(null);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'generic';
      if (code === 'not_found') setGone(true);
      else setError(errorMessage(code));
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await load();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'generic';
      setError(errorMessage(code));
      if (code === 'event_full' || code === 'event_closed') load();
    } finally {
      setBusy(false);
    }
  };

  const cancelEvent = () =>
    Alert.alert(t('events.cancelTitle'), t('events.cancelBody'), [
      { text: t('common.back'), style: 'cancel' },
      { text: t('events.cancelEvent'), style: 'destructive', onPress: () => run(() => community.cancelEvent(id)) },
    ]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: '',
      headerRight: event
        ? () => (
            <HeaderIcon
              name="ellipsis-horizontal"
              label={t('community.more')}
              onPress={() =>
                actionMenu(
                  event.title,
                  [
                    ...(isAdmin && event.status === 'active'
                      ? [
                          { label: t('events.edit'), onPress: () => router.push({ pathname: '/event-edit', params: { id: String(id) } }) },
                          { label: t('events.cancelEvent'), onPress: cancelEvent, destructive: true },
                        ]
                      : []),
                    ...(!isAdmin ? [{ label: t('events.report'), onPress: () => router.push({ pathname: '/report', params: { eventId: String(id), name: event.title } }) }] : []),
                  ],
                  t('common.cancel'),
                )
              }
            />
          )
        : undefined,
    });
  });

  if (gone) return <EmptyState title={t('events.goneTitle')} body={t('events.gone')} />;
  if (!event) return error ? <View style={{ padding: space.l }}><ErrorBanner message={error} /></View> : <Loading />;

  const open = event.status === 'active' && !event.past;
  const full = event.spots_left === 0 && !event.going;
  const when = event.ends_at
    ? `${eventWhen(event.starts_at, lang)} – ${new Date(event.ends_at).toDateString() === new Date(event.starts_at).toDateString() ? eventTime(event.ends_at, lang) : eventWhen(event.ends_at, lang)}`
    : eventWhen(event.starts_at, lang);

  return (
    <ScrollView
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
    >
      <EventCover url={event.cover_url} height={220} radiusTop={false} />
      <View style={{ padding: space.l, gap: space.m }}>
        <View style={{ flexDirection: 'row', gap: space.s, flexWrap: 'wrap' }}>
          <Tag label={optionLabel('event_category', event.category)} tone="accent" />
          <EventStatusTag event={event} />
        </View>
        <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800' }}>{event.title}</Text>
        {event.status === 'cancelled' ? <ErrorBanner message={t('events.cancelledInfo')} /> : null}
        <View style={{ gap: space.s }}>
          <InfoRow icon="time-outline">{when}</InfoRow>
          <InfoRow icon="location-outline">
            {event.venue}, {event.city} ({optionLabel('country', event.country)})
          </InfoRow>
          <InfoRow icon="megaphone-outline">{t('events.organizedBy', { name: event.organizer_name })}</InfoRow>
          <InfoRow icon="people-outline">
            {t('events.participants', { count: event.participants })}
            {event.spots_left !== null ? ` · ${t('events.spotsLeft', { count: event.spots_left })}` : ''}
          </InfoRow>
        </View>
        {event.description ? <Body>{event.description}</Body> : null}

        <ErrorBanner message={error} />

        {event.going ? (
          <View style={{ backgroundColor: colors.surface, borderRadius: radius.m, borderWidth: 1, borderColor: colors.success, padding: space.m, gap: space.s }}>
            <Text style={{ color: colors.success, fontWeight: '700', fontSize: 16 }}>✓ {t('events.youreGoing')}</Text>
            {open ? (
              <>
                <Checkbox checked={visible} onChange={(v) => { setVisible(v); run(() => community.rsvp(id, v)); }}>
                  {t('events.showMe')}
                </Checkbox>
                <Button title={t('events.notGoing')} variant="ghost" onPress={() => run(() => community.unrsvp(id))} loading={busy} />
              </>
            ) : null}
          </View>
        ) : open ? (
          <View style={{ gap: space.s }}>
            <Checkbox checked={visible} onChange={setVisible}>{t('events.showMe')}</Checkbox>
            <Button title={full ? t('events.full') : t('events.join')} onPress={() => run(() => community.rsvp(id, visible))} loading={busy} disabled={full} />
          </View>
        ) : null}

        <SectionLabel>{t('events.attendees')}</SectionLabel>
        {event.attendees === null || event.attendees === undefined ? (
          <Body muted>{t('events.attendeesHidden')}</Body>
        ) : event.attendees.length === 0 ? (
          <Body muted>{t('events.attendeesNone')}</Body>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.m }}>
            {event.attendees.map((a) => (
              <Pressable key={a.id} onPress={() => a.id !== me?.id && router.push(`/user/${a.id}`)} style={{ width: 72, alignItems: 'center', gap: 4 }}>
                <Avatar url={a.photo_url} size={56} />
                <Text style={{ color: colors.text, fontSize: 12 }} numberOfLines={1}>{a.id === me?.id ? t('events.you') : a.display_name}</Text>
              </Pressable>
            ))}
          </View>
        )}
        {event.attendees && event.participants > event.attendees.length ? (
          <Body muted>{t('events.attendeesPrivate', { count: event.participants - event.attendees.length })}</Body>
        ) : null}

        {isAdmin && event.status === 'active' ? (
          <View style={{ marginTop: space.m }}>
            <Button title={t('events.edit')} variant="secondary" onPress={() => router.push({ pathname: '/event-edit', params: { id: String(id) } })} />
            <Button title={t('events.cancelEvent')} variant="danger" onPress={cancelEvent} />
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}
