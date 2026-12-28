import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, FlatList, Image, KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../../lib/api';
import { errorMessage } from '../../../lib/i18n';
import { dropMatch, markMatchRead, refreshMatches } from '../../../lib/matchesStore';
import { messageTime, social, type Attachment, type Message, type MiniUser } from '../../../lib/social';
import { forgetMedia, formatDuration, LIMITS, purgeMedia, takePendingMedia } from '../../../lib/chatMedia';
import { Avatar } from '../../../components/ProfileView';
import { PhotoBubble, PhotoViewer, VideoBubble, VideoViewer, VoiceBubble } from '../../../components/ChatMedia';
import { Sheet, type SheetAction } from '../../../components/Sheet';
import { Body, ErrorBanner, Loading } from '../../../components/ui';
import { colors, radius, space } from '../../../theme';

const CHAT_POLL_MS = 4000;
const MAX_TEXT = 2000;

type Draft = { kind: 'photo' | 'video'; file: Attachment; durationMs?: number; width?: number; height?: number };

/** Unisce messaggi nuovi a quelli già presenti, senza doppioni, in ordine di id */
/** Versione da computer: durata in millisecondi di un video scelto dal disco (se il browser sa leggerla) */
function webVideoDuration(uri: string): Promise<number | undefined> {
  return new Promise((resolve) => {
    type V = { preload: string; muted: boolean; src: string; duration: number; onloadedmetadata: (() => void) | null; onerror: (() => void) | null; removeAttribute(n: string): void };
    const doc = (globalThis as { document?: { createElement(tag: string): V } }).document;
    if (!doc) {
      resolve(undefined);
      return;
    }
    const v = doc.createElement('video');
    let settled = false;
    const done = (ms?: number) => {
      if (settled) return;
      settled = true;
      v.onloadedmetadata = null;
      v.onerror = null;
      v.removeAttribute('src');
      resolve(ms);
    };
    v.preload = 'metadata';
    v.muted = true;
    v.onloadedmetadata = () => done(Number.isFinite(v.duration) && v.duration > 0 ? Math.round(v.duration * 1000) : undefined);
    v.onerror = () => done(undefined);
    setTimeout(() => done(undefined), 4000);
    v.src = uri;
  });
}

/** Versione da computer: il menu del messaggio si apre anche con il tasto destro del mouse */
function webMenu(open: () => void): object {
  return {
    onContextMenu: (e: { preventDefault: () => void }) => {
      e.preventDefault();
      open();
    },
  };
}

function merge(a: Message[], b: Message[]): Message[] {
  const byId = new Map<number, Message>();
  for (const m of [...a, ...b]) byId.set(m.id, m);
  return [...byId.values()].sort((x, y) => x.id - y.id);
}

/** Foto pronta per l'invio: JPEG, lato lungo al massimo 1600 px (si toglie anche la posizione GPS) */
async function preparePhoto(asset: ImagePicker.ImagePickerAsset): Promise<Draft> {
  const ctx = ImageManipulator.manipulate(asset.uri);
  if (asset.width > LIMITS.photoSide || asset.height > LIMITS.photoSide) {
    ctx.resize(asset.width >= asset.height ? { width: LIMITS.photoSide } : { height: LIMITS.photoSide });
  }
  const image = await ctx.renderAsync();
  const saved = await image.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  const file: Attachment = { uri: saved.uri, name: 'foto.jpg', type: 'image/jpeg' };
  if (Platform.OS === 'web') file.blob = await (await fetch(saved.uri)).blob();
  return { kind: 'photo', file, width: saved.width, height: saved.height };
}

