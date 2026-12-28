import '../lib/i18n';
import '../lib/webAlert';
import React, { useEffect } from 'react';
import { Platform, View } from 'react-native';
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
  // Fase 3b: dopo il profilo, la verifica della persona (se il server la richiede)
  const needsVerify = completed && !!me?.verification_required && !me?.verified;

  useEffect(() => {
    if (status === 'loading' || status === 'offline') return;
    const group = segments[0];
    const screen = (segments as string[])[1];
    if (status === 'signedOut') {
      // Sul computer (app web) si entra solo con il codice QR, come WhatsApp Web
      if (Platform.OS === 'web') {
        if (group !== '(auth)' || screen !== 'link') router.replace('/link');
      } else if (group !== '(auth)') router.replace('/welcome');
    } else if (!completed) {
      if (group !== '(onboarding)' || screen === 'verify') router.replace('/setup-profile');
    } else if (needsVerify) {
      if (group !== '(onboarding)' || screen !== 'verify') router.replace('/verify');
    } else if (group !== '(main)') {
      router.replace('/discover');
    }
  }, [status, completed, needsVerify, segments, router]);

  const stack = <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
  // Nel browser del computer l'app resta una colonna centrata, come sul telefono
  if (Platform.OS !== 'web') return stack;
  return (
    <View style={{ flex: 1, backgroundColor: '#05030A', alignItems: 'center' }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 560, backgroundColor: colors.bg }}>{stack}</View>
    </View>
  );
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
