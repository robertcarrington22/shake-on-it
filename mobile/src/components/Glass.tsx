import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type ColorValue, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { LinearGradient } from 'expo-linear-gradient';
import MaskedView from '@react-native-masked-view/masked-view';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useThemeMode } from '@/lib/theme';

/**
 * iOS 26 look (Dec 3, 2026): bars are a feathered blur that content scrolls under, and controls float on
 * Liquid Glass. On iOS 26+ that's Apple's real UIGlassEffect; older iOS gets a system material blur, web a
 * CSS backdrop blur, Android a translucent fill. Same shapes everywhere so the layout never shifts.
 */
const LIQUID = Platform.OS === 'ios' && isLiquidGlassAvailable();

/** A Liquid Glass surface. `tint` colors the glass (a black "New" button); `onColor` is for color-field screens. */
export function Glass({ children, style, tint, onColor, interactive = true }: {
  children?: ReactNode; style?: StyleProp<ViewStyle>; tint?: ColorValue; onColor?: boolean; interactive?: boolean;
}) {
  const { mode } = useThemeMode();
  const dark = mode === 'dark' || onColor;
  const flat = StyleSheet.flatten(style) ?? {};
  const radius = flat.borderRadius ?? 999;
  if (LIQUID) {
    return (
      <GlassView glassEffectStyle={onColor ? 'clear' : 'regular'} tintColor={tint} isInteractive={interactive}
        colorScheme={onColor ? 'dark' : mode} style={[{ borderRadius: radius, overflow: 'hidden' }, style]}>
        {children}
      </GlassView>
    );
  }
  // Fallback glass: blur + a translucent fill + a hairline rim of light, like the pre-26 material.
  const fill = tint ?? (dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.62)');
  const rim = dark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.9)';
  return (
    <View style={[st.fallback, { borderRadius: radius, borderColor: rim }, !onColor && st.shadow, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden', zIndex: -1 }]}>
        {Platform.OS === 'android' || tint ? null : (
          <BlurView intensity={40} tint={dark ? 'systemThinMaterialDark' : 'systemThinMaterialLight'} style={StyleSheet.absoluteFill} />
        )}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: fill }]} />
      </View>
      {children}
    </View>
  );
}

/**
 * The scroll-edge effect: blur that's strongest at the screen edge and feathers to nothing, plus a soft
 * wash of the page color so text under the bar stays readable. Put it absolutely at the top or bottom.
 */
export function FeatherBlur({ edge = 'top', height, color, style }: {
  edge?: 'top' | 'bottom'; height: number; color: string; style?: StyleProp<ViewStyle>;
}) {
  const { mode } = useThemeMode();
  const pos: ViewStyle = { position: 'absolute', left: 0, right: 0, height, [edge]: 0 };
  const to = edge === 'top' ? { start: { x: 0, y: 0 }, end: { x: 0, y: 1 } } : { start: { x: 0, y: 1 }, end: { x: 0, y: 0 } };
  const wash = <LinearGradient pointerEvents="none" colors={[alpha(color, 0.86), alpha(color, 0.5), alpha(color, 0)]}
    locations={[0, 0.55, 1]} {...to} style={StyleSheet.absoluteFill} />;
  if (Platform.OS === 'web') {
    const dir = edge === 'top' ? 'to bottom' : 'to top';
    return (
      <View pointerEvents="none" style={[pos, style]}>
        <View style={[StyleSheet.absoluteFill, {
          // react-native-web passes these through to CSS.
          backdropFilter: 'blur(14px) saturate(1.6)', WebkitBackdropFilter: 'blur(14px) saturate(1.6)',
          maskImage: `linear-gradient(${dir}, #000 35%, transparent)`, WebkitMaskImage: `linear-gradient(${dir}, #000 35%, transparent)`,
        } as ViewStyle]} />
        {wash}
      </View>
    );
  }
  return (
    <View pointerEvents="none" style={[pos, style]}>
      {Platform.OS === 'ios' ? (
        <MaskedView style={StyleSheet.absoluteFill}
          maskElement={<LinearGradient colors={['#000', '#000', 'transparent']} locations={[0, 0.35, 1]} {...to} style={StyleSheet.absoluteFill} />}>
          <BlurView intensity={28} tint={mode === 'dark' ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'} style={StyleSheet.absoluteFill} />
        </MaskedView>
      ) : null}
      {wash}
    </View>
  );
}

/** An SF Symbol on iOS, the app's own SVG icon everywhere else. */
export function Sym({ name, size = 20, color, weight = 'semibold', fallback }: {
  name: SymbolViewProps['name']; size?: number; color: string; weight?: 'regular' | 'medium' | 'semibold' | 'bold'; fallback: ReactNode;
}) {
  if (Platform.OS !== 'ios') return <>{fallback}</>;
  return <SymbolView name={name} size={size} tintColor={color} weight={weight} fallback={fallback} style={{ width: size + 4, height: size + 4 }} />;
}

/** '#RRGGBB' (or 'rgb'/'rgba') to the same color at `a` opacity. */
export function alpha(c: string, a: number) {
  if (c.startsWith('#') && c.length === 7) {
    const n = parseInt(c.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  return c;
}

const st = StyleSheet.create({
  // zIndex 0 makes a stacking context so the -1 fill sits under bare children (an SVG) on web too.
  fallback: { borderWidth: StyleSheet.hairlineWidth, zIndex: 0 },
  shadow: { shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 4 },
});
