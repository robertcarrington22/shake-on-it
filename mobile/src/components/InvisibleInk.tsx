import { memo, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, {
  Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue,
} from 'react-native-reanimated';

type Line = { x: number; y: number; width: number; height: number };
type Speck = { x: number; y: number; r: number; ph: number; sp: number; ax: number; ay: number };

/**
 * Invisible ink (like iMessage): the text keeps its exact layout, but while `hidden` it's swapped for
 * drifting, twinkling specks laid over each line of type. Used for private bets.
 */
export function InvisibleInk({ text, style, color, hidden, lines: maxLines }: {
  text: string; style?: StyleProp<TextStyle>; color: string; hidden: boolean; lines?: number;
}) {
  const [lines, setLines] = useState<Line[]>([]);
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const still = useReducedMotion();
  const clock = useSharedValue(0);
  const shown = useSharedValue(hidden ? 0 : 1);

  useEffect(() => {
    if (still) return;
    // Specks move on whole cycles of this clock, so the loop has no visible seam.
    clock.value = withRepeat(withTiming(1, { duration: 7000, easing: Easing.linear }), -1, false);
  }, [still, clock]);
  useEffect(() => { shown.value = withTiming(hidden ? 0 : 1, { duration: 380 }); }, [hidden, shown]);

  const flat = StyleSheet.flatten(style) ?? {};
  const fontSize = flat.fontSize ?? 20;
  // Web doesn't report per-line layout; fall back to full-width lines stacked down the text box.
  const shape = useMemo(() => {
    if (lines.length || !box) return lines;
    const lh = flat.lineHeight ?? fontSize * 1.15;
    const n = Math.max(1, Math.round(box.height / lh));
    return Array.from({ length: n }, (_, i) => ({ x: 0, y: i * lh, width: box.width, height: lh }));
  }, [lines, box, flat.lineHeight, fontSize]);
  const specks = useMemo(() => scatter(shape, fontSize, text), [shape, fontSize, text]);
  const textStyle = useAnimatedStyle(() => ({ opacity: shown.value }));
  const inkStyle = useAnimatedStyle(() => ({ opacity: 1 - shown.value }));

  return (
    <View>
      <Animated.Text
        numberOfLines={maxLines}
        style={[style, { color }, textStyle]}
        onLayout={(e) => setBox(e.nativeEvent.layout)}
        onTextLayout={(e) => setLines(e.nativeEvent.lines.slice(0, maxLines ?? undefined).map(({ x, y, width, height }) => ({ x, y, width, height })))}
      >
        {text}
      </Animated.Text>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, inkStyle]}>
        {specks.map((s, i) => <Dot key={i} s={s} clock={clock} color={color} />)}
      </Animated.View>
    </View>
  );
}

const Dot = memo(function Dot({ s, clock, color }: { s: Speck; clock: SharedValue<number>; color: string }) {
  const a = useAnimatedStyle(() => {
    const p = (clock.value * s.sp + s.ph) * Math.PI * 2;
    return {
      opacity: 0.2 + 0.8 * Math.abs(Math.sin(p * 2)),
      transform: [{ translateX: Math.sin(p) * s.ax }, { translateY: Math.cos(p) * s.ay }],
    };
  });
  return <Animated.View style={[{ position: 'absolute', left: s.x, top: s.y, width: s.r * 2, height: s.r * 2, borderRadius: s.r, backgroundColor: color }, a]} />;
});

// Specks fill the body of each line (roughly x-height), denser for bigger type; seeded by the text so they don't jump.
function scatter(lines: Line[], fontSize: number, seedText: string): Speck[] {
  let seed = 0;
  for (let i = 0; i < seedText.length; i++) seed = (seed * 31 + seedText.charCodeAt(i)) >>> 0;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const gap = Math.max(4.5, fontSize * 0.24); // average spacing between specks
  const out: Speck[] = [];
  for (const l of lines) {
    const top = l.y + l.height * 0.22, h = l.height * 0.62;
    const n = Math.round((l.width * h) / (gap * gap));
    for (let i = 0; i < n && out.length < 320; i++) {
      out.push({
        x: l.x + rand() * l.width, y: top + rand() * h,
        r: Math.max(0.7, fontSize * (0.022 + rand() * 0.03)),
        ph: rand(), sp: 1 + Math.floor(rand() * 3),
        ax: fontSize * (0.06 + rand() * 0.14), ay: fontSize * (0.04 + rand() * 0.08),
      });
    }
  }
  return out;
}
