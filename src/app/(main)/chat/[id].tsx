import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, FlatList, KeyboardAvoidingView, Pressable, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../../lib/api';
import { errorMessage } from '../../../lib/i18n';
import { dropMatch, markMatchRead, refreshMatches } from '../../../lib/matchesStore';
import { messageTime, social, type Message, type MiniUser } from '../../../lib/social';
import { Avatar } from '../../../components/ProfileView';
import { Body, ErrorBanner, Loading } from '../../../components/ui';
import { colors, radius, space } from '../../../theme';

const CHAT_POLL_MS = 4000;
const MAX_TEXT = 2000;

/** Unisce messaggi nuovi a quelli già presenti, senza doppioni, in ordine di id */
function merge(a: Message[], b: Message[]): Message[] {
  const byId = new Map<number, Message>();
  for (const m of [...a, ...b]) byId.set(m.id, m);
  return [...byId.values()].sort((x, y) => x.id - y.id);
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
  const lastId = useRef(0);

  const handleError = useCallback((e: unknown) => {
    const code = e instanceof ApiError ? e.code : 'generic';
    if (code === 'match_ended' || code === 'not_found') {
      setClosed(true);
      dropMatch(matchId);
    } else {
      setError(errorMessage(code));
    }
  }, [matchId]);

  const addMessages = useCallback((list: Message[]) => {
    if (!list.length) return;
    setMessages((prev) => merge(prev ?? [], list));
    lastId.current = Math.max(lastId.current, ...list.map((m) => m.id));
  }, []);

  // Primo caricamento: gli ultimi 50 messaggi
  useEffect(() => {
    social
      .messages(matchId)
      .then((r) => {
        setOther(r.match.user);
        setHasMore(r.has_more);
        setMessages(r.messages);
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
          const r = await social.messages(matchId, { after: lastId.current });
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
    }, [matchId, closed, messages === null, addMessages, handleError]), // eslint-disable-line react-hooks/exhaustive-deps
  );

  const loadOlder = async () => {
    if (!hasMore || loadingOlder || !messages?.length) return;
    setLoadingOlder(true);
    try {
      const r = await social.messages(matchId, { before: messages[0].id });
      setMessages((prev) => merge(r.messages, prev ?? []));
      setHasMore(r.has_more);
    } catch (e) {
      handleError(e);
    } finally {
      setLoadingOlder(false);
    }
  };

  const send = async () => {
    const body = text.trim();
    if (!body || sending || closed) return;
    setSending(true);
    setError(null);
    try {
      const r = await social.send(matchId, body);
      addMessages([r.message]);
      setText('');
      refreshMatches();
    } catch (e) {
      handleError(e);
    } finally {
      setSending(false);
    }
  };

  const openProfile = useCallback(() => {
    if (other) router.push({ pathname: '/user/[id]', params: { id: String(other.id), matchId: String(matchId) } });
  }, [other, router, matchId]);

  const menu = useCallback(() => {
    if (!other) return;
    Alert.alert(other.display_name, undefined, [
      { text: t('chat.viewProfile'), onPress: openProfile },
      { text: t('safety.report'), onPress: () => router.push({ pathname: '/report', params: { userId: String(other.id), name: other.display_name } }) },
      {
        text: t('chat.unmatch'),
        style: 'destructive',
        onPress: () =>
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
          ]),
      },
      {
        text: t('safety.block'),
        style: 'destructive',
        onPress: () =>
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
          ]),
      },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  }, [other, t, router, matchId, openProfile, handleError]);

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
          <Pressable onPress={menu} hitSlop={12} style={{ paddingHorizontal: space.s }} accessibilityLabel={t('safety.more')}>
            <Ionicons name="ellipsis-vertical" size={22} color={colors.text} />
          </Pressable>
        ) : null,
    });
  }, [navigation, other, closed, menu, openProfile, t]);

  const reportMessage = (m: Message) => {
    if (m.mine || !other) return;
    Alert.alert(t('chat.reportMessageTitle'), m.text.slice(0, 200), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('safety.report'),
        onPress: () => router.push({ pathname: '/report', params: { userId: String(other.id), name: other.display_name, messageId: String(m.id) } }),
      },
    ]);
  };

  if (messages === null) return <Loading />;

  const bubble = ({ item }: { item: Message }) => (
    <Pressable onLongPress={() => reportMessage(item)} delayLongPress={350} style={{ alignItems: item.mine ? 'flex-end' : 'flex-start', marginVertical: 3 }}>
      <View
        style={{
          maxWidth: '82%',
          backgroundColor: item.mine ? colors.plum : colors.surfaceAlt,
          borderRadius: radius.m,
          borderBottomRightRadius: item.mine ? 4 : radius.m,
          borderBottomLeftRadius: item.mine ? radius.m : 4,
          paddingHorizontal: 14,
          paddingVertical: 9,
        }}
      >
        <Text style={{ color: colors.text, fontSize: 16, lineHeight: 22 }} selectable>
          {item.text || t('chat.unreadable')}
        </Text>
        <Text style={{ color: colors.textMuted, fontSize: 11, alignSelf: 'flex-end', marginTop: 2 }}>{messageTime(item.created_at)}</Text>
      </View>
    </Pressable>
  );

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
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.s, padding: space.s, borderTopWidth: 1, borderTopColor: colors.border }}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={t('chat.placeholder')}
              placeholderTextColor={colors.textMuted}
              multiline
              maxLength={MAX_TEXT}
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
            <Pressable
              onPress={send}
              disabled={!text.trim() || sending}
              accessibilityLabel={t('chat.send')}
              style={({ pressed }) => [
                { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.magenta, alignItems: 'center', justifyContent: 'center' },
                (pressed || !text.trim() || sending) && { opacity: 0.5 },
              ]}
            >
              {sending ? <ActivityIndicator color={colors.text} /> : <Ionicons name="send" size={20} color={colors.text} />}
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
