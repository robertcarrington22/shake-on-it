import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Accelerometer } from 'expo-sensors';
import { font, radius } from '@/lib/theme';
import { PhoneShake } from './icons';

const SHAKES = 3;
const SPIKE_G = 1.9; // magnitude in g; resting is ~1
const GAP_MS = 180; // ignore the rebound of the same shake
const WINDOW_MS = 1400; // shakes must come close together
const HOLD_MS = 1100;

/**
 * The accept gesture, drawn straight onto the bet's color field. On a phone: shake it three times.
 * Anywhere: press and hold until the bar fills. Both end in onAccept().
 */
export function ShakeToAccept({ theirName, onAccept, disabled, field }: { theirName: string; onAccept: () => void; disabled?: boolean; field: string }) {
  const [count, setCount] = useState(0);
  const [canShake, setCanShake] = useState(false);
  const [w, setW] = useState(0);
  const done = useRef(false);
  const last = useRef(0);
  const [wiggle] = useState(() => new Animated.Value(0));
  const [hold] = useState(() => new Animated.Value(0));
  const holdAnim = useRef<Animated.CompositeAnimation | null>(null);
  const ticks = useRef<ReturnType<typeof setInterval> | null>(null);

  const finish = () => {
    if (done.current || disabled) return;
    done.current = true;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    onAccept();
  };

  useEffect(() => {
    if (!canShake) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(wiggle, { toValue: 1, duration: 90, useNativeDriver: true, easing: Easing.linear }),
        Animated.timing(wiggle, { toValue: -1, duration: 180, useNativeDriver: true, easing: Easing.linear }),
        Animated.timing(wiggle, { toValue: 1, duration: 180, useNativeDriver: true, easing: Easing.linear }),
        Animated.timing(wiggle, { toValue: 0, duration: 90, useNativeDriver: true, easing: Easing.linear }),
        Animated.delay(1300),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [wiggle, canShake]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let sub: { remove: () => void } | null = null;
    let alive = true;
    Accelerometer.isAvailableAsync().then((ok) => {
      if (!ok || !alive) return;
      setCanShake(true);
      Accelerometer.setUpdateInterval(50);
      sub = Accelerometer.addListener(({ x, y, z }) => {
        if (done.current) return;
        const g = Math.sqrt(x * x + y * y + z * z);
        const now = Date.now();
        if (g < SPIKE_G || now - last.current < GAP_MS) return;
        const fresh = now - last.current > WINDOW_MS;
        last.current = now;
        setCount((c) => {
          const n = fresh ? 1 : c + 1;
          Haptics.impactAsync(n >= SHAKES ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
          if (n >= SHAKES) setTimeout(finish, 120);
          return Math.min(n, SHAKES);
        });
      });
    });
    return () => {
      alive = false;
      sub?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (count === 0 || count >= SHAKES) return;
    const id = setTimeout(() => setCount(0), WINDOW_MS + 200);
    return () => clearTimeout(id);
  }, [count]);

  const startHold = () => {
    if (disabled || done.current) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    ticks.current = setInterval(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}), 220);
    holdAnim.current = Animated.timing(hold, { toValue: 1, duration: HOLD_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: false });
    holdAnim.current.start(({ finished }) => {
      if (ticks.current) clearInterval(ticks.current);
      if (finished) finish();
    });
  };
  const endHold = () => {
    if (ticks.current) clearInterval(ticks.current);
    if (done.current) return;
    holdAnim.current?.stop();
    Animated.timing(hold, { toValue: 0, duration: 220, useNativeDriver: false }).start();
  };

  const rotate = wiggle.interpolate({ inputRange: [-1, 1], outputRange: ['-14deg', '14deg'] });
  const fillW = hold.interpolate({ inputRange: [0, 1], outputRange: [0, w || 1] });
  const them = theirName.split(' ')[0];

  return (
    <View style={{ gap: 18 }}>
      {canShake ? (
        <View style={st.top}>
          <Animated.View style={{ transform: [{ rotate }] }}>
            <PhoneShake color="#FFFFFF" size={54} />
          </Animated.View>
          <View style={{ flex: 1, gap: 8 }}>
            <Text style={st.title}>Shake to accept</Text>
            <View style={st.meter}>
              {Array.from({ length: SHAKES }).map((_, i) => (
                <View key={i} style={[st.seg, { backgroundColor: i < count ? '#FFFFFF' : 'rgba(255,255,255,0.25)' }]} />
              ))}
            </View>
          </View>
        </View>
      ) : null}

      <Pressable
        onPressIn={startHold}
        onPressOut={endHold}
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`Hold to shake on it with ${them}`}
        style={st.hold}
      >
        <Text style={[st.label, { color: '#FFFFFF' }]}>{canShake ? 'or hold to shake' : `Hold to shake on it`}</Text>
        {/* The filled part shows the same label in the field color, so the text flips as the fill passes under it. */}
        <Animated.View style={[st.fill, { width: fillW }]}>
          <View style={[st.fillInner, { width: w }]}>
            <Text style={[st.label, { color: field }]}>{canShake ? 'or hold to shake' : `Hold to shake on it`}</Text>
          </View>
        </Animated.View>
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  title: { fontFamily: font.black, fontSize: 28, letterSpacing: -0.42, color: '#FFFFFF' },
  meter: { flexDirection: 'row', gap: 6 },
  seg: { flex: 1, height: 6, borderRadius: 3 },
  hold: { height: 62, borderRadius: radius.lg, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.18)' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  fillInner: { height: '100%', alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: font.heavy, fontSize: 18, letterSpacing: -0.14 },
});
