import React from 'react';
import { ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';
import PhotoManager from '../../components/PhotoManager';
import { Body } from '../../components/ui';
import { space } from '../../theme';

export default function Photos() {
  const { t } = useTranslation();
  return (
    <ScrollView contentContainerStyle={{ padding: space.l, paddingBottom: space.xl * 2 }}>
      <Body muted>{t('photos.intro')}</Body>
      <PhotoManager />
    </ScrollView>
  );
}
