import React from 'react';
import type { ColorValue } from 'react-native';
import { Tabs } from 'expo-router/tabs';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../../lib/auth';
import { useMatches, useMatchesPolling } from '../../../lib/matchesStore';
import { useNotificationsPolling, usePushNotifications } from '../../../lib/notifications';
import { HeaderRight } from '../../../components/HeaderIcons';
import { colors } from '../../../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const icon = (on: IconName, off: IconName) =>
  function TabIcon({ color, focused, size }: { color: ColorValue; focused: boolean; size: number }) {
    return <Ionicons name={focused ? on : off} color={color as string} size={size} />;
  };

export default function TabsLayout() {
  const { t } = useTranslation();
  const { status } = useAuth();
  useMatchesPolling(status === 'signedIn');
  useNotificationsPolling(status === 'signedIn');
  usePushNotifications(status === 'signedIn');
  const { matches } = useMatches();
  const unread = (matches ?? []).reduce((n, m) => n + m.unread, 0);

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        headerTitleStyle: { fontWeight: '700' },
        sceneStyle: { backgroundColor: colors.bg },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.magenta,
        tabBarInactiveTintColor: colors.textMuted,
        headerRight: () => <HeaderRight />,
      }}
    >
      <Tabs.Screen name="discover" options={{ title: t('tabs.discover'), tabBarIcon: icon('compass', 'compass-outline') }} />
      <Tabs.Screen name="community" options={{ title: t('tabs.community'), tabBarIcon: icon('people', 'people-outline') }} />
      <Tabs.Screen name="events" options={{ title: t('tabs.events'), tabBarIcon: icon('calendar', 'calendar-outline') }} />
      <Tabs.Screen
        name="matches"
        options={{
          title: t('tabs.matches'),
          tabBarIcon: icon('chatbubbles', 'chatbubbles-outline'),
          tabBarBadge: unread > 0 ? (unread > 99 ? '99+' : unread) : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.magenta, color: colors.text },
        }}
      />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile'), tabBarIcon: icon('person', 'person-outline') }} />
    </Tabs>
  );
}
