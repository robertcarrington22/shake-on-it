import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useTheme } from '@/lib/theme';
import { RevealContext, useKeyboardScroll } from '@/lib/keyboard';
import { Back, Close } from './icons';
import { Press } from './ui';

/**
 * Page frame: safe areas, a color field (theme ground by default), optional scroll, optional pinned footer.
 * With the keyboard up the footer rides just above it, unless `hideFooterWhileTyping` (for footers that
 * aren't the next step, like a bet's action buttons while you write trash talk).
 */
export function Screen({ children, footer, scroll = true, bg, pad = 20, style, light, hideFooterWhileTyping }: {
  children: ReactNode; footer?: ReactNode; scroll?: boolean; bg?: string; pad?: number; style?: StyleProp<ViewStyle>; light?: boolean;
  hideFooterWhileTyping?: boolean;
}) {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const kb = useKeyboardScroll();
  const showFooter = !!footer && !(hideFooterWhileTyping && kb.shown);
  if (!showFooter) kb.setFooterHeight(0);
  const body = { paddingHorizontal: pad, paddingTop: ins.top + 8, paddingBottom: showFooter ? 24 : kb.shown ? 20 : ins.bottom + 28 };
  return (
    <RevealContext.Provider value={kb.reveal}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: bg ?? t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <StatusBar style={light ? 'light' : t.statusBar} />
        {scroll ? (
          <ScrollView {...kb.scrollProps} contentContainerStyle={[body, style]} showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        ) : (
          <View style={[{ flex: 1 }, body, style]}>{children}</View>
        )}
        {showFooter ? (
          <View
            onLayout={(e) => kb.setFooterHeight(e.nativeEvent.layout.height)}
            // The home-indicator inset sits under the keyboard, so drop it while typing.
            style={{ paddingHorizontal: pad, paddingTop: 12, paddingBottom: kb.shown ? 10 : ins.bottom + 14, gap: 10 }}
          >
            {footer}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </RevealContext.Provider>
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
