import React, { useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import { useTranslation } from 'react-i18next';
import { api, ApiError, authHeaders } from '../lib/api';
import { errorMessage } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import type { Me, Photo } from '../lib/types';
import { MAX_PHOTOS, SHOW_ERROR_DETAILS } from '../config';
import { colors, radius, space } from '../theme';
import { Body, Button, ErrorBanner } from './ui';

/** Sceglie una foto dalla galleria e la prepara: JPEG, lato lungo massimo 1600 px */
async function pickPhoto(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [4, 5],
    quality: 1,
  });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  const ctx = ImageManipulator.manipulate(asset.uri);
  if (asset.width > 1600 || asset.height > 1600) {
    ctx.resize(asset.width >= asset.height ? { width: 1600 } : { height: 1600 });
  }
  const image = await ctx.renderAsync();
  const saved = await image.saveAsync({ compress: 0.85, format: SaveFormat.JPEG });
  return saved.uri;
}

function photoForm(uri: string): FormData {
  const form = new FormData();
  // Da Expo SDK 56 il fetch globale è expo/fetch: non accetta più l'oggetto { uri, name, type }
  // di React Native, vuole un File di expo-file-system (che ha bytes(), name e type).
  form.append('photo', new File(uri) as unknown as Blob);
  return form;
}

export default function PhotoManager() {
  const { t } = useTranslation();
  const { me, setMe } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const photos: Photo[] = me?.photos ?? [];

  const run = async (key: string, fn: () => Promise<Me | null>) => {
    setBusy(key);
    setError(null);
    try {
      const updated = await fn();
      if (updated) setMe(updated);
    } catch (e) {
      let message = errorMessage(e instanceof ApiError ? e.code : 'generic');
      const detail = e instanceof ApiError ? e.detail : e instanceof Error ? e.message : undefined;
      if (SHOW_ERROR_DETAILS && detail) message += ` (${detail})`;
      setError(message);
    } finally {
      setBusy(null);
    }
  };

  const add = () =>
    run('add', async () => {
      const uri = await pickPhoto();
      return uri ? api<Me>('/me/photos', { method: 'POST', form: photoForm(uri) }) : null;
    });

  const replace = (id: number) =>
    run(`replace-${id}`, async () => {
      const uri = await pickPhoto();
      return uri ? api<Me>(`/me/photos/${id}/replace`, { method: 'POST', form: photoForm(uri) }) : null;
    });

  const remove = (id: number) =>
    Alert.alert(t('photos.deleteTitle'), t('photos.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => run(`delete-${id}`, () => api<Me>(`/me/photos/${id}`, { method: 'DELETE' })) },
    ]);

  const makeMain = (id: number) =>
    run(`main-${id}`, () => {
      const ids = [id, ...photos.map((p) => p.id).filter((x) => x !== id)];
      return api<Me>('/me/photos/order', { method: 'PUT', body: { ids } });
    });

  return (
    <View>
      <ErrorBanner message={error} />
      <Body muted>{t('photos.counter', { n: photos.length, max: MAX_PHOTOS })}</Body>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.m, marginTop: space.m }}>
        {photos.map((p, index) => (
          <View key={p.id} style={{ width: '47%' }}>
            <Image
              source={{ uri: p.url, headers: authHeaders() }}
              style={{ width: '100%', aspectRatio: 4 / 5, borderRadius: radius.m, backgroundColor: colors.surface }}
            />
            {index === 0 ? <Text style={{ color: colors.pink, marginTop: 6, fontWeight: '600' }}>{t('photos.main')}</Text> : null}
            {index > 0 ? (
              <PhotoAction label={t('photos.makeMain')} onPress={() => makeMain(p.id)} disabled={!!busy} />
            ) : null}
            <PhotoAction label={busy === `replace-${p.id}` ? t('photos.uploading') : t('photos.replace')} onPress={() => replace(p.id)} disabled={!!busy} />
            <PhotoAction label={t('common.delete')} onPress={() => remove(p.id)} disabled={!!busy} danger />
          </View>
        ))}
      </View>

      {photos.length < MAX_PHOTOS ? (
        <View style={{ marginTop: space.l }}>
          <Button title={busy === 'add' ? t('photos.uploading') : t('photos.add')} onPress={add} loading={busy === 'add'} disabled={!!busy} variant="secondary" />
        </View>
      ) : null}
    </View>
  );
}

function PhotoAction({ label, onPress, disabled, danger = false }: { label: string; onPress: () => void; disabled: boolean; danger?: boolean }) {
  return (
    <Pressable onPress={disabled ? undefined : onPress} style={{ paddingVertical: 6, opacity: disabled ? 0.5 : 1 }}>
      <Text style={{ color: danger ? colors.error : colors.lilac }}>{label}</Text>
    </Pressable>
  );
}