export default function Chat() {
  const { t } = useTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const headerHeight = useHeaderHeight();
  const matchId = Number(useLocalSearchParams<{ id: string }>().id);

  const [messages, setMessages] = useState<Message[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [other, setOther] = useState<MiniUser | null>(null);
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [editing, setEditing] = useState<Message | null>(null);
  const [menuFor, setMenuFor] = useState<Message | null>(null);
  const inputRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const [attachOpen, setAttachOpen] = useState(false);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [caption, setCaption] = useState('');
  const [photoView, setPhotoView] = useState<string | null>(null);
  const [videoView, setVideoView] = useState<string | null>(null);
  const [recordingSince, setRecordingSince] = useState<number | null>(null);
  const [recElapsed, setRecElapsed] = useState(0);
  const lastId = useRef(0);
  const serverTime = useRef<string | null>(null);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  /** messageOp: errore su un singolo messaggio (non vuol dire che la conversazione sia chiusa) */
  const handleError = useCallback((e: unknown, messageOp = false) => {
    const code = e instanceof ApiError ? e.code : 'generic';
    if (code === 'match_ended' || (code === 'not_found' && !messageOp)) {
      setClosed(true);
      dropMatch(matchId);
    } else {
      setError(errorMessage(code));
    }
  }, [matchId]);

  const addMessages = useCallback((list: Message[]) => {
    if (!list.length) return;
    purgeMedia(list);
    setMessages((prev) => merge(prev ?? [], list));
    lastId.current = Math.max(lastId.current, ...list.map((m) => m.id));
  }, []);

  /** Messaggi già presenti e poi modificati o eliminati */
  const applyChanges = useCallback((list: Message[]) => {
    if (!list.length) return;
    purgeMedia(list); // messaggi eliminati o video scaduti: via anche la copia sul dispositivo
    setMessages((prev) => {
      if (!prev) return prev;
      const known = new Set(prev.map((m) => m.id));
      return merge(prev, list.filter((m) => known.has(m.id)));
    });
  }, []);

  // Primo caricamento: gli ultimi 50 messaggi
  useEffect(() => {
    social
      .messages(matchId)
      .then((r) => {
        setOther(r.match.user);
        setHasMore(r.has_more);
        purgeMedia(r.messages);
        setMessages(r.messages);
        serverTime.current = r.server_time ?? null;
        lastId.current = r.messages.length ? r.messages[r.messages.length - 1].id : 0;
        markMatchRead(matchId);
      })
      .catch((e) => {
        setMessages([]);
        handleError(e);
      });
  }, [matchId, handleError]);

  // Aggiornamento ogni pochi secondi, solo con la chat aperta e l'app in primo piano
  useFocusEffect(
    useCallback(() => {
      if (closed) return undefined;
      let timer: ReturnType<typeof setInterval> | null = null;
      const poll = async () => {
        if (messages === null) return;
        try {
          const r = await social.messages(matchId, { after: lastId.current, since: serverTime.current ?? undefined });
          if (r.server_time) serverTime.current = r.server_time;
          applyChanges(r.changes ?? []);
          if (r.messages.length) {
            addMessages(r.messages);
            markMatchRead(matchId);
          }
        } catch (e) {
          if (e instanceof ApiError && (e.code === 'match_ended' || e.code === 'not_found')) handleError(e);
        }
      };
      const start = () => {
        if (!timer) timer = setInterval(poll, CHAT_POLL_MS);
      };
      const stop = () => {
        if (timer) clearInterval(timer);
        timer = null;
      };
      start();
      const sub = AppState.addEventListener('change', (s) => (s === 'active' ? (poll(), start()) : stop()));
      return () => {
        stop();
        sub.remove();
      };
    }, [matchId, closed, messages === null, addMessages, applyChanges, handleError]), // eslint-disable-line react-hooks/exhaustive-deps
  );

  // Video appena registrato nella schermata della fotocamera
  useFocusEffect(
    useCallback(() => {
      const p = takePendingMedia(matchId);
      if (p) {
        setCaption('');
        setDraft({ kind: 'video', file: p.file, durationMs: p.durationMs });
      }
    }, [matchId]),
  );

  // Durata della registrazione del vocale, con stop automatico a 2 minuti
  useEffect(() => {
    if (recordingSince === null) return undefined;
    const id = setInterval(() => {
      const ms = Date.now() - recordingSince;
      setRecElapsed(ms);
      if (ms >= LIMITS.voiceMs) finishVoice(true); // eslint-disable-line @typescript-eslint/no-use-before-define
    }, 250);
    return () => clearInterval(id);
  }, [recordingSince]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadOlder = async () => {
    if (!hasMore || loadingOlder || !messages?.length) return;
    setLoadingOlder(true);
    try {
      const r = await social.messages(matchId, { before: messages[0].id });
      purgeMedia(r.messages);
      setMessages((prev) => merge(r.messages, prev ?? []));
      setHasMore(r.has_more);
    } catch (e) {
      handleError(e);
    } finally {
      setLoadingOlder(false);
    }
  };

  // Scelta «Modifica»: il cursore va nella casella (dopo la chiusura del menu), così si scrive subito
  useEffect(() => {
    if (!editing) return undefined;
    const id = setTimeout(() => inputRef.current?.focus(), 350);
    return () => clearTimeout(id);
  }, [editing]);

  const replaceMessage = (m: Message) => setMessages((prev) => (prev ? prev.map((x) => (x.id === m.id ? m : x)) : prev));

  const send = async () => {
    const body = text.trim();
    if (sending || closed) return;
    if (editing) {
      if (!body && editing.kind === 'text') return;
      setSending(true);
      setError(null);
      try {
        const r = await social.editMessage(editing.id, body);
        replaceMessage(r.message);
        setEditing(null);
        setText('');
        refreshMatches();
      } catch (e) {
        handleError(e, true);
      } finally {
        setSending(false);
      }
      return;
    }
    if (!body) return;
    setSending(true);
    setError(null);
    try {
      const r = await social.send(matchId, body);
      addMessages([r.message]);
      setText('');
      if (Platform.OS === 'web') inputRef.current?.focus(); // sul computer si continua a scrivere senza ricliccare
      refreshMatches();
    } catch (e) {
      handleError(e);
    } finally {
      setSending(false);
    }
  };

  const sendDraft = async () => {
    if (!draft || sending) return;
    setSending(true);
    setError(null);
    try {
      const r = await social.sendMedia(matchId, draft.kind, draft.file, { caption: caption.trim(), durationMs: draft.durationMs });
      addMessages([r.message]);
      setDraft(null);
      setCaption('');
      refreshMatches();
    } catch (e) {
      setDraft(null);
      handleError(e);
    } finally {
      setSending(false);
    }
  };

  // --- Allegati -------------------------------------------------------------
  const pickFromLibrary = async (kind: 'photo' | 'video') => {
    if (Platform.OS !== 'web') {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(t('chat.libraryDenied'));
        return;
      }
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: [kind === 'photo' ? 'images' : 'videos'],
      quality: 1,
      allowsEditing: kind === 'video' && Platform.OS === 'ios', // su iPhone si può accorciare il video
      videoMaxDuration: LIMITS.videoMs / 1000,
    });
    if (result.canceled || !result.assets?.length) return;
    await handleAsset(result.assets[0], kind);
  };

  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(t('chat.cameraDenied'));
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
    if (result.canceled || !result.assets?.length) return;
    await handleAsset(result.assets[0], 'photo');
  };

  async function handleAsset(asset: ImagePicker.ImagePickerAsset, kind: 'photo' | 'video') {
    setCaption('');
    if (kind === 'photo') {
      try {
        setDraft(await preparePhoto(asset));
      } catch {
        setError(errorMessage('media_invalid_type'));
      }
      return;
    }
    // Sul telefono la durata arriva in millisecondi; nel browser la libreria la dà in secondi, quindi si rilegge dal file
    const durationMs = Platform.OS === 'web' ? await webVideoDuration(asset.uri) : asset.duration ?? undefined;
    if ((durationMs ?? 0) > LIMITS.videoMs + 1000) {
      Alert.alert(t('chat.videoTooLong'));
      return;
    }
    if ((asset.fileSize ?? 0) > LIMITS.videoBytes) {
      Alert.alert(t('chat.videoTooLarge'));
      return;
    }
    const file: Attachment = { uri: asset.uri, name: asset.fileName ?? 'video.mp4', type: asset.mimeType ?? 'video/mp4' };
    if (Platform.OS === 'web') file.blob = await (await fetch(asset.uri)).blob();
    setDraft({ kind: 'video', file, durationMs: durationMs ?? undefined });
  }

  // --- Vocali ----------------------------------------------------------------
  const startVoice = async () => {
    if (recordingSince !== null || closed) return;
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(t('chat.micDenied'));
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecElapsed(0);
      setRecordingSince(Date.now());
    } catch {
      setError(errorMessage('generic'));
    }
  };

  const finishVoice = async (sendIt: boolean) => {
    if (recordingSince === null) return;
    const durationMs = Math.min(LIMITS.voiceMs, Date.now() - recordingSince);
    setRecordingSince(null);
    try {
      await recorder.stop();
    } catch {
      // già fermo
    }
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
    const uri = recorder.uri;
    if (!sendIt || !uri || durationMs < 700) return;
    setSending(true);
    setError(null);
    try {
      const file: Attachment = { uri, name: 'vocale.m4a', type: 'audio/mp4' };
      if (Platform.OS === 'web') {
        file.blob = await (await fetch(uri)).blob();
        file.type = file.blob.type || 'audio/webm';
        file.name = 'vocale.webm';
      }
      const r = await social.sendMedia(matchId, 'voice', file, { durationMs });
      addMessages([r.message]);
      refreshMatches();
    } catch (e) {
      handleError(e);
    } finally {
      setSending(false);
    }
  };

  // --- Menu --------------------------------------------------------------------
  const openProfile = useCallback(() => {
    if (other) router.push({ pathname: '/user/[id]', params: { id: String(other.id), matchId: String(matchId) } });
  }, [other, router, matchId]);

  const confirmUnmatch = () => {
    if (!other) return;
    Alert.alert(t('chat.unmatchTitle', { name: other.display_name }), t('chat.unmatchBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('chat.unmatch'),
        style: 'destructive',
        onPress: async () => {
          try {
            await social.unmatch(matchId);
            dropMatch(matchId);
            router.back();
          } catch (e) {
            handleError(e);
          }
        },
      },
    ]);
  };

  const confirmBlock = () => {
    if (!other) return;
    Alert.alert(t('safety.blockTitle', { name: other.display_name }), t('safety.blockBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('safety.block'),
        style: 'destructive',
        onPress: async () => {
          try {
            await social.block(other.id);
            dropMatch(matchId);
            router.back();
          } catch (e) {
            handleError(e);
          }
        },
      },
    ]);
  };

  const headerActions: SheetAction[] = other
    ? [
        { label: t('chat.viewProfile'), icon: 'person-circle-outline', onPress: openProfile },
        { label: t('safety.report'), icon: 'flag-outline', onPress: () => router.push({ pathname: '/report', params: { userId: String(other.id), name: other.display_name } }) },
        { label: t('chat.unmatch'), icon: 'heart-dislike-outline', destructive: true, onPress: confirmUnmatch },
        { label: t('safety.block'), icon: 'ban-outline', destructive: true, onPress: confirmBlock },
      ]
    : [];

  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitle: () =>
        other ? (
          <Pressable onPress={openProfile} style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }} accessibilityLabel={t('chat.viewProfile')}>
            <Avatar url={other.photo_url} size={34} />
            <Text style={{ color: colors.text, fontSize: 17, fontWeight: '700' }} numberOfLines={1}>
              {other.display_name}
            </Text>
          </Pressable>
        ) : null,
      headerRight: () =>
        other && !closed ? (
          <Pressable onPress={() => setHeaderMenuOpen(true)} hitSlop={12} style={{ paddingHorizontal: space.s }} accessibilityLabel={t('safety.more')}>
            <Ionicons name="ellipsis-vertical" size={22} color={colors.text} />
          </Pressable>
        ) : null,
    });
  }, [navigation, other, closed, openProfile, t]);

  const deleteMessage = async (m: Message, scope: 'me' | 'all') => {
    setError(null);
    try {
      await social.deleteMessage(m.id, scope);
      forgetMedia(m.id);
      if (scope === 'me') {
        setMessages((prev) => (prev ? prev.filter((x) => x.id !== m.id) : prev));
      } else {
        replaceMessage({ ...m, deleted: true, text: '', media: null, edited: false, editable_until: null });
      }
      if (editing?.id === m.id) {
        setEditing(null);
        setText('');
      }
      refreshMatches();
    } catch (e) {
      handleError(e, true);
    }
  };

  const messageActions = (m: Message): SheetAction[] => {
    const list: SheetAction[] = [];
    const canEdit = m.mine && !m.deleted && m.kind !== 'voice' && !!m.editable_until && new Date(m.editable_until).getTime() > Date.now();
    if (canEdit) {
      list.push({
        label: t('chat.edit'),
        icon: 'create-outline',
        onPress: () => {
          setEditing(m);
          setText(m.text);
        },
      });
    }
    if (!m.mine && !m.deleted && other) {
      list.push({
        label: t('safety.report'),
        icon: 'flag-outline',
        onPress: () => router.push({ pathname: '/report', params: { userId: String(other.id), name: other.display_name, messageId: String(m.id) } }),
      });
    }
    if (m.mine && !m.deleted) {
      list.push({
        label: t('chat.deleteForAll'),
        icon: 'trash-outline',
        destructive: true,
        onPress: () =>
          Alert.alert(t('chat.deleteForAllTitle'), t('chat.deleteForAllBody', { name: other?.display_name ?? '' }), [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('common.delete'), style: 'destructive', onPress: () => deleteMessage(m, 'all') },
          ]),
      });
    }
    list.push({ label: t('chat.deleteForMe'), icon: 'eye-off-outline', destructive: true, onPress: () => deleteMessage(m, 'me') });
    return list;
  };

  if (messages === null) return <Loading />;

  const bubble = ({ item }: { item: Message }) => {
    const media = !item.deleted && item.media;
    return (
      <Pressable
        onLongPress={() => !closed && setMenuFor(item)}
        delayLongPress={350}
        {...(Platform.OS === 'web' ? webMenu(() => !closed && setMenuFor(item)) : null)}
        style={{ alignItems: item.mine ? 'flex-end' : 'flex-start', marginVertical: 3 }}
      >
        <View
          style={{
            maxWidth: '82%',
            backgroundColor: item.deleted ? 'transparent' : item.mine ? colors.plum : colors.surfaceAlt,
            borderWidth: item.deleted ? 1 : 0,
            borderColor: colors.border,
            borderRadius: radius.m,
            borderBottomRightRadius: item.mine ? 4 : radius.m,
            borderBottomLeftRadius: item.mine ? radius.m : 4,
            paddingHorizontal: media && item.kind !== 'voice' ? 6 : 14,
            paddingTop: media && item.kind !== 'voice' ? 6 : 9,
            paddingBottom: 9,
          }}
        >
          {item.deleted ? (
            <Text style={{ color: colors.textMuted, fontSize: 15, fontStyle: 'italic' }}>
              <Ionicons name="ban-outline" size={14} color={colors.textMuted} /> {t('chat.deleted')}
            </Text>
          ) : null}
          {!item.deleted && item.media_expired ? (
            <Text style={{ color: colors.textMuted, fontSize: 15, fontStyle: 'italic', paddingHorizontal: 8 }}>
              <Ionicons name="time-outline" size={14} color={colors.textMuted} /> {t('chat.videoExpired')}
            </Text>
          ) : null}
          {media && item.kind === 'photo' ? <PhotoBubble message={item} onOpen={setPhotoView} /> : null}
          {media && item.kind === 'video' ? <VideoBubble message={item} onOpen={setVideoView} /> : null}
          {media && item.kind === 'voice' ? <VoiceBubble message={item} /> : null}
          {!item.deleted && (item.text || item.kind === 'text') ? (
            <Text style={{ color: colors.text, fontSize: 16, lineHeight: 22, marginTop: media ? 6 : 0, paddingHorizontal: media && item.kind !== 'voice' ? 8 : 0 }} selectable>
              {item.text || t('chat.unreadable')}
            </Text>
          ) : null}
          <Text style={{ color: colors.textMuted, fontSize: 11, alignSelf: 'flex-end', marginTop: 2, paddingHorizontal: media && item.kind !== 'voice' ? 8 : 0 }}>
            {item.edited ? `${t('chat.edited')} · ` : ''}
            {messageTime(item.created_at)}
          </Text>
        </View>
      </Pressable>
    );
  };

  const canSend = editing ? (editing.kind === 'text' ? !!text.trim() : true) : !!text.trim();

  // Versione da computer: Invio manda il messaggio, Maiusc+Invio va a capo (come WhatsApp Web)
  const onWebKey = (e: { nativeEvent: { key: string } & Partial<{ shiftKey: boolean; isComposing: boolean }>; preventDefault?: () => void }) => {
    const k = e.nativeEvent;
    if (k.key !== 'Enter' || k.shiftKey || k.isComposing) return;
    e.preventDefault?.();
    if (canSend && !sending) send();
  };
  const recording = recordingSince !== null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={headerHeight}>
        {error ? (
          <View style={{ paddingHorizontal: space.m, paddingTop: space.s }}>
            <ErrorBanner message={error} />
          </View>
        ) : null}
        <FlatList
          inverted
          data={[...messages].reverse()}
          keyExtractor={(m) => String(m.id)}
          renderItem={bubble}
          contentContainerStyle={{ paddingHorizontal: space.m, paddingVertical: space.s, flexGrow: 1 }}
          onEndReached={loadOlder}
          onEndReachedThreshold={0.3}
          keyboardShouldPersistTaps="handled"
          ListFooterComponent={loadingOlder ? <ActivityIndicator color={colors.magenta} style={{ marginVertical: space.m }} /> : undefined}
          ListEmptyComponent={
            !closed ? (
              <View style={{ flex: 1, justifyContent: 'center', padding: space.l, transform: [{ scaleY: -1 }] }}>
                <Body muted center>{t('chat.empty', { name: other?.display_name ?? '' })}</Body>
              </View>
            ) : undefined
          }
        />
        {closed ? (
          <View style={{ padding: space.m, borderTopWidth: 1, borderTopColor: colors.border }}>
            <Body muted center>{t('chat.closed')}</Body>
          </View>
        ) : recording ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.s, paddingHorizontal: space.m, borderTopWidth: 1, borderTopColor: colors.border }}>
            <Pressable onPress={() => finishVoice(false)} accessibilityRole="button" accessibilityLabel={t('chat.cancelRecording')} hitSlop={10}>
              <Ionicons name="trash-outline" size={26} color={colors.error} />
            </Pressable>
            <Text style={{ flex: 1, color: colors.text, fontSize: 16 }}>
              <Text style={{ color: colors.error }}>● </Text>
              {t('chat.recording')} {formatDuration(recElapsed)} / {formatDuration(LIMITS.voiceMs)}
            </Text>
            <Pressable
              onPress={() => finishVoice(true)}
              accessibilityRole="button"
              accessibilityLabel={t('chat.sendVoice')}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.magenta, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="send" size={20} color={colors.text} />
            </Pressable>
          </View>
        ) : (
          <View style={{ borderTopWidth: 1, borderTopColor: colors.border }}>
            {editing ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, paddingHorizontal: space.m, paddingTop: space.s }}>
                <Ionicons name="create-outline" size={18} color={colors.pink} />
                <Text style={{ flex: 1, color: colors.pink, fontWeight: '600' }}>{t('chat.editing')}</Text>
                <Pressable
                  onPress={() => {
                    setEditing(null);
                    setText('');
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={t('chat.cancelEdit')}
                  hitSlop={10}
                >
                  <Ionicons name="close" size={22} color={colors.textMuted} />
                </Pressable>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.s, padding: space.s }}>
              {!editing ? (
                <Pressable
                  onPress={() => setAttachOpen(true)}
                  disabled={sending}
                  accessibilityRole="button"
                  accessibilityLabel={t('chat.attach')}
                  style={{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Ionicons name="add-circle-outline" size={30} color={colors.lilac} />
                </Pressable>
              ) : null}
              <TextInput
                ref={inputRef}
                value={text}
                onChangeText={setText}
                placeholder={t('chat.placeholder')}
                placeholderTextColor={colors.textMuted}
                multiline
                maxLength={MAX_TEXT}
                onKeyPress={Platform.OS === 'web' ? onWebKey : undefined}
                style={{
                  flex: 1,
                  maxHeight: 120,
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderWidth: 1,
                  borderRadius: 20,
                  paddingHorizontal: space.m,
                  paddingVertical: 10,
                  color: colors.text,
                  fontSize: 16,
                }}
              />
              {canSend || editing ? (
                <Pressable
                  onPress={send}
                  disabled={!canSend || sending}
                  accessibilityLabel={editing ? t('common.save') : t('chat.send')}
                  style={({ pressed }) => [
                    { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.magenta, alignItems: 'center', justifyContent: 'center' },
                    (pressed || !canSend || sending) && { opacity: 0.5 },
                  ]}
                >
                  {sending ? <ActivityIndicator color={colors.text} /> : <Ionicons name={editing ? 'checkmark' : 'send'} size={20} color={colors.text} />}
                </Pressable>
              ) : (
                <Pressable
                  onPress={startVoice}
                  disabled={sending}
                  accessibilityRole="button"
                  accessibilityLabel={t('chat.recordVoice')}
                  style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', opacity: sending ? 0.5 : 1 }}
                >
                  {sending ? <ActivityIndicator color={colors.text} /> : <Ionicons name="mic" size={22} color={colors.text} />}
                </Pressable>
              )}
            </View>
          </View>
        )}
      </KeyboardAvoidingView>

      <Sheet
        visible={attachOpen}
        actions={
          Platform.OS === 'web'
            ? [
                // Sul computer si scelgono i file; foto e video si registrano dal telefono
                { label: t('chat.photoFromComputer'), icon: 'image-outline', onPress: () => pickFromLibrary('photo') },
                { label: t('chat.videoFromComputer'), icon: 'film-outline', onPress: () => pickFromLibrary('video') },
              ]
            : [
                { label: t('chat.photoFromLibrary'), icon: 'image-outline', onPress: () => pickFromLibrary('photo') },
                { label: t('chat.takePhoto'), icon: 'camera-outline', onPress: takePhoto },
                { label: t('chat.recordVideo'), icon: 'videocam-outline', onPress: () => router.push({ pathname: '/video-record', params: { matchId: String(matchId) } }) },
                { label: t('chat.videoFromLibrary'), icon: 'film-outline', onPress: () => pickFromLibrary('video') },
              ]
        }
        cancelLabel={t('common.cancel')}
        onClose={() => setAttachOpen(false)}
      />
      <Sheet
        visible={!!menuFor}
        title={t('chat.messageMenu')}
        subtitle={menuFor && !menuFor.deleted && menuFor.text ? menuFor.text.slice(0, 120) : undefined}
        actions={menuFor ? messageActions(menuFor) : []}
        cancelLabel={t('common.cancel')}
        onClose={() => setMenuFor(null)}
      />
      <Sheet visible={headerMenuOpen} title={other?.display_name} actions={headerActions} cancelLabel={t('common.cancel')} onClose={() => setHeaderMenuOpen(false)} />

      <Modal visible={!!draft} transparent animationType="slide" onRequestClose={() => {
          if (!sending) setDraft(null);
        }}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', padding: space.m }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: radius.m, padding: space.m, gap: space.m }}>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>{t('chat.previewTitle')}</Text>
            {draft?.kind === 'photo' ? (
              <Image source={{ uri: draft.file.uri }} style={{ width: '100%', aspectRatio: draft.width && draft.height ? draft.width / draft.height : 4 / 3, maxHeight: 360, borderRadius: radius.s }} resizeMode="contain" />
            ) : draft ? (
              <View style={{ height: 140, borderRadius: radius.s, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="videocam" size={40} color={colors.magenta} />
                <Text style={{ color: colors.text, marginTop: space.s }}>{formatDuration(draft.durationMs)}</Text>
              </View>
            ) : null}
            {draft?.kind === 'video' ? <Text style={{ color: colors.pink }}>{t('chat.videoRetention')}</Text> : null}
            <TextInput
              value={caption}
              onChangeText={setCaption}
              placeholder={t('chat.captionPlaceholder')}
              placeholderTextColor={colors.textMuted}
              maxLength={MAX_TEXT}
              multiline
              style={{ maxHeight: 100, backgroundColor: colors.bg, borderColor: colors.border, borderWidth: 1, borderRadius: radius.s, paddingHorizontal: space.m, paddingVertical: 10, color: colors.text, fontSize: 16 }}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: space.m }}>
              <Pressable onPress={() => setDraft(null)} disabled={sending} accessibilityRole="button" style={{ paddingVertical: 12, paddingHorizontal: space.m }}>
                <Text style={{ color: colors.textMuted, fontSize: 16, fontWeight: '600' }}>{t('common.cancel')}</Text>
              </Pressable>
              <Pressable
                onPress={sendDraft}
                disabled={sending}
                accessibilityRole="button"
                style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, paddingVertical: 12, paddingHorizontal: space.l, borderRadius: 999, backgroundColor: colors.magenta }}
              >
                {sending ? <ActivityIndicator color={colors.text} /> : <Ionicons name="send" size={18} color={colors.text} />}
                <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700' }}>{t('chat.send')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <PhotoViewer uri={photoView} onClose={() => setPhotoView(null)} />
      <VideoViewer uri={videoView} onClose={() => setVideoView(null)} />
    </SafeAreaView>
  );
}
