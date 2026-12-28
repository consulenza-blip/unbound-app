import React from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, space } from '../theme';
import { LOGO } from './logoSource';

export function Screen({ children, scroll = true }: { children: React.ReactNode; scroll?: boolean }) {
  const content = scroll ? (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.scroll, { flex: 1 }]}>{children}</View>
  );
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {content}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Logo({ size = 180 }: { size?: number }) {
  return (
    <Image
      source={LOGO}
      style={{ width: size, height: size, borderRadius: size / 2, alignSelf: 'center' }}
      accessibilityIgnoresInvertColors
    />
  );
}

export function Title({ children }: { children: React.ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Body({ children, muted = false, center = false }: { children: React.ReactNode; muted?: boolean; center?: boolean }) {
  return <Text style={[styles.body, muted && { color: colors.textMuted }, center && { textAlign: 'center' }]}>{children}</Text>;
}

export function SectionLabel({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <View style={{ marginTop: space.l, marginBottom: space.s }}>
      <Text style={styles.label}>{children}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
  disabled?: boolean;
};

export function Button({ title, onPress, variant = 'primary', loading = false, disabled = false }: ButtonProps) {
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={off ? undefined : onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && { backgroundColor: colors.magenta },
        variant === 'secondary' && { borderWidth: 1, borderColor: colors.lilac },
        variant === 'danger' && { borderWidth: 1, borderColor: colors.error },
        variant === 'ghost' && { paddingVertical: space.s },
        (pressed || off) && { opacity: 0.6 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.text} />
      ) : (
        <Text
          style={[
            styles.buttonText,
            variant === 'ghost' && { color: colors.lilac, fontWeight: '500' },
            variant === 'danger' && { color: colors.error },
          ]}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}

type FieldProps = TextInputProps & { label: string; error?: string | null; hint?: string };

export function Field({ label, error, hint, style, ...rest }: FieldProps) {
  return (
    <View style={{ marginBottom: space.m }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.textMuted}
        style={[styles.input, !!error && { borderColor: colors.error }, rest.multiline && { minHeight: 110, textAlignVertical: 'top' }, style]}
        {...rest}
      />
      {hint && !error ? <Text style={styles.hint}>{hint}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

export function Checkbox({ checked, onChange, children, error }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode; error?: string | null }) {
  return (
    <View style={{ marginBottom: space.m }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        onPress={() => onChange(!checked)}
        style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.s }}
      >
        <View style={[styles.box, checked && { backgroundColor: colors.magenta, borderColor: colors.magenta }, !!error && { borderColor: colors.error }]}>
          {checked ? <Text style={{ color: colors.text, fontWeight: '700' }}>✓</Text> : null}
        </View>
        <View style={{ flex: 1 }}>{typeof children === 'string' ? <Text style={styles.body}>{children}</Text> : children}</View>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

type ChipsProps = {
  items: { code: string; label: string }[];
  selected: string[];
  onToggle: (code: string) => void;
};

export function Chips({ items, selected, onToggle }: ChipsProps) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
      {items.map((it) => {
        const on = selected.includes(it.code);
        return (
          <Pressable
            key={it.code}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onToggle(it.code)}
            style={[styles.chip, on && { backgroundColor: colors.plum, borderColor: colors.magenta }]}
          >
            <Text style={{ color: on ? colors.text : colors.textMuted }}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View style={styles.banner}>
      <Text style={{ color: colors.error }}>{message}</Text>
    </View>
  );
}

export function SuccessBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View style={[styles.banner, { borderColor: colors.success }]}>
      <Text style={{ color: colors.success }}>{message}</Text>
    </View>
  );
}

export function Loading() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
      <ActivityIndicator size="large" color={colors.magenta} />
    </View>
  );
}

/** Scelta tra due o tre viste (es. «I miei gruppi» / «Tutti») */
export function Segmented<T extends string>({ items, value, onChange }: { items: { code: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.segmented}>
      {items.map((it) => {
        const on = it.code === value;
        return (
          <Pressable
            key={it.code}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(it.code)}
            style={[styles.segment, on && { backgroundColor: colors.plum }]}
          >
            <Text style={{ color: on ? colors.text : colors.textMuted, fontWeight: on ? '700' : '500' }}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Etichetta piccola (stato, categoria) */
export function Tag({ label, tone = 'muted' }: { label: string; tone?: 'muted' | 'accent' | 'warning' | 'success' }) {
  const color = tone === 'accent' ? colors.magenta : tone === 'warning' ? colors.error : tone === 'success' ? colors.success : colors.lilac;
  return (
    <View style={[styles.tag, { borderColor: color }]}>
      <Text style={{ color, fontSize: 12, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

/** Messaggio al centro quando un elenco è vuoto */
export function EmptyState({ title, body, children }: { title: string; body?: string; children?: React.ReactNode }) {
  return (
    <View style={{ padding: space.l, marginTop: space.l }}>
      <Text style={[styles.title, { fontSize: 20, textAlign: 'center', marginBottom: space.s }]}>{title}</Text>
      {body ? <Text style={[styles.body, { color: colors.textMuted, textAlign: 'center' }]}>{body}</Text> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: space.l, paddingBottom: space.xl * 2 },
  title: { color: colors.text, fontSize: 26, fontWeight: '700', marginBottom: space.m },
  body: { color: colors.text, fontSize: 15, lineHeight: 22 },
  label: { color: colors.lilac, fontSize: 14, fontWeight: '600', marginBottom: space.xs },
  hint: { color: colors.textMuted, fontSize: 13, marginTop: space.xs },
  error: { color: colors.error, fontSize: 13, marginTop: space.xs },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.s,
    paddingHorizontal: space.m,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 16,
  },
  button: {
    borderRadius: radius.pill,
    paddingVertical: 14,
    paddingHorizontal: space.l,
    alignItems: 'center',
    marginTop: space.s,
  },
  buttonText: { color: colors.text, fontSize: 16, fontWeight: '700' },
  box: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.lilac,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 3,
  },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: radius.pill },
  tag: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start' },
  banner: {
    borderWidth: 1,
    borderColor: colors.error,
    borderRadius: radius.s,
    padding: space.m,
    marginBottom: space.m,
    backgroundColor: colors.surface,
  },
});
