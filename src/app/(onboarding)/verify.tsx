import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useCameraPermissions } from 'expo-camera';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/i18n';
import { Liveness, randomSteps, type FaceLike, type LivenessState, type Step } from '../../lib/liveness';
import type { Me } from '../../lib/types';
import { Body, Button, ErrorBanner, Screen, Title } from '../../components/ui';
import { colors, space } from '../../theme';

const TIME_LIMIT_MS = 60_000;

/** In Expo Go e nel browser la fotocamera con il riconoscimento del volto non c'è */
const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const cameraAvailable = Platform.OS !== 'web' && !isExpoGo;

// Il modulo della fotocamera si carica solo dove esiste (nell'app installata)
type CameraComponent = React.ComponentType<{ active: boolean; onFaces: (f: FaceLike[]) => void; onError: (m: string) => void }>;
const LivenessCamera: CameraComponent | null = cameraAvailable
  ? (require('../../components/LivenessCamera') as { default: CameraComponent }).default // eslint-disable-line @typescript-eslint/no-require-imports
  : null;

type Phase = 'intro' | 'running' | 'failed' | 'saving';

/** Verifica all'iscrizione che la persona sia reale: tre movimenti davanti alla fotocamera frontale */
export default function Verify() {
  const { t } = useTranslation();
  const { setMe, signOut } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const [phase, setPhase] = useState<Phase>('intro');
  const [state, setState] = useState<LivenessState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const engine = useRef<Liveness | null>(null);
  const steps = useRef<Step[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stopTimer, []);

  const save = useCallback(
    async (body: { method: string; steps?: Step[] }) => {
      setPhase('saving');
      setError(null);
      try {
        const me = await api<Me>('/me/verification', { method: 'POST', body });
        setMe(me); // _layout.tsx porta a Scopri
      } catch (e) {
        setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
        setPhase('intro');
      }
    },
    [setMe],
  );

  const start = async () => {
    setError(null);
    if (!permission?.granted) {
      const p = await requestPermission();
      if (!p.granted) {
        setError(t('verify.cameraDenied'));
        return;
      }
    }
    steps.current = randomSteps(3);
    engine.current = new Liveness(steps.current);
    setState(engine.current.update([], Date.now()));
    setPhase('running');
    stopTimer();
    timer.current = setTimeout(() => setPhase((p) => (p === 'running' ? 'failed' : p)), TIME_LIMIT_MS);
  };

  const onFaces = useCallback(
    (faces: FaceLike[]) => {
      const e = engine.current;
      if (!e) return;
      const s = e.update(faces, Date.now());
      setState((prev) => (prev && prev.prompt === s.prompt && prev.done === s.done && prev.finished === s.finished ? prev : s));
      if (s.finished) {
        engine.current = null;
        stopTimer();
        save({ method: 'device_liveness', steps: steps.current });
      }
    },
    [save],
  );

  const onCameraError = useCallback(
    (message: string) => {
      stopTimer();
      engine.current = null;
      setError(t('verify.cameraError', { message }));
      setPhase('intro');
    },
    [t],
  );

  if (phase === 'running' && LivenessCamera) {
    const prompt = state?.prompt ?? 'lookStraight';
    return (
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <LivenessCamera active onFaces={onFaces} onError={onCameraError} />
        <SafeAreaView style={{ flex: 1, justifyContent: 'space-between' }} pointerEvents="box-none">
          <View style={{ padding: space.l, backgroundColor: 'rgba(11,6,16,0.75)' }}>
            <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800', textAlign: 'center' }}>{t(`verify.prompt.${prompt}`)}</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: space.s, marginTop: space.m }}>
              {Array.from({ length: state?.total ?? 3 }).map((_, i) => (
                <View key={i} style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: i < (state?.done ?? 0) ? colors.magenta : colors.border }} />
              ))}
            </View>
          </View>
          <View pointerEvents="none" style={{ alignSelf: 'center', width: 250, height: 330, borderRadius: 160, borderWidth: 3, borderColor: colors.magenta, opacity: 0.8 }} />
          <View style={{ padding: space.l, alignItems: 'center' }}>
            <Pressable
              onPress={() => {
                stopTimer();
                engine.current = null;
                setPhase('intro');
              }}
              accessibilityRole="button"
              style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, paddingVertical: 12, paddingHorizontal: space.l, borderRadius: 999, backgroundColor: 'rgba(11,6,16,0.75)' }}
            >
              <Ionicons name="close" size={20} color={colors.text} />
              <Text style={{ color: colors.text, fontSize: 16 }}>{t('common.cancel')}</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <Screen>
      <View style={{ alignItems: 'center', marginTop: space.l }}>
        <Ionicons name="scan-circle-outline" size={84} color={colors.magenta} />
      </View>
      <Title>{t('verify.title')}</Title>
      <Body>{t('verify.intro')}</Body>
      <Body muted>{t('verify.privacy')}</Body>
      {phase === 'failed' ? <ErrorBanner message={t('verify.failed')} /> : null}
      <ErrorBanner message={error} />
      {cameraAvailable ? (
        <Button title={phase === 'failed' ? t('common.retry') : t('verify.start')} onPress={start} loading={phase === 'saving'} />
      ) : (
        <>
          <Body muted>{t('verify.unavailable')}</Body>
          <Button title={t('verify.skipForTests')} variant="secondary" onPress={() => save({ method: 'test_skip' })} loading={phase === 'saving'} />
        </>
      )}
      <Button title={t('settings.logout')} variant="ghost" onPress={() => signOut()} />
    </Screen>
  );
}
