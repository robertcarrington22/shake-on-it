import Svg, { G, Rect } from 'react-native-svg';

/**
 * The handshake mark (same geometry as assets/brand/make-icons.js).
 * `gap` must be the color behind the mark: it draws the thin separations between overlapping shapes.
 */
export function Logo({ size = 96, gap = '#FF4F17', cuff = '#0E0D0B', hand = '#FFFFFF' }: { size?: number; gap?: string; cuff?: string; hand?: string }) {
  return (
    <Svg width={size} height={size * 0.42} viewBox="60 330 904 430" accessibilityLabel="Shake On It handshake logo">
      <G transform="rotate(-8 512 540)">
        <Rect x={80} y={470} width={150} height={200} rx={26} fill={cuff} />
        <Rect x={205} y={490} width={420} height={160} rx={80} fill={hand} />
        <Rect x={794} y={410} width={150} height={200} rx={26} fill={cuff} />
        <Rect x={400} y={430} width={420} height={160} rx={80} fill={hand} stroke={gap} strokeWidth={24} />
        <G fill={hand} stroke={gap} strokeWidth={22}>
          <Rect x={378} y={470} width={78} height={230} rx={39} transform="rotate(14 417 585)" />
          <Rect x={452} y={480} width={78} height={232} rx={39} transform="rotate(14 491 596)" />
          <Rect x={526} y={486} width={78} height={222} rx={39} transform="rotate(14 565 597)" />
          <Rect x={600} y={490} width={78} height={200} rx={39} transform="rotate(14 639 590)" />
        </G>
        <Rect x={470} y={372} width={240} height={88} rx={44} fill={hand} stroke={gap} strokeWidth={22} transform="rotate(-10 590 416)" />
      </G>
    </Svg>
  );
}
