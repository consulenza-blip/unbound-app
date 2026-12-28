import React, { useRef, useState } from 'react';
import { Alert, Platform, Pressable, Text, View } from 'react-native';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/i18n';
import { Body, Button, Screen } from '../../components/ui';
import { colors, space } from '../../theme';

/** Il telefono inquadra il codice QR mostrato dal computer e, dopo la conferma, lo collega */
export default function ScanQr() {
  const { t } = useTranslation();
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  const handled = useRef(false);

  if (Platform.OS === 'web') {
    return (
      <Screen>
        <Body>{t('linked.scanUnavailable')}</Body>
        <Button title={t('common.back')} onPress={() => router.back()} />
      </Screen>
    );
  }

  if (!permission?.granted) {
    return (
      <Screen>
        <Body>{t('linked.cameraNeeded')}</Body>
        <Button
          title={t('chat.allow')}
          onPress={async () => {
            const p = await requestPermission();
            if (!p.granted) router.back();
          }}
        />
        <Button title={t('common.cancel')} variant="ghost" onPress={() => router.back()} />
      </Screen>
    );
  }

  const resume = () => {
    handled.current = false;
    setBusy(false);
  };

  const fail = (e: unknown) =>
    Alert.alert(t('linked.title'), errorMessage(e instanceof ApiError ? e.code : 'generic'), [{ text: 'OK', onPress: resume }]);

  const onScan = async ({ data }: BarcodeScanningResult) => {
    if (handled.current) return;
    if (!data.startsWith('UNBOUND1:')) return; // altri codici QR: si ignorano
    handled.current = true;
    setBusy(true);
    try {
      const info = await api<{ label: string }>('/auth/qr/inspect', { method: 'POST', body: { qr: data } });
      Alert.alert(t('linked.confirmTitle'), t('linked.confirmBody', { label: info.label }), [
        { text: t('common.cancel'), style: 'cancel', onPress: () => router.back() },
        {
          text: t('linked.confirm'),
          onPress: async () => {
            try {
              await api('/auth/qr/approve', { method: 'POST', body: { qr: data } });
              Alert.alert(t('linked.doneTitle'), t('linked.doneBody', { label: info.label }), [{ text: 'OK', onPress: () => router.back() }]);
            } catch (e) {
              fail(e);
            }
          },
        },
      ]);
    } catch (e) {
      fail(e);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={busy ? undefined : onScan} />
      <SafeAreaView style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'space-between' }} pointerEvents="box-none">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.m, backgroundColor: 'rgba(11,6,16,0.75)' }}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t('common.close')} hitSlop={12}>
            <Ionicons name="close" size={30} color={colors.text} />
          </Pressable>
          <Text style={{ flex: 1, color: colors.text, fontSize: 16 }}>{t('linked.scanHint')}</Text>
        </View>
        <View pointerEvents="none" style={{ alignSelf: 'center', width: 250, height: 250, borderRadius: 18, borderWidth: 3, borderColor: colors.magenta }} />
        <View style={{ padding: space.l, backgroundColor: 'rgba(11,6,16,0.75)' }}>
          <Text style={{ color: colors.textMuted, textAlign: 'center' }}>{t('linked.scanSafety')}</Text>
        </View>
      </SafeAreaView>
    </View>
  );
}
