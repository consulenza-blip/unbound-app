import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { useNotifications } from '../lib/notifications';
import { colors, radius, space } from '../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export function HeaderIcon({ name, onPress, label, badge }: { name: IconName; onPress: () => void; label: string; badge?: string | null }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} style={{ paddingHorizontal: space.s + 2 }} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={name} size={24} color={colors.text} />
      {badge ? (
        <View style={{ position: 'absolute', top: -4, right: 2, minWidth: 18, height: 18, borderRadius: radius.pill, backgroundColor: colors.magenta, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
          <Text style={{ color: colors.text, fontSize: 11, fontWeight: '700' }}>{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Campanella con il numero di notifiche non lette */
export function NotificationBell() {
  const { t } = useTranslation();
  const router = useRouter();
  const { unread } = useNotifications();
  return (
    <HeaderIcon
      name={unread > 0 ? 'notifications' : 'notifications-outline'}
      onPress={() => router.push('/notifications')}
      label={t('notifications.title')}
      badge={unread > 0 ? (unread > 99 ? '99+' : String(unread)) : null}
    />
  );
}

/** Icone a destra nell'intestazione: altre icone della schermata e, per ultima, la campanella */
export function HeaderRight({ children }: { children?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: space.s }}>
      {children}
      <NotificationBell />
    </View>
  );
}
