import React from 'react';
import { ActivityIndicator, Alert, Image, Pressable, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { authHeaders } from '../lib/api';
import { eventBadge, eventWhen, type EventItem, type Group } from '../lib/community';
import { currentLanguage, optionLabel } from '../lib/i18n';
import { messageTime, type MiniUser } from '../lib/social';
import { colors, radius, space } from '../theme';
import { Avatar } from './ProfileView';
import { Tag } from './ui';

/** «Alicante, Spagna», oppure «Online / ovunque» se il gruppo non ha un luogo */
export function groupPlace(g: Pick<Group, 'city' | 'country'>, online: string): string {
  const parts = [g.city, g.country ? optionLabel('country', g.country) : null].filter(Boolean);
  return parts.length ? parts.join(', ') : online;
}

export function GroupStatusTag({ group }: { group: Group }) {
  const { t } = useTranslation();
  if (group.status === 'pending') return <Tag label={t('groups.statusPending')} />;
  if (group.status === 'rejected') return <Tag label={t('groups.statusRejected')} tone="warning" />;
  if (group.status === 'closed') return <Tag label={t('groups.statusClosed')} tone="warning" />;
  if (group.joined) return <Tag label={t('groups.joined')} tone="accent" />;
  return null;
}

/** Foto, nome e ora di chi ha scritto */
export function AuthorRow({ author, createdAt, onPress, size = 36 }: { author: MiniUser | null; createdAt: string; onPress?: () => void; size?: number }) {
  const { t } = useTranslation();
  return (
    <Pressable onPress={author ? onPress : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }} disabled={!author || !onPress}>
      <Avatar url={author?.photo_url ?? null} size={size} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontWeight: '700' }} numberOfLines={1}>{author?.display_name ?? t('community.deletedUser')}</Text>
        <Text style={{ color: colors.textMuted, fontSize: 12 }}>{messageTime(createdAt)}</Text>
      </View>
    </Pressable>
  );
}

/** Menu di azioni (segnala, elimina…) come finestra di scelta del sistema */
export function actionMenu(title: string, actions: { label: string; onPress: () => void; destructive?: boolean }[], cancel: string) {
  Alert.alert(title, undefined, [
    ...actions.map((a) => ({ text: a.label, onPress: a.onPress, style: a.destructive ? ('destructive' as const) : ('default' as const) })),
    { text: cancel, style: 'cancel' as const },
  ]);
}

/** Campo di testo con il pulsante di invio, in fondo alla schermata */
export function Composer({ value, onChange, onSend, sending, placeholder, maxLength }: { value: string; onChange: (v: string) => void; onSend: () => void; sending: boolean; placeholder: string; maxLength: number }) {
  const { t } = useTranslation();
  const canSend = value.trim().length > 0 && !sending;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.s, padding: space.s, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.bg }}>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        multiline
        maxLength={maxLength}
        style={{ flex: 1, maxHeight: 120, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.m, paddingHorizontal: space.m, paddingVertical: 10, color: colors.text, fontSize: 16 }}
      />
      <Pressable
        onPress={canSend ? onSend : undefined}
        accessibilityRole="button"
        accessibilityLabel={t('community.send')}
        style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: canSend ? colors.magenta : colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}
      >
        {sending ? <ActivityIndicator color={colors.text} /> : <Ionicons name="send" size={20} color={colors.text} />}
      </Pressable>
    </View>
  );
}

/** Copertina di un evento (le immagini richiedono l'accesso) */
export function EventCover({ url, height = 160, radiusTop = true }: { url: string | null; height?: number; radiusTop?: boolean }) {
  const r = radiusTop ? { borderTopLeftRadius: radius.m, borderTopRightRadius: radius.m } : {};
  if (!url) {
    return (
      <View style={[{ height: height * 0.55, backgroundColor: colors.deepPurple, alignItems: 'center', justifyContent: 'center' }, r]}>
        <Ionicons name="sparkles-outline" size={32} color={colors.lilac} />
      </View>
    );
  }
  return <Image source={{ uri: url, headers: authHeaders() }} style={[{ height, width: '100%', backgroundColor: colors.surfaceAlt }, r]} resizeMode="cover" />;
}

export function EventStatusTag({ event }: { event: EventItem }) {
  const { t } = useTranslation();
  if (event.status === 'cancelled') return <Tag label={t('events.cancelled')} tone="warning" />;
  if (event.past) return <Tag label={t('events.past')} />;
  if (event.going) return <Tag label={t('events.going')} tone="success" />;
  if (event.spots_left === 0) return <Tag label={t('events.full')} tone="warning" />;
  return null;
}

export function EventCard({ event, onPress }: { event: EventItem; onPress: () => void }) {
  const { t } = useTranslation();
  const lang = currentLanguage();
  const badge = eventBadge(event.starts_at, lang);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [{ marginHorizontal: space.l, marginTop: space.m, backgroundColor: colors.surface, borderRadius: radius.m, borderWidth: 1, borderColor: colors.border }, pressed && { opacity: 0.7 }, event.status === 'cancelled' && { opacity: 0.6 }]}
    >
      <EventCover url={event.cover_url} height={140} />
      <View style={{ flexDirection: 'row', gap: space.m, padding: space.m }}>
        <View style={{ width: 48, alignItems: 'center', alignSelf: 'flex-start', paddingVertical: 4, borderRadius: radius.s, backgroundColor: colors.deepPurple }}>
          <Text style={{ color: colors.text, fontSize: 20, fontWeight: '800' }}>{badge.day}</Text>
          <Text style={{ color: colors.magenta, fontSize: 11, fontWeight: '700' }}>{badge.month}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', gap: space.s, alignItems: 'flex-start' }}>
            <Text style={{ color: colors.text, fontSize: 17, fontWeight: '700', flex: 1 }} numberOfLines={2}>{event.title}</Text>
            <EventStatusTag event={event} />
          </View>
          <Text style={{ color: colors.lilac }}>{eventWhen(event.starts_at, lang)}</Text>
          <Text style={{ color: colors.textMuted }} numberOfLines={1}>{event.venue} · {event.city}</Text>
          <Text style={{ color: colors.textMuted, fontSize: 13 }}>
            {optionLabel('event_category', event.category)} · {t('events.participants', { count: event.participants })}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
