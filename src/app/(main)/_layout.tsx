import React from 'react';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth';
import { Loading } from '../../components/ui';
import { colors } from '../../theme';

export default function MainLayout() {
  const { t } = useTranslation();
  const { status } = useAuth();
  // Nessuna richiesta alle API prima che l'accesso sia confermato
  if (status !== 'signedIn') return <Loading />;
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="home" options={{ headerShown: false }} />
      <Stack.Screen name="edit-profile" options={{ title: t('home.editProfile') }} />
      <Stack.Screen name="photos" options={{ title: t('home.managePhotos') }} />
      <Stack.Screen name="settings" options={{ title: t('settings.title') }} />
      <Stack.Screen name="filters" options={{ title: t('filters.title') }} />
      <Stack.Screen name="chat/[id]" options={{ title: '' }} />
      <Stack.Screen name="user/[id]" options={{ title: '' }} />
      <Stack.Screen name="report" options={{ title: t('report.title'), presentation: 'modal' }} />
      <Stack.Screen name="blocked" options={{ title: t('blocked.title') }} />
      <Stack.Screen name="delete-account" options={{ title: t('deleteAccount.title') }} />
      <Stack.Screen name="group/[id]" options={{ title: '' }} />
      <Stack.Screen name="group-new" options={{ title: t('groups.newTitle') }} />
      <Stack.Screen name="groups-review" options={{ title: t('groups.reviewTitle') }} />
      <Stack.Screen name="post/[id]" options={{ title: t('posts.title') }} />
      <Stack.Screen name="post-new" options={{ title: t('posts.new') }} />
      <Stack.Screen name="event/[id]" options={{ title: '' }} />
      <Stack.Screen name="event-edit" options={{ title: '' }} />
      <Stack.Screen name="notifications" options={{ title: t('notifications.title') }} />
      <Stack.Screen name="notification-settings" options={{ title: t('notifications.title') }} />
      <Stack.Screen name="video-record" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
      <Stack.Screen name="linked-devices" options={{ title: t('linked.title') }} />
      <Stack.Screen name="scan-qr" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
    </Stack>
  );
}
