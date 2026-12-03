import { createElement, Fragment, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { font, radius, useTheme } from '@/lib/theme';
import { useReveal } from '@/lib/keyboard';
import { Check } from './icons';

/* ---------- Type ---------- */
type Variant = 'hero' | 'display' | 'h1' | 'h2' | 'bet' | 'betSm' | 'body' | 'bodyStrong' | 'small' | 'mono' | 'num';
export const V: Record<Variant, TextStyle> = {
  hero: { fontFamily: font.black, fontSize: 38, lineHeight: 43, letterSpacing: -0.77 },
  display: { fontFamily: font.black, fontSize: 30, lineHeight: 35, letterSpacing: -0.49 },
  h1: { fontFamily: font.heavy, fontSize: 26, lineHeight: 29, letterSpacing: -0.32 },
  h2: { fontFamily: font.heavy, fontSize: 19, lineHeight: 23, letterSpacing: -0.17 },
  bet: { fontFamily: font.heavy, fontSize: 32, lineHeight: 34, letterSpacing: -0.42 },
  betSm: { fontFamily: font.bold, fontSize: 21, lineHeight: 24, letterSpacing: -0.21 },
  body: { fontFamily: font.med, fontSize: 16, lineHeight: 22, letterSpacing: 0 },
  bodyStrong: { fontFamily: font.bold, fontSize: 16, lineHeight: 22, letterSpacing: -0.07 },
  small: { fontFamily: font.med, fontSize: 14, lineHeight: 19 },
  mono: { fontFamily: font.mono, fontSize: 12.5, lineHeight: 17, letterSpacing: 0 },
  num: { fontFamily: font.black, fontSize: 64, lineHeight: 62, letterSpacing: -1.05, fontVariant: ['tabular-nums'] },
};

export function T({ v = 'body', c, style, children, lines, center }: {
  v?: Variant; c?: string; style?: StyleProp<TextStyle>; children: ReactNode; lines?: number; center?: boolean;
}) {
  const t = useTheme();
  // Small labels are sentence case ("Jake says", "Settles Jun 11"), never typewriter lowercase.
  const body = v === 'mono' ? sentence(children) : children;
  return (
    <Text numberOfLines={lines} style={[V[v], { color: c ?? t.ink }, center && { textAlign: 'center' }, style]}>
      {body}
    </Text>
  );
}

function sentence(children: ReactNode): ReactNode {
  const cap = (s: string) => s.replace(/^(\s*)(\p{Ll})/u, (_, sp: string, ch: string) => sp + ch.toUpperCase());
  if (typeof children === 'string') return cap(children);
  if (Array.isArray(children) && typeof children[0] === 'string') return createElement(Fragment, null, cap(children[0]), ...children.slice(1));
  return children;
}

/* ---------- Pressable with a physical press ---------- */
export function Press({ onPress, onLongPress, children, style, disabled, haptic = true, scaleTo = 0.97, accessibilityLabel, flex }: {
  onPress?: () => void; onLongPress?: () => void; children: ReactNode; style?: StyleProp<ViewStyle>; disabled?: boolean; haptic?: boolean; scaleTo?: number; accessibilityLabel?: string; flex?: number;
}) {
  const [s] = useState(() => new Animated.Value(1));
  const to = (v: number) => Animated.spring(s, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  // Flex belongs on the outer Pressable so siblings in a row share space; the inner view keeps its own size.
  const { flex: styleFlex, ...inner } = StyleSheet.flatten(style) ?? {};
  const outerFlex = flex ?? styleFlex;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      style={outerFlex ? { flex: outerFlex } : undefined}
      onPressIn={() => to(scaleTo)}
      onPressOut={() => to(1)}
      onPress={() => {
        if (haptic) Haptics.selectionAsync().catch(() => {});
        onPress?.();
      }}
      onLongPress={onLongPress ? () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); onLongPress(); } : undefined}
    >
      <Animated.View style={[inner, { transform: [{ scale: s }] }, disabled && { opacity: 0.35 }]}>{children}</Animated.View>
    </Pressable>
  );
}

