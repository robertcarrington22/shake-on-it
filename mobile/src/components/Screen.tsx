import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useTheme } from '@/lib/theme';
import { RevealContext, useKeyboardScroll } from '@/lib/keyboard';
import { Back, Close } from './icons';
import { FeatherBlur, Glass, Sym } from './Glass';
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
        {/* Content slides under the status bar through a feathered blur, like iOS 26's scroll edge. */}
        <FeatherBlur edge="top" height={ins.top + 18} color={bg ?? t.bg} />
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

/** Back/close control: a Liquid Glass disc with an SF Symbol. `onColor` makes it clear glass for color-field screens. */
export function NavButton({ kind = 'back', onColor, onPress }: { kind?: 'back' | 'close'; onColor?: boolean; onPress?: () => void }) {
  const t = useTheme();
  const c = onColor ? '#FFFFFF' : t.ink;
  return (
    <Press
      onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
      scaleTo={0.92}
      style={st.wrap}
      accessibilityLabel={kind === 'back' ? 'Back' : 'Close'}
    >
      <Glass onColor={onColor} style={st.nav}>
        {kind === 'back'
          ? <Sym name="chevron.left" size={19} color={c} fallback={<Back color={c} size={22} />} />
          : <Sym name="xmark" size={17} color={c} fallback={<Close color={c} size={20} />} />}
      </Glass>
    </Press>
  );
}

const st = StyleSheet.create({
  wrap: { alignSelf: 'flex-start' },
  nav: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
