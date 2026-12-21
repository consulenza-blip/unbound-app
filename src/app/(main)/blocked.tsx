import React, { useEffect, useState } from 'react';
import { Alert, FlatList, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/i18n';
import { hiddenUsers, social } from '../../lib/social';
import { Body, Button, ErrorBanner, Loading } from '../../components/ui';
import { colors, space } from '../../theme';

type Blocked = { user_id: number; display_name: string | null; blocked_at: string };

export default function BlockedList() {
  const { t } = useTranslation();
  const [list, setList] = useState<Blocked[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    social
      .blocked()
      .then((r) => setList(r.blocked))
      .catch((e) => {
        setList([]);
        setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
      });
  }, []);

  const unblock = (b: Blocked) =>
    Alert.alert(t('blocked.unblockTitle', { name: b.display_name ?? '' }), t('blocked.unblockBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('blocked.unblock'),
        onPress: async () => {
          try {
            await social.unblock(b.user_id);
            hiddenUsers.delete(b.user_id);
            setList((l) => (l ?? []).filter((x) => x.user_id !== b.user_id));
          } catch (e) {
            setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
          }
        },
      },
    ]);

  if (list === null) return <Loading />;

  return (
    <FlatList
      data={list}
      keyExtractor={(b) => String(b.user_id)}
      contentContainerStyle={{ padding: space.l }}
      ListHeaderComponent={
        <>
          <ErrorBanner message={error} />
          <Body muted>{t('blocked.intro')}</Body>
        </>
      }
      renderItem={({ item }) => (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space.s, borderBottomWidth: 1, borderBottomColor: colors.border }}>
          <Text style={{ color: colors.text, fontSize: 16, flex: 1 }}>{item.display_name ?? t('blocked.noName')}</Text>
          <View style={{ width: 130 }}>
            <Button title={t('blocked.unblock')} variant="ghost" onPress={() => unblock(item)} />
          </View>
        </View>
      )}
      ListEmptyComponent={<View style={{ marginTop: space.l }}><Body muted center>{t('blocked.empty')}</Body></View>}
    />
  );
}
