import '../lib/i18n';
import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../lib/auth';
import { colors } from '../theme';

/** Porta l'utente nella sezione giusta: accesso, onboarding oppure app */
function Gate() {
  const { status, me } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const completed = !!me?.profile.completed;

  useEffect(() => {
    if (status === 'loading' || status === 'offline') return;
    const group = segments[0];
    if (status === 'signedOut') {
      if (group !== '(auth)') router.replace('/welcome');
    } else if (!completed) {
      if (group !== '(onboarding)') router.replace('/setup-profile');
    } else if (group !== '(main)') {
      router.replace('/discover');
    }
  }, [status, completed, segments, router]);

  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        <Gate />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