/* ---------- Button ---------- */
type BtnKind = 'brand' | 'ink' | 'paper' | 'outline' | 'ghost' | 'glass' | 'good' | 'bad';
export function Btn({ label, onPress, kind = 'ink', loading, disabled, big, style, icon, color }: {
  label: string; onPress?: () => void; kind?: BtnKind; loading?: boolean; disabled?: boolean; big?: boolean;
  style?: StyleProp<ViewStyle>; icon?: ReactNode; color?: string;
}) {
  const t = useTheme();
  const bg = { brand: t.brand, ink: t.ink, paper: '#FFFFFF', outline: 'transparent', ghost: 'transparent', glass: 'rgba(255,255,255,0.16)', good: t.good, bad: t.bad }[kind];
  const fg = color ?? { brand: '#FFFFFF', ink: t.bg, paper: '#0E0D0B', outline: t.ink, ghost: t.ink2, glass: '#FFFFFF', good: '#FFFFFF', bad: '#FFFFFF' }[kind];
  return (
    <Press
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityLabel={label}
      style={[
        st.btn,
        { backgroundColor: bg, height: big ? 62 : 52 },
        kind === 'outline' && { borderWidth: 2, borderColor: color ?? t.ink },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={st.row}>
          {icon}
          <Text style={{ fontFamily: font.heavy, fontSize: big ? 18 : 16, color: fg, letterSpacing: -0.1 }}>{label}</Text>
        </View>
      )}
    </Press>
  );
}

/* ---------- Monogram / photo ---------- */
export function Avatar({ name, seed, size = 44, image, ring, onColor }: {
  name: string; seed: string; size?: number; image?: string | null; ring?: string; onColor?: boolean;
}) {
  const t = useTheme();
  const letter = (name.match(/\p{L}|\p{N}/u)?.[0] ?? '').toUpperCase();
  const box = { width: size, height: size, borderRadius: size / 2 };
  // The tint sits on a solid ground so overlapping monograms (feed pairs, watcher stacks) stay crisp.
  const inner = image ? (
    <Image source={{ uri: image }} style={box} />
  ) : (
    <View style={[box, { backgroundColor: onColor ? 'transparent' : t.surface }]}>
      <View style={[box, st.center, { backgroundColor: onColor ? 'rgba(255,255,255,0.18)' : t.ink }]}>
        <Text style={{ color: onColor ? '#FFFFFF' : t.bg, fontFamily: font.black, fontSize: size * 0.46, letterSpacing: -0.35, marginTop: -1 }}>{letter}</Text>
      </View>
    </View>
  );
  if (!ring) return inner;
  return <View style={{ padding: 3, borderRadius: size, borderWidth: 2.5, borderColor: ring }}>{inner}</View>;
}

/* ---------- Option row (typographic menu, replaces pill chips) ---------- */
export function Option({ label, sub, on, onPress, first }: { label: string; sub?: string; on: boolean; onPress: () => void; first?: boolean }) {
  const t = useTheme();
  return (
    <Press onPress={onPress} scaleTo={0.99} style={[st.option, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]} accessibilityLabel={label}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontFamily: font.heavy, fontSize: 22, letterSpacing: -0.24, color: on ? t.brand : t.ink }}>{label}</Text>
        {sub ? <T v="mono" c={t.ink3}>{sub}</T> : null}
      </View>
      <View style={[st.tick, on ? { backgroundColor: t.brand, borderColor: t.brand } : { borderColor: t.line }]}>
        {on ? <Check color="#FFFFFF" size={16} stroke={3.2} /> : null}
      </View>
    </Press>
  );
}

/* ---------- Underline input ---------- */
export function Field({ label, style, big, onColor, onFocus, ...rest }: TextInputProps & { label?: string; big?: boolean; onColor?: boolean }) {
  const t = useTheme();
  const reveal = useReveal();
  const fg = onColor ? '#FFFFFF' : t.ink;
  return (
    <View style={{ gap: 4 }}>
      {label ? <T v="mono" c={onColor ? 'rgba(255,255,255,0.7)' : t.ink2}>{label}</T> : null}
      <TextInput
        placeholderTextColor={onColor ? 'rgba(255,255,255,0.45)' : t.ink3}
        selectionColor={onColor ? '#FFFFFF' : t.brand}
        style={[
          { color: fg, fontFamily: font.heavy, fontSize: big ? 28 : 20, letterSpacing: big ? -1 : -0.5, paddingVertical: 10,
            borderBottomWidth: 2, borderBottomColor: onColor ? 'rgba(255,255,255,0.4)' : t.ink },
          Platform.OS === 'web' && ({ outlineStyle: 'none' } as object),
          style,
        ]}
        onFocus={(e) => { onFocus?.(e); setTimeout(reveal, 80); }}
        {...rest}
      />
    </View>
  );
}

export const st = StyleSheet.create({
  btn: { borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  center: { alignItems: 'center', justifyContent: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 15 },
  tick: { width: 26, height: 26, borderRadius: 4, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
