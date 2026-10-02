import Svg, { Circle, Path } from 'react-native-svg';

type P = { size?: number; color: string; stroke?: number };

export const Back = ({ size = 24, color, stroke = 2.4 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M15 5l-7 7 7 7" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);
export const Close = ({ size = 24, color, stroke = 2.4 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M6 6l12 12M18 6L6 18" stroke={color} strokeWidth={stroke} strokeLinecap="round" />
  </Svg>
);
/* Home tabs: bold rounded strokes like the rest; `on` fills the shape for the open tab. */
type TabIcon = { size?: number; color: string; on?: boolean };
export const HomeIcon = ({ size = 26, color, on }: TabIcon) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M3.5 10.5L12 3.5l8.5 7V20a.5.5 0 0 1-.5.5h-5v-6h-6v6H4a.5.5 0 0 1-.5-.5z" fill={on ? color : 'none'}
      stroke={color} strokeWidth={2.4} strokeLinejoin="round" />
  </Svg>
);
export const FriendsIcon = ({ size = 26, color, on }: TabIcon) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={9} cy={8} r={3.4} fill={on ? color : 'none'} stroke={color} strokeWidth={2.4} />
    <Path d="M2.5 20.5c0-3.6 2.9-6.3 6.5-6.3s6.5 2.7 6.5 6.3z" fill={on ? color : 'none'} stroke={color} strokeWidth={2.4} strokeLinejoin="round" />
    <Path d="M16 4.9a3.2 3.2 0 0 1 0 6.2M18 14.6c2.1.7 3.5 2.9 3.5 5.9" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
  </Svg>
);
/** Three heads in a ring: a group, not just two friends. */
export const GroupsIcon = ({ size = 26, color, on }: TabIcon) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={9.6} stroke={color} strokeWidth={2.2} />
    <Circle cx={12} cy={7.4} r={2.1} fill={on ? color : 'none'} stroke={color} strokeWidth={2} />
    <Circle cx={7.6} cy={14.4} r={2.1} fill={on ? color : 'none'} stroke={color} strokeWidth={2} />
    <Circle cx={16.4} cy={14.4} r={2.1} fill={on ? color : 'none'} stroke={color} strokeWidth={2} />
  </Svg>
);
export const BoardIcon = ({ size = 26, color, on }: TabIcon) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {/* A podium: winner in the middle. */}
    <Path d="M9.2 4.5h5.6v16H9.2zM3 11h6.2v9.5H3zM14.8 14h6.2v6.5h-6.2z" fill={on ? color : 'none'}
      stroke={color} strokeWidth={2.4} strokeLinejoin="round" />
  </Svg>
);

export const Lock =({ size = 14, color, stroke = 2.4 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);
export const Plus = ({ size = 22, color, stroke = 2.8 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M12 5v14M5 12h14" stroke={color} strokeWidth={stroke} strokeLinecap="round" />
  </Svg>
);
export const Search = ({ size = 20, color, stroke = 2.2 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={11} cy={11} r={6.5} stroke={color} strokeWidth={stroke} />
    <Path d="M16 16l4 4" stroke={color} strokeWidth={stroke} strokeLinecap="round" />
  </Svg>
);
export const Check = ({ size = 22, color, stroke = 2.8 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);
export const Bubble = ({ size = 20, color, stroke = 2.2 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M4 6.5A2.5 2.5 0 016.5 4h11A2.5 2.5 0 0120 6.5v8a2.5 2.5 0 01-2.5 2.5H10l-4.5 3.5V17h0A2.5 2.5 0 014 14.5z" stroke={color} strokeWidth={stroke} strokeLinejoin="round" />
  </Svg>
);
export const Chevron = ({ size = 18, color, stroke = 2.4 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M9 5l7 7-7 7" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);
/** A phone mid-shake: the device outline with motion marks either side. */
export const PhoneShake = ({ size = 56, color, stroke = 2.6 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 56 56" fill="none">
    <Path d="M20 8h16a3 3 0 013 3v34a3 3 0 01-3 3H20a3 3 0 01-3-3V11a3 3 0 013-3z" stroke={color} strokeWidth={stroke} />
    <Path d="M25 42h6" stroke={color} strokeWidth={stroke} strokeLinecap="round" />
    <Path d="M10 20c-2 2.5-2 13.5 0 16M5 16c-3.5 4-3.5 20 0 24M46 20c2 2.5 2 13.5 0 16M51 16c3.5 4 3.5 20 0 24" stroke={color} strokeWidth={stroke} strokeLinecap="round" />
  </Svg>
);
