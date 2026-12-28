import React from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, space } from '../theme';

export type SheetAction = {
  label: string;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  destructive?: boolean;
  onPress: () => void;
};

/**
 * Menu che sale dal basso. Su Android gli avvisi di sistema mostrano al massimo tre pulsanti:
 * per i menu con più voci si usa questo.
 */
export function Sheet({ visible, title, subtitle, actions, cancelLabel, onClose }: {
  visible: boolean;
  title?: string;
  subtitle?: string;
  actions: SheetAction[];
  cancelLabel: string;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' }} onPress={onClose} accessibilityLabel={cancelLabel}>
        <Pressable
          onPress={() => undefined}
          style={{ backgroundColor: colors.surface, borderTopLeftRadius: radius.m, borderTopRightRadius: radius.m, paddingTop: space.m, paddingBottom: insets.bottom + space.s }}
        >
          {title ? (
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16, paddingHorizontal: space.l, marginBottom: subtitle ? 2 : space.s }} numberOfLines={1}>
              {title}
            </Text>
          ) : null}
          {subtitle ? (
            <Text style={{ color: colors.textMuted, paddingHorizontal: space.l, marginBottom: space.s }} numberOfLines={3}>
              {subtitle}
            </Text>
          ) : null}
          {actions.map((a) => (
            <Pressable
              key={a.label}
              accessibilityRole="button"
              onPress={() => {
                onClose();
                a.onPress();
              }}
              style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: space.m, paddingVertical: 14, paddingHorizontal: space.l }, pressed && { backgroundColor: colors.surfaceAlt }]}
            >
              {a.icon ? <Ionicons name={a.icon} size={22} color={a.destructive ? colors.error : colors.text} /> : null}
              <Text style={{ color: a.destructive ? colors.error : colors.text, fontSize: 16 }}>{a.label}</Text>
            </Pressable>
          ))}
          <View style={{ height: 1, backgroundColor: colors.border, marginVertical: space.xs }} />
          <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [{ paddingVertical: 14, paddingHorizontal: space.l }, pressed && { backgroundColor: colors.surfaceAlt }]}>
            <Text style={{ color: colors.textMuted, fontSize: 16, fontWeight: '600' }}>{cancelLabel}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
