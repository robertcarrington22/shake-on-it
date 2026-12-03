import { createContext, useContext } from 'react';
import type { View as BetView } from './bets';

// Shake On It: a bet is a sentence two people sign.
// One hard-edged grotesque (Archivo) does all the talking, with tabular figures for the ledger columns.
// (dates, amounts, history). Screens are color fields, not stacks of cards: the color IS the state.
// Black is the brand and always means "the ball's in your court"; charcoal means live. No orange (Nov 12, 2026).

const light = {
  bg: '#F3F2EF',
  surface: '#FFFFFF',
  sunk: '#E6E4DF',
  ink: '#0E0D0B',
  ink2: '#5F5C55',
  ink3: '#9E9A91',
  line: '#DAD7D0',
  brand: '#0E0D0B',
  onBrand: '#FFFFFF',
  live: '#3D3B36',
  good: '#0A9A5C',
  bad: '#E5352B',
  wait: '#FFB300',
  statusBar: 'dark' as 'dark' | 'light',
};

const dark: typeof light = {
  bg: '#0E0D0B',
  surface: '#1A1916',
  sunk: '#24231F',
  ink: '#F4F2EE',
  ink2: '#A8A397',
  ink3: '#6E6A61',
  line: '#2C2A26',
  brand: '#2C2A26',
  onBrand: '#FFFFFF',
  live: '#3D3B36',
  good: '#14B06C',
  bad: '#F2463C',
  wait: '#FFC233',
  statusBar: 'light',
};

export type Palette = typeof light;

// Light is the base look on every phone; Dark is an opt-in from Settings (it doesn't follow the system).
export type Mode = 'light' | 'dark';
export const ThemeMode = createContext<{ mode: Mode; setMode: (m: Mode) => void }>({ mode: 'light', setMode: () => {} });

export function useTheme(): Palette {
  return useContext(ThemeMode).mode === 'dark' ? dark : light;
}
export function useThemeMode() {
  return useContext(ThemeMode);
}

export const font = {
  // Archivo (Dec 3, 2026): one hard-edged grotesque for everything; no mono face, no template pairing.
  // Figures and dates use its tabular digits, so ledger columns line up without a typewriter font.
  black: 'Archivo_700Bold',
  heavy: 'Archivo_600SemiBold',
  bold: 'Archivo_600SemiBold',
  semi: 'Archivo_600SemiBold',
  med: 'Archivo_500Medium',
  reg: 'Archivo_400Regular',
  mono: 'Archivo_400Regular',
  monoBold: 'Archivo_500Medium',
  ledger: 'Archivo_500Medium',
  ledgerBold: 'Archivo_600SemiBold',
};

// Sharper (Dec 3, 2026): tight corners everywhere; only avatars stay round.
export const radius = { sm: 3, md: 5, lg: 7, xl: 9, pill: 7 };

/** The color field a bet lives in, from my side of it. */
export function field(t: Palette, v: BetView): { bg: string; fg: string; sub: string; light: boolean } {
  const W = { fg: '#FFFFFF', sub: 'rgba(255,255,255,0.72)', light: true };
  if (v.needsMe && !(v.bet.status === 'owed' && v.iWon === false)) return { bg: t.brand, ...W };
  switch (v.bet.status) {
    case 'live':
      return { bg: t.live, ...W };
    case 'owed':
    case 'paying':
      return { bg: v.iWon ? t.good : t.bad, ...W };
    case 'offered':
    case 'called':
      // Waiting on them: a quiet light field, not a dark one.
      return { bg: t.sunk, fg: t.ink, sub: t.ink2, light: false };
    case 'disputed':
      return { bg: t.bad, ...W };
    default:
      return { bg: t.sunk, fg: t.ink, sub: t.ink2, light: false };
  }
}

// Monograms: tinted ground, colored letter. Calmer than a wall of saturated circles.
// Simple palette (Nov 12, 2026): black and white; green/red only for money.
const HUES = ['#0E0D0B'];
export function hue(seed: string): string {
  // FNV-1a with a final mix, so numbers that differ by a digit still land on different colors.
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 0x01000193);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return HUES[(h >>> 0) % HUES.length];
}
