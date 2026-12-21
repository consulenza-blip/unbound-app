import React, { useEffect, useLayoutEffect, useState } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { community, type EventInput } from '../../lib/community';
import { formatDateInput } from '../../lib/dates';
import { errorMessage, optionLabel } from '../../lib/i18n';
import { useOptions } from '../../lib/options';
import { EventCover } from '../../components/Community';
import { Body, Button, Chips, EmptyState, ErrorBanner, Field, Loading, SectionLabel } from '../../components/ui';
import { colors, radius, space } from '../../theme';

const pad = (n: number) => String(n).padStart(2, '0');

/** Mentre si scrive: 2030 -> 20:30 */
function formatTimeInput(text: string): string {
  const d = text.replace(/\D/g, '').slice(0, 4);
  return d.length <= 2 ? d : `${d.slice(0, 2)}:${d.slice(2)}`;
}

/** GG/MM/AAAA + HH:MM, all'ora del telefono -> Date, oppure null */
function toDate(day: string, time: string): Date | null {
  const dm = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(day);
  const tm = /^(\d{2}):(\d{2})$/.exec(time);
  if (!dm || !tm) return null;
  const [y, mo, d, h, mi] = [Number(dm[3]), Number(dm[2]), Number(dm[1]), Number(tm[1]), Number(tm[2])];
  if (h > 23 || mi > 59) return null;
  const date = new Date(y, mo - 1, d, h, mi);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return date;
}

const dayOf = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
const timeOf = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** Copertina dalla galleria: JPEG 16:9, lato lungo massimo 1600 px */
async function pickCover(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [16, 9], quality: 1 });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  const ctx = ImageManipulator.manipulate(asset.uri);
  if (asset.width > 1600 || asset.height > 1600) ctx.resize(asset.width >= asset.height ? { width: 1600 } : { height: 1600 });
  const image = await ctx.renderAsync();
  const saved = await image.saveAsync({ compress: 0.85, format: SaveFormat.JPEG });
  return saved.uri;
}

