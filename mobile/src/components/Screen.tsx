import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useTheme } from '@/lib/theme';
import { Back, Close } from './icons';
import { Press } from './ui';

/** Page frame: safe areas, a color field (theme ground by default), optional scroll, optional pinned footer. */
export function Screen({ children, footer, scroll = true, bg, pad = 20, style, light }: {
  children: ReactNode; footer?: ReactNode; scroll?: boolean; bg?: string; pad?: number; style?: StyleProp<ViewStyle>; light?: boolean;
}) {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const body = { paddingHorizontal: pad, paddingTop: ins.top + 8, paddingBottom: footer ? 24 : ins.bottom + 28 };
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: bg ?? t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style={light ? 'light' : t.statusBar} />
      {scroll ? (
        <ScrollView contentContainerStyle={[body, style]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, body, style]}>{children}</View>
      )}
      {footer ? <View style={{ paddingHorizontal: pad, paddingTop: 12, paddingBottom: ins.bottom + 14, gap: 10 }}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

/** Round back/close control. `onColor` makes it a frosted disc for color-field screens. */
export function NavButton({ kind = 'back', onColor, onPress }: { kind?: 'back' | 'close'; onColor?: boolean; onPress?: () => void }) {
  const t = useTheme();
  const c = onColor ? '#FFFFFF' : t.ink;
  return (
    <Press
      onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
      style={[st.nav, { backgroundColor: onColor ? 'rgba(255,255,255,0.16)' : t.surface }]}
      accessibilityLabel={kind === 'back' ? 'Back' : 'Close'}
    >
      {kind === 'back' ? <Back color={c} /> : <Close color={c} />}
    </Press>
  );
}

const st = StyleSheet.create({
  nav: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
