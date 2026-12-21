import React, { useLayoutEffect } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useNavigation, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../../lib/auth';
import { Body, Button, Loading } from '../../../components/ui';
import { ProfileView } from '../../../components/ProfileView';
import { colors, space } from '../../../theme';

/** Il mio profilo, come lo vedono le altre */
export default function MyProfile() {
  const router = useRouter();
  const navigation = useNavigation();
  const { t } = useTranslation();
  const { me } = useAuth();

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable onPress={() => router.push('/settings')} hitSlop={12} style={{ paddingHorizontal: space.m }} accessibilityLabel={t('settings.title')}>
          <Ionicons name="settings-outline" size={24} color={colors.text} />
        </Pressable>
      ),
    });
  }, [navigation, router, t]);

  if (!me) return <Loading />;
  const p = me.profile;

  return (
    <ScrollView contentContainerStyle={{ padding: space.l, paddingBottom: space.xl * 2 }}>
      <Body muted>{t('myProfile.preview')}</Body>
      <View style={{ height: space.m }} />
      <ProfileView
        showEmpty
        p={{
          display_name: p.display_name,
          age: me.age,
          country: p.country,
          city: p.city,
          bio: p.bio,
          identity: p.identity,
          relationship_status: p.relationship_status,
          preferences: p.preferences,
          looking_for: p.looking_for,
          interests: p.interests,
          spoken_languages: p.spoken_languages,
          photos: me.photos,
        }}
      />
      <View style={{ marginTop: space.xl }}>
        <Button title={t('home.editProfile')} onPress={() => router.push('/edit-profile')} />
        <Button title={t('home.managePhotos')} onPress={() => router.push('/photos')} variant="secondary" />
      </View>
    </ScrollView>
  );
}
