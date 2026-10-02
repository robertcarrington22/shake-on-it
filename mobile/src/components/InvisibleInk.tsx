import { memo, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue,
  withDelay, withRepeat, withSequence, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

type Line = { x: number; y: number; width: number; height: number };
type Speck = { x: number; y: number; r: number; ph: number; sp: number; ax: number; ay: number };
type Touch = { x: number; y: number; on: number };

const RUB_TO_OPEN = 140; // points of finger travel that fully reveal the text
const STAYS_OPEN_MS = 8000;

/**
 * Invisible ink (like iMessage): the text keeps its exact layout, but while `hidden` it's swapped for
 * drifting, twinkling specks laid over each line of type. Rubbing across it scatters the specks away
 * from your finger and brings the text through; it stays readable for a few seconds, then re-inks.
 * Used for private bets.
 */
export function InvisibleInk({ text, style, color, hidden, lines: maxLines, onRub }: {
  text: string; style?: StyleProp<TextStyle>; color: string; hidden: boolean; lines?: number;
  /** Called when a rub starts, so a tappable parent can ignore the tap that ends it. */
  onRub?: () => void;
}) {
  const [lines, setLines] = useState<Line[]>([]);
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const still = useReducedMotion();
  const clock = useSharedValue(0);
  const shown = useSharedValue(hidden ? 0 : 1); // controlled by `hidden` (e.g. tap to reveal)
  const peek = useSharedValue(0); // revealed by rubbing
  const travel = useSharedValue(0);
  const touch = useSharedValue<Touch>({ x: -1e4, y: -1e4, on: 0 });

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
  const reach = fontSize * 2.4; // how far from the finger specks get pushed

  const open = useDerivedValue(() => Math.max(shown.value, peek.value));
  const textStyle = useAnimatedStyle(() => ({ opacity: open.value }));
  const inkStyle = useAnimatedStyle(() => ({ opacity: 1 - open.value }));

  // Horizontal rubs reveal; vertical drags fall through to the scroll view.
  const rub = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .failOffsetY([-14, 14])
    .onBegin((e) => { touch.value = { x: e.x, y: e.y, on: 1 }; })
    .onStart(() => { if (onRub) scheduleOnRN(onRub); })
    .onUpdate((e) => {
      travel.value += Math.hypot(e.x - touch.value.x, e.y - touch.value.y);
      touch.value = { x: e.x, y: e.y, on: 1 };
      peek.value = Math.max(peek.value, Math.min(1, travel.value / RUB_TO_OPEN));
    })
    .onFinalize(() => {
      touch.value = { x: -1e4, y: -1e4, on: 0 };
      travel.value = 0;
      peek.value = peek.value > 0.35
        ? withSequence(withTiming(1, { duration: 180 }), withDelay(STAYS_OPEN_MS, withTiming(0, { duration: 700 })))
        : withTiming(0, { duration: 300 });
    });

  return (
    <GestureDetector gesture={rub}>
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
          {specks.map((s, i) => <Dot key={i} s={s} clock={clock} touch={touch} reach={reach} color={color} />)}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const Dot = memo(function Dot({ s, clock, touch, reach, color }: {
  s: Speck; clock: SharedValue<number>; touch: SharedValue<Touch>; reach: number; color: string;
}) {
  const a = useAnimatedStyle(() => {
    const p = (clock.value * s.sp + s.ph) * Math.PI * 2;
    let x = Math.sin(p) * s.ax, y = Math.cos(p) * s.ay, fade = 1;
    // Near the finger, specks scatter outward and fade.
    const dx = s.x - touch.value.x, dy = s.y - touch.value.y, d = Math.hypot(dx, dy);
    if (touch.value.on && d < reach) {
      const k = 1 - d / reach, n = d || 1;
      x += (dx / n) * k * reach * 0.8;
      y += (dy / n) * k * reach * 0.8;
      fade = 1 - k;
    }
    return {
      opacity: (0.2 + 0.8 * Math.abs(Math.sin(p * 2))) * fade,
      transform: [{ translateX: x }, { translateY: y }],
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
