import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { formatDuration, localMedia } from '../lib/chatMedia';
import type { Message } from '../lib/social';
import { colors, radius, space } from '../theme';

const MEDIA_WIDTH = 240;

/** Foto in chat: si scarica e si vede subito; toccandola si apre a tutto schermo */
export function PhotoBubble({ message, onOpen }: { message: Message; onOpen: (uri: string) => void }) {
  const { t } = useTranslation();
  const [uri, setUri] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const w = message.media?.width ?? 4;
  const h = message.media?.height ?? 3;
  const height = Math.min(320, Math.max(120, Math.round((MEDIA_WIDTH * h) / w)));

  useEffect(() => {
    let alive = true;
    localMedia(message)
      .then((u) => alive && setUri(u))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [message]);

  return (
    <Pressable onPress={() => uri && onOpen(uri)} accessibilityRole="imagebutton" accessibilityLabel={t('chat.photo')}>
      <View style={{ width: MEDIA_WIDTH, height, borderRadius: radius.s, overflow: 'hidden', backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        {uri ? (
          <Image source={{ uri }} style={{ width: MEDIA_WIDTH, height }} resizeMode="cover" />
        ) : failed ? (
          <Ionicons name="image-outline" size={32} color={colors.textMuted} />
        ) : (
          <ActivityIndicator color={colors.magenta} />
        )}
      </View>
    </Pressable>
  );
}

/** Messaggio vocale: play/pausa, avanzamento e durata */
export function VoiceBubble({ message }: { message: Message }) {
  const { t } = useTranslation();
  const [uri, setUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [wantPlay, setWantPlay] = useState(false);
  const player = useAudioPlayer(uri ? { uri } : null);
  const status = useAudioPlayerStatus(player);

  useEffect(() => {
    if (uri && wantPlay && status.isLoaded) {
      player.play();
      setWantPlay(false);
    }
  }, [uri, wantPlay, status.isLoaded, player]);

  useEffect(() => {
    if (status.didJustFinish) {
      player.pause();
      player.seekTo(0).catch(() => undefined);
    }
  }, [status.didJustFinish, player]);

  const toggle = async () => {
    if (status.playing) {
      player.pause();
      return;
    }
    if (uri) {
      player.play();
      return;
    }
    setLoading(true);
    try {
      setUri(await localMedia(message));
      setWantPlay(true);
    } catch {
      // riprova al prossimo tocco
    } finally {
      setLoading(false);
    }
  };

  const totalMs = status.duration > 0 ? status.duration * 1000 : message.media?.duration_ms ?? 0;
  const progress = totalMs > 0 ? Math.min(1, (status.currentTime * 1000) / totalMs) : 0;
  const shown = status.playing || status.currentTime > 0 ? status.currentTime * 1000 : totalMs;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, width: 220, paddingVertical: 2 }}>
      <Pressable
        onPress={toggle}
        accessibilityRole="button"
        accessibilityLabel={status.playing ? t('chat.pause') : t('chat.play')}
        style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.magenta, alignItems: 'center', justifyContent: 'center' }}
      >
        {loading ? <ActivityIndicator color={colors.text} size="small" /> : <Ionicons name={status.playing ? 'pause' : 'play'} size={20} color={colors.text} />}
      </Pressable>
      <View style={{ flex: 1 }}>
        <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.border, overflow: 'hidden' }}>
          <View style={{ width: `${progress * 100}%`, height: 4, backgroundColor: colors.pink }} />
        </View>
        <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>
          <Ionicons name="mic" size={12} color={colors.textMuted} /> {formatDuration(shown)}
        </Text>
      </View>
    </View>
  );
}

/** Video in chat: riquadro con la durata; toccandolo si scarica e si apre a tutto schermo */
export function VideoBubble({ message, onOpen }: { message: Message; onOpen: (uri: string) => void }) {
  const { t, i18n } = useTranslation();
  const until = message.expires_at
    ? new Date(message.expires_at).toLocaleDateString(i18n.language === 'es' ? 'es-ES' : 'it-IT', { day: 'numeric', month: 'short' })
    : null;
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const open = async () => {
    setLoading(true);
    setFailed(false);
    try {
      onOpen(await localMedia(message));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };
  return (
    <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={t('chat.playVideo')}>
      <View style={{ width: MEDIA_WIDTH, height: 150, borderRadius: radius.s, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        {loading ? (
          <ActivityIndicator color={colors.magenta} />
        ) : (
          <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: 'rgba(224,64,251,0.85)', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={failed ? 'refresh' : 'play'} size={28} color={colors.text} />
          </View>
        )}
        <Text style={{ position: 'absolute', left: 10, bottom: 8, color: colors.text, fontSize: 12 }}>
          <Ionicons name="videocam" size={12} color={colors.text} /> {formatDuration(message.media?.duration_ms)}
        </Text>
        {until ? (
          <Text style={{ position: 'absolute', right: 10, bottom: 8, color: colors.textMuted, fontSize: 12 }}>
            <Ionicons name="time-outline" size={12} color={colors.textMuted} /> {t('chat.videoUntil', { date: until })}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

function CloseButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('common.close')}
      hitSlop={12}
      style={{ position: 'absolute', top: insets.top + space.s, right: space.m, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' }}
    >
      <Ionicons name="close" size={26} color={colors.text} />
    </Pressable>
  );
}

/** Foto a tutto schermo */
export function PhotoViewer({ uri, onClose }: { uri: string | null; onClose: () => void }) {
  return (
    <Modal visible={!!uri} transparent={false} animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        {uri ? <Image source={{ uri }} style={{ flex: 1 }} resizeMode="contain" /> : null}
        <CloseButton onPress={onClose} />
      </View>
    </Modal>
  );
}

function VideoPlayerView({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.play();
  });
  return <VideoView player={player} style={{ flex: 1 }} contentFit="contain" nativeControls />;
}

/** Video a tutto schermo con i controlli del sistema */
export function VideoViewer({ uri, onClose }: { uri: string | null; onClose: () => void }) {
  return (
    <Modal visible={!!uri} transparent={false} animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        {uri ? <VideoPlayerView uri={uri} /> : null}
        <CloseButton onPress={onClose} />
      </View>
    </Modal>
  );
}
