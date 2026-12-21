import React, { useCallback } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../lib/i18n';
import { markAllNotificationsRead, notificationPath, refreshNotifications, useNotifications, type AppNotification } from '../../lib/notifications';
import { messageTime } from '../../lib/social';
import { EmptyState, ErrorBanner, Loading } from '../../components/ui';
import { colors, radius, space } from '../../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const ICONS: Record<string, IconName> = {
  match_new: 'heart',
  group_pending: 'shield-checkmark-outline',
  group_approved: 'people',
  group_rejected: 'people-outline',
  comment_new: 'chatbox-ellipses-outline',
  event_new: 'calendar',
  event_changed: 'calendar-outline',
  event_cancelled: 'close-circle-outline',
  event_reminder: 'alarm-outline',
};

export default function Notifications() {
  const { t } = useTranslation();
  const router = useRouter();
  const { items, error, loading } = useNotifications();

  // All'apertura: elenco aggiornato e tutto segnato come letto
  useFocusEffect(
    useCallback(() => {
      refreshNotifications().then(markAllNotificationsRead);
    }, []),
  );

  if (items === null && !error) return <Loading />;

  const text = (n: AppNotification) => {
    const d = n.data;
    const values = { name: d.name ?? '', title: d.title ?? '', city: d.city ?? '', group: d.group ?? '', by: d.by ?? '' };
    return t(`notifications.types.${n.type}`, { ...values, defaultValue: t('notifications.types.other') });
  };

  const row = ({ item }: { item: AppNotification }) => {
    const path = notificationPath(item);
    return (
      <Pressable
        onPress={path ? () => router.push(path as never) : undefined}
        style={({ pressed }) => [{ flexDirection: 'row', gap: space.m, paddingHorizontal: space.l, paddingVertical: space.m, alignItems: 'flex-start' }, !item.read && { backgroundColor: colors.surface }, pressed && { opacity: 0.7 }]}
      >
        <View style={{ width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.deepPurple, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={ICONS[item.type] ?? 'notifications-outline'} size={20} color={colors.magenta} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: colors.text, fontSize: 15, lineHeight: 21, fontWeight: item.read ? '400' : '600' }}>{text(item)}</Text>
          {item.type === 'group_rejected' && item.data.note ? <Text style={{ color: colors.textMuted }}>«{String(item.data.note)}»</Text> : null}
          <Text style={{ color: colors.textMuted, fontSize: 12 }}>{messageTime(item.created_at)}</Text>
        </View>
      </Pressable>
    );
  };

  return (
    <FlatList
      data={items ?? []}
      keyExtractor={(n) => String(n.id)}
      renderItem={row}
      contentContainerStyle={{ paddingVertical: space.s, flexGrow: 1 }}
      refreshControl={<RefreshControl refreshing={loading && items !== null} onRefresh={refreshNotifications} tintColor={colors.magenta} colors={[colors.magenta]} />}
      ListHeaderComponent={error ? <View style={{ paddingHorizontal: space.l }}><ErrorBanner message={errorMessage(error)} /></View> : undefined}
      ListEmptyComponent={<EmptyState title={t('notifications.emptyTitle')} body={t('notifications.empty')} />}
    />
  );
}
