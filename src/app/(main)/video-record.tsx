import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { formatDuration, LIMITS, setPendingMedia } from '../../lib/chatMedia';
import { Body, Button, Screen } from '../../components/ui';
import { colors, space } from '../../theme';

/**
 * Registra un video per la chat: massimo 60 secondi, 720p con bitrate contenuto
 * (circa 20 MB al minuto), così l'invio resta leggero anche con i dati del telefono.
 */
export default function VideoRecord() {
  const { t } = useTranslation();
  const router = useRouter();
  const matchId = Number(useLocalSearchParams<{ matchId: string }>().matchId);
  const [cam, requestCam] = useCameraPermissions();
  const [mic, requestMic] = useMicrophonePermissions();
  const camera = useRef<CameraView>(null);
  const [facing, setFacing] = useState<'front' | 'back'>('front');
  const [ready, setReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef(0);

  useEffect(() => {
    if (!recording) return undefined;
    const id = setInterval(() => setElapsed(Date.now() - startedAt.current), 250);
    return () => clearInterval(id);
  }, [recording]);

  if (Platform.OS === 'web') {
    return (
      <Screen>
        <Body>{t('chat.recordingUnavailable')}</Body>
        <Button title={t('common.back')} onPress={() => router.back()} />
      </Screen>
    );
  }

  if (!cam?.granted || !mic?.granted) {
    return (
      <Screen>
        <Body>{t('chat.cameraAndMicNeeded')}</Body>
        <Button
          title={t('chat.allow')}
          onPress={async () => {
            const c = cam?.granted ? cam : await requestCam();
            const m = mic?.granted ? mic : await requestMic();
            if (!c.granted || !m.granted) router.back();
          }}
        />
        <Button title={t('common.cancel')} variant="ghost" onPress={() => router.back()} />
      </Screen>
    );
  }

  const start = async () => {
    if (!camera.current || recording) return;
    setRecording(true);
    startedAt.current = Date.now();
    setElapsed(0);
    try {
      const video = await camera.current.recordAsync({
        maxDuration: LIMITS.videoMs / 1000,
        maxFileSize: LIMITS.videoBytes,
        ...(Platform.OS === 'ios' ? { codec: 'avc1' as const } : {}),
      });
      const durationMs = Math.min(LIMITS.videoMs, Date.now() - startedAt.current);
      if (video?.uri) {
        setPendingMedia({ matchId, kind: 'video', file: { uri: video.uri, name: 'video.mp4', type: 'video/mp4' }, durationMs });
      }
      router.back();
    } catch {
      setRecording(false);
    }
  };

  const stop = () => camera.current?.stopRecording();

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView
        ref={camera}
        style={{ flex: 1 }}
        mode="video"
        facing={facing}
        videoQuality="720p"
        videoBitrate={2_500_000}
        onCameraReady={() => setReady(true)}
      />
      <SafeAreaView style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'space-between' }} pointerEvents="box-none">
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: space.m }}>
          <Pressable onPress={() => (recording ? stop() : router.back())} accessibilityRole="button" accessibilityLabel={t('common.close')} hitSlop={12}>
            <Ionicons name="close" size={30} color={colors.text} />
          </Pressable>
          <Text style={{ color: recording ? colors.error : colors.text, fontSize: 16, fontWeight: '700' }}>
            {recording ? `● ${formatDuration(elapsed)} / ${formatDuration(LIMITS.videoMs)}` : t('chat.recordHint')}
          </Text>
          <Pressable
            onPress={() => setFacing((f) => (f === 'front' ? 'back' : 'front'))}
            disabled={recording}
            accessibilityRole="button"
            accessibilityLabel={t('chat.switchCamera')}
            hitSlop={12}
            style={{ opacity: recording ? 0.3 : 1 }}
          >
            <Ionicons name="camera-reverse-outline" size={30} color={colors.text} />
          </Pressable>
        </View>
        <View style={{ alignItems: 'center', paddingBottom: space.xl }}>
          <Pressable
            onPress={recording ? stop : start}
            disabled={!ready}
            accessibilityRole="button"
            accessibilityLabel={recording ? t('chat.stopRecording') : t('chat.startRecording')}
            style={{ width: 78, height: 78, borderRadius: 39, borderWidth: 4, borderColor: colors.text, alignItems: 'center', justifyContent: 'center', opacity: ready ? 1 : 0.4 }}
          >
            <View style={recording ? { width: 30, height: 30, borderRadius: 6, backgroundColor: colors.error } : { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.error }} />
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}