/** Creazione e modifica di un evento (solo amministratrici). Data e ora sono quelle del telefono. */
export default function EventEdit() {
  const { t } = useTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const { me } = useAuth();
  const { options } = useOptions();
  const params = useLocalSearchParams<{ id?: string }>();
  const editId = params.id ? Number(params.id) : null;

  const [loaded, setLoaded] = useState(editId === null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [country, setCountry] = useState(me?.profile.country ?? 'ES');
  const [city, setCity] = useState(me?.profile.city ?? '');
  const [venue, setVenue] = useState('');
  const [day, setDay] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [capacity, setCapacity] = useState('');
  const [organizer, setOrganizer] = useState('UNBOUND');
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [newCover, setNewCover] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ title: editId ? t('events.editTitle') : t('events.createTitle') });
  }, [navigation, editId, t]);

  // In modifica: campi già compilati
  useEffect(() => {
    if (editId === null) return;
    community
      .event(editId)
      .then(({ event: e }) => {
        const s = new Date(e.starts_at);
        setTitle(e.title);
        setCategory(e.category);
        setDescription(e.description ?? '');
        setCountry(e.country);
        setCity(e.city);
        setVenue(e.venue);
        setDay(dayOf(s));
        setStart(timeOf(s));
        setEnd(e.ends_at ? timeOf(new Date(e.ends_at)) : '');
        setCapacity(e.capacity !== null ? String(e.capacity) : '');
        setOrganizer(e.organizer_name);
        setCoverUrl(e.cover_url);
        setLoaded(true);
      })
      .catch((e) => setError(errorMessage(e instanceof ApiError ? e.code : 'generic')));
  }, [editId]);

  if (me?.role !== 'admin') return <EmptyState title={t('events.createTitle')} body={t('errors.forbidden')} />;
  if (!options || !loaded) return error ? <View style={{ padding: space.l }}><ErrorBanner message={error} /></View> : <Loading />;

  const fieldError = (k: string) => (fields[k] ? t(`fieldErrors.${fields[k]}`, { defaultValue: t('fieldErrors.invalid') }) : null);

  const chooseCover = async () => {
    try {
      const uri = await pickCover();
      if (uri) setNewCover(uri);
    } catch {
      setError(errorMessage('generic'));
    }
  };

  const save = async () => {
    const local: Record<string, string> = {};
    const startDate = toDate(day, start);
    let endDate: Date | null = null;
    if (title.trim().length < 3) local.title = 'length';
    if (!category) local.category = 'required';
    if (city.trim().length < 2) local.city = 'length';
    if (venue.trim().length < 2) local.venue = 'length';
    if (organizer.trim().length < 2) local.organizer_name = 'length';
    if (!startDate) local.starts_at = 'invalid';
    if (end) {
      endDate = toDate(day, end);
      if (!endDate) local.ends_at = 'invalid';
      else if (startDate && endDate <= startDate) endDate = new Date(endDate.getTime() + 24 * 3600 * 1000); // finisce dopo mezzanotte
    }
    if (capacity && !(Number(capacity) >= 1)) local.capacity = 'invalid';
    setFields(local);
    if (Object.keys(local).length || !startDate) {
      setError(t('errors.invalid_input'));
      return;
    }

    const body: EventInput = {
      title: title.trim(),
      description: description.trim(),
      category,
      country,
      city: city.trim(),
      venue: venue.trim(),
      starts_at: startDate.toISOString(),
      ends_at: endDate ? endDate.toISOString() : null,
      capacity: capacity ? Number(capacity) : null,
      organizer_name: organizer.trim(),
    };
    setSaving(true);
    setError(null);
    try {
      const saved = editId ? await community.updateEvent(editId, body) : await community.createEvent(body);
      const id = saved.event.id;
      if (newCover) {
        const form = new FormData();
        form.append('photo', new File(newCover) as unknown as Blob);
        try {
          await community.uploadCover(id, form);
        } catch (e) {
          // L'evento è salvato: si avvisa solo che la copertina non è stata caricata
          setError(t('events.coverFailed', { error: errorMessage(e instanceof ApiError ? e.code : 'generic') }));
          setSaving(false);
          if (!editId) router.replace({ pathname: '/event-edit', params: { id: String(id) } });
          return;
        }
      }
      if (editId) router.back();
      else router.replace(`/event/${id}`);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'invalid_input') setFields(e.fields);
      setError(errorMessage(e instanceof ApiError ? e.code : 'generic'));
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space.l, paddingBottom: space.xl * 2 }} keyboardShouldPersistTaps="handled">
      {!editId ? <Body muted>{t('events.createIntro')}</Body> : null}
      <SectionLabel>{t('events.cover')}</SectionLabel>
      <View style={{ borderRadius: radius.m, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
        {newCover ? <Image source={{ uri: newCover }} style={{ height: 180, width: '100%' }} resizeMode="cover" /> : <EventCover url={coverUrl} height={180} radiusTop={false} />}
      </View>
      <Button title={newCover || coverUrl ? t('events.changeCover') : t('events.addCover')} variant="secondary" onPress={chooseCover} />

      <View style={{ height: space.l }} />
      <Field label={t('events.fTitle')} value={title} onChangeText={setTitle} maxLength={100} error={fieldError('title')} />
      <SectionLabel>{t('events.category')}</SectionLabel>
      <Chips
        items={(options.event_category ?? []).map((code) => ({ code, label: optionLabel('event_category', code) }))}
        selected={category ? [category] : []}
        onToggle={setCategory}
      />
      {fieldError('category') ? <Text style={{ color: colors.error, marginTop: 4 }}>{fieldError('category')}</Text> : null}
      <View style={{ height: space.m }} />
      <Field label={t('events.fDescription')} value={description} onChangeText={setDescription} multiline maxLength={3000} error={fieldError('description')} />

      <SectionLabel>{t('events.when')}</SectionLabel>
      <Field label={t('events.day')} value={day} onChangeText={(v) => setDay(formatDateInput(v))} keyboardType="number-pad" placeholder="GG/MM/AAAA" maxLength={10} error={fieldError('starts_at')} />
      <View style={{ flexDirection: 'row', gap: space.m }}>
        <View style={{ flex: 1 }}>
          <Field label={t('events.startTime')} value={start} onChangeText={(v) => setStart(formatTimeInput(v))} keyboardType="number-pad" placeholder="20:30" maxLength={5} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label={t('events.endTime')} value={end} onChangeText={(v) => setEnd(formatTimeInput(v))} keyboardType="number-pad" placeholder={t('common.optional')} maxLength={5} error={fieldError('ends_at')} />
        </View>
      </View>
      <Body muted>{t('events.timeHint')}</Body>

      <SectionLabel>{t('events.where')}</SectionLabel>
      <Chips items={(options.country ?? []).map((code) => ({ code, label: optionLabel('country', code) }))} selected={[country]} onToggle={setCountry} />
      <View style={{ height: space.m }} />
      <Field label={t('events.city')} value={city} onChangeText={setCity} maxLength={80} error={fieldError('city')} hint={t('events.cityHint')} />
      <Field label={t('events.venue')} value={venue} onChangeText={setVenue} maxLength={200} error={fieldError('venue')} placeholder={t('events.venuePlaceholder')} />

      <SectionLabel>{t('events.details')}</SectionLabel>
      <Field label={t('events.capacity')} value={capacity} onChangeText={(v) => setCapacity(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" placeholder={t('events.capacityPlaceholder')} error={fieldError('capacity')} />
      <Field label={t('events.organizer')} value={organizer} onChangeText={setOrganizer} maxLength={80} error={fieldError('organizer_name')} />

      <ErrorBanner message={error} />
      <Button title={editId ? t('common.save') : t('events.publish')} onPress={save} loading={saving} />
      {!editId ? <Body muted>{t('events.publishHint')}</Body> : null}
    </ScrollView>
  );
}
