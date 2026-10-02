import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, TextInput, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView } from 'react-native';

// iOS fires "will" events, so layout moves with the keyboard instead of after it.
const SHOW = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
const HIDE = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

/** True while the on-screen keyboard is up. */
export function useKeyboardShown(): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const a = Keyboard.addListener(SHOW, () => setShown(true));
    const b = Keyboard.addListener(HIDE, () => setShown(false));
    return () => { a.remove(); b.remove(); };
  }, []);
  return shown;
}

/** Fields call this on focus so a scrolling screen can bring them above the keyboard. */
export const RevealContext = createContext<() => void>(() => {});
export const useReveal = () => useContext(RevealContext);

/**
 * Keeps the focused field visible above the keyboard and whatever is pinned under the scroll view
 * (a Next button, say). Spread `scrollProps` on the ScrollView and `footerProps` on the pinned footer,
 * and wrap the screen in <RevealContext.Provider value={reveal}>.
 */
export function useKeyboardScroll() {
  const ref = useRef<ScrollView>(null);
  const y = useRef(0);
  const viewH = useRef(0);
  const contentH = useRef(0);
  const footerH = useRef(0);
  const kbTop = useRef<number | null>(null);
  const shown = useKeyboardShown();

  const reveal = useCallback(() => {
    if (typeof TextInput.State?.currentlyFocusedInput !== 'function') return; // web has no on-screen keyboard to dodge
    const input = TextInput.State.currentlyFocusedInput() as unknown as {
      measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void;
    } | null;
    const top = kbTop.current;
    if (!input?.measureInWindow || top == null || !ref.current) return;
    input.measureInWindow((_x, iy, _w, ih) => {
      const over = iy + ih - (top - footerH.current - 20);
      if (over <= 0) return;
      const max = Math.max(0, contentH.current - viewH.current);
      ref.current?.scrollTo({ y: Math.min(max, y.current + over), animated: true });
    });
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    // "Did" here: by then the screen has finished shrinking, so the measurements are final.
    const a = Keyboard.addListener('keyboardDidShow', (e) => { kbTop.current = e.endCoordinates.screenY; reveal(); });
    const b = Keyboard.addListener('keyboardDidHide', () => { kbTop.current = null; });
    return () => { a.remove(); b.remove(); };
  }, [reveal]);

  return {
    shown,
    reveal,
    scrollProps: {
      ref,
      onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => { y.current = e.nativeEvent.contentOffset.y; },
      onLayout: (e: LayoutChangeEvent) => { viewH.current = e.nativeEvent.layout.height; },
      onContentSizeChange: (_w: number, h: number) => { contentH.current = h; },
      scrollEventThrottle: 16,
      keyboardShouldPersistTaps: 'handled' as const,
      keyboardDismissMode: (Platform.OS === 'ios' ? 'interactive' : 'on-drag') as 'interactive' | 'on-drag',
    },
    /** Pass the footer's layout so reveal() leaves room for it; call with 0 when the footer is hidden. */
    setFooterHeight: (h: number) => { footerH.current = h; },
  };
}
