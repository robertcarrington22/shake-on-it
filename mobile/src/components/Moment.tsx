import { useEffect, useState } from 'react';
import { Animated, Easing, Modal, StyleSheet, Text } from 'react-native';
import { font } from '@/lib/theme';

/**
 * Full-screen punctuation for the moments that matter: shaking on a bet, winning, getting paid.
 * Slams in, holds, gets out of the way.
 */
export function Moment({ visible, color, title, sub, onDone }: { visible: boolean; color: string; title: string; sub: string; onDone: () => void }) {
  const [scale] = useState(() => new Animated.Value(1.5));
  const [fade] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!visible) return;
    scale.setValue(1.5);
    fade.setValue(0);
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 110, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 8 }),
    ]).start();
    const id = setTimeout(() => {
      Animated.timing(fade, { toValue: 0, duration: 240, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => onDone());
    }, 1500);
    return () => clearTimeout(id);
  }, [visible, fade, scale, onDone]);

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, st.wrap, { backgroundColor: color, opacity: fade }]}>
        <Animated.Text style={[st.title, { transform: [{ scale }] }]}>{title}</Animated.Text>
        <Text style={st.sub}>{sub}</Text>
      </Animated.View>
    </Modal>
  );
}

const st = StyleSheet.create({
  wrap: { justifyContent: 'flex-end', padding: 28, paddingBottom: 90, gap: 14 },
  title: { fontFamily: font.black, fontSize: 92, lineHeight: 84, letterSpacing: -1.75, color: '#FFFFFF', transformOrigin: 'left bottom' },
  sub: { fontFamily: font.heavy, fontSize: 22, lineHeight: 26, letterSpacing: -0.21, color: '#FFFFFF' },
});
