import 'expo-sqlite/localStorage/install';
import { useMemo, useState, type ReactNode } from 'react';
import { ThemeMode, type Mode } from '@/lib/theme';

const KEY = 'shakeonit.theme';

function saved(): Mode {
  try {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/** Light by default; remembers if you switched to Dark. */
export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<Mode>(saved);
  const value = useMemo(
    () => ({
      mode,
      setMode: (m: Mode) => {
        setModeState(m);
        try {
          localStorage.setItem(KEY, m);
        } catch {
          /* not persisted; still applies for this session */
        }
      },
    }),
    [mode],
  );
  return <ThemeMode.Provider value={value}>{children}</ThemeMode.Provider>;
}
