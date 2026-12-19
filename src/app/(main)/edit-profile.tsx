import React from 'react';
import { ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth';
import ProfileForm from '../../components/ProfileForm';
import { Loading } from '../../components/ui';
import { space } from '../../theme';

export default function EditProfile() {
  const router = useRouter();
  const { t } = useTranslation();
  const { me, setMe } = useAuth();
  if (!me) return <Loading />;

  return (
    <ScrollView contentContainerStyle={{ padding: space.l, paddingBottom: space.xl * 2 }} keyboardShouldPersistTaps="handled">
      <ProfileForm
        me={me}
        submitLabel={t('common.save')}
        onSaved={(updated) => {
          setMe(updated);
          router.back();
        }}
      />
    </ScrollView>
  );
}
