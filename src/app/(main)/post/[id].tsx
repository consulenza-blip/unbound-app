import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Pressable, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../../lib/api';
import { community, type Comment, type Post } from '../../../lib/community';
import { errorMessage } from '../../../lib/i18n';
import { actionMenu, AuthorRow, Composer } from '../../../components/Community';
import { HeaderIcon } from '../../../components/HeaderIcons';
import { EmptyState, ErrorBanner, Loading } from '../../../components/ui';
import { colors, space } from '../../../theme';

const MAX_COMMENT = 2000;

export default function PostScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const headerHeight = useHeaderHeight();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const list = useRef<FlatList<Comment>>(null);

  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const fail = useCallback((e: unknown) => {
    const code = e instanceof ApiError ? e.code : 'generic';
    if (code === 'not_found' || code === 'not_member') setGone(true);
    else setError(errorMessage(code));
  }, []);

  const load = useCallback(async () => {
    try {
      const r = await community.post(id);
      setPost(r.post);
      setComments(r.comments);
      setError(null);
    } catch (e) {
      fail(e);
    }
  }, [id, fail]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const openProfile = (userId?: number) => {
    if (userId) router.push(`/user/${userId}`);
  };

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setSending(true);
    setError(null);
    try {
      const r = await community.comment(id, body);
      setComments((c) => [...c, r.comment]);
      setPost((p) => (p ? { ...p, comments: p.comments + 1 } : p));
      setText('');
      setTimeout(() => list.current?.scrollToEnd({ animated: true }), 100);
    } catch (e) {
      fail(e);
    } finally {
      setSending(false);
    }
  };

  const deletePost = () =>
    Alert.alert(t('posts.deleteTitle'), t('posts.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await community.deletePost(id);
            router.back();
          } catch (e) {
            fail(e);
          }
        },
      },
    ]);

  const commentMenu = (c: Comment) => {
    const actions = [];
    if (!c.mine && c.author) {
      actions.push({
        label: t('posts.reportComment'),
        onPress: () => router.push({ pathname: '/report', params: { commentId: String(c.id), userId: String(c.author?.id ?? ''), name: c.author?.display_name ?? '' } }),
      });
    }
    if (c.can_delete) {
      actions.push({
        label: t('common.delete'),
        destructive: true,
        onPress: async () => {
          try {
            await community.deleteComment(c.id);
            setComments((list) => list.filter((x) => x.id !== c.id));
            setPost((p) => (p ? { ...p, comments: Math.max(0, p.comments - 1) } : p));
          } catch (e) {
            fail(e);
          }
        },
      });
    }
    if (actions.length) actionMenu(t('posts.comment'), actions, t('common.cancel'));
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      title: t('posts.title'),
      headerRight: post
        ? () => (
            <HeaderIcon
              name="ellipsis-horizontal"
              label={t('community.more')}
              onPress={() =>
                actionMenu(
                  t('posts.title'),
                  [
                    ...(!post.mine && post.author
                      ? [{ label: t('posts.report'), onPress: () => router.push({ pathname: '/report', params: { postId: String(id), userId: String(post.author?.id ?? ''), name: post.author?.display_name ?? '' } }) }]
                      : []),
                    ...(post.can_delete ? [{ label: t('common.delete'), onPress: deletePost, destructive: true }] : []),
                  ],
                  t('common.cancel'),
                )
              }
            />
          )
        : undefined,
    });
  });

  if (gone) return <EmptyState title={t('posts.goneTitle')} body={t('posts.gone')} />;
  if (!post) return error ? <View style={{ padding: space.l }}><ErrorBanner message={error} /></View> : <Loading />;

  const header = (
    <View style={{ padding: space.l, gap: space.m, borderBottomWidth: 1, borderBottomColor: colors.border, marginBottom: space.s }}>
      <AuthorRow author={post.author} createdAt={post.created_at} onPress={() => openProfile(post.author?.id)} size={44} />
      <Text style={{ color: colors.text, fontSize: 16, lineHeight: 24 }} selectable>{post.body}</Text>
      <Text style={{ color: colors.lilac, fontSize: 13 }}>{t('posts.comments', { count: post.comments })}</Text>
      <ErrorBanner message={error} />
    </View>
  );

  const row = ({ item }: { item: Comment }) => (
    <Pressable onLongPress={() => commentMenu(item)} delayLongPress={350} style={{ paddingHorizontal: space.l, paddingVertical: space.s + 2, gap: space.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <AuthorRow author={item.author} createdAt={item.created_at} onPress={() => openProfile(item.author?.id)} size={30} />
        </View>
        {item.can_delete || !item.mine ? (
          <HeaderIcon name="ellipsis-vertical" label={t('community.more')} onPress={() => commentMenu(item)} />
        ) : null}
      </View>
      <Text style={{ color: colors.text, fontSize: 15, lineHeight: 21, marginLeft: 38 }} selectable>{item.body}</Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={headerHeight}>
        <FlatList
          ref={list}
          data={comments}
          keyExtractor={(c) => String(c.id)}
          renderItem={row}
          ListHeaderComponent={header}
          ListEmptyComponent={<Text style={{ color: colors.textMuted, textAlign: 'center', padding: space.l }}>{t('posts.noComments')}</Text>}
          contentContainerStyle={{ paddingBottom: space.l }}
          keyboardShouldPersistTaps="handled"
        />
        <Composer value={text} onChange={setText} onSend={send} sending={sending} placeholder={t('posts.commentPlaceholder')} maxLength={MAX_COMMENT} />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
