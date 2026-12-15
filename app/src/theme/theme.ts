// Design system theme
// theme.ts — generated from QuickDrop tokens.json. Units are points (dp on Android).
import { Platform, useColorScheme, TextStyle } from 'react-native';

const light = {
  bg: '#f5f6f8',
  surface: '#ffffff',
  surfaceSunken: '#eceff3',
  line: '#e2e6ec',
  lineStrong: '#868fa0',
  ink: '#111827',
  inkMuted: '#4b5563',
  inkSubtle: '#5f6878',
  primary: '#1d4ed8',
  primaryPressed: '#1e40af',
  onPrimary: '#ffffff',
  primarySoft: '#e7eefe',
  primaryInk: '#1e40af',
  focusRing: '#3b6cf0',
  accent: '#ffc53d',
  onAccent: '#1c1400',
  success: '#15803d',
  successSoft: '#dcfce7',
  successInk: '#166534',
  warning: '#d97706',
  warningSoft: '#fef3c7',
  warningInk: '#92400e',
  danger: '#dc2626',
  dangerSoft: '#fef2f2',
  dangerInk: '#b91c1c',
  neutralSoft: '#eceff3',
  neutralInk: '#374151',
  mapLand: '#eef0ea',
  mapRoad: '#ffffff',
  mapWater: '#cfe1f3',
  mapPark: '#d8ead3',
  scrim: 'rgba(17, 24, 39, 0.48)',
};
const dark: typeof light = {
  bg: '#0b0f17',
  surface: '#151b26',
  surfaceSunken: '#0f141d',
  line: '#252e3c',
  lineStrong: '#6b7587',
  ink: '#f3f4f6',
  inkMuted: '#cbd2dc',
  inkSubtle: '#9aa3b2',
  primary: '#7ea2ff',
  primaryPressed: '#a3bdff',
  onPrimary: '#0b0f17',
  primarySoft: '#1c2747',
  primaryInk: '#c9d7ff',
  focusRing: '#a3bdff',
  accent: '#ffc53d',
  onAccent: '#1c1400',
  success: '#4ade80',
  successSoft: '#11301d',
  successInk: '#bbf7d0',
  warning: '#fbbf24',
  warningSoft: '#3a2a0b',
  warningInk: '#fde68a',
  danger: '#f87171',
  dangerSoft: '#3a1720',
  dangerInk: '#fecaca',
  neutralSoft: '#252e3c',
  neutralInk: '#d6dbe3',
  mapLand: '#18202b',
  mapRoad: '#2a3444',
  mapWater: '#122236',
  mapPark: '#16291e',
  scrim: 'rgba(0, 0, 0, 0.6)',
};

export const spacing = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
} as const;
export const radius = { sm: 6, md: 10, lg: 14, xl: 22, full: 999 } as const;
export const size = {
  hit: 44,
  input: 50,
  navbar: 44,
  tabbar: 49,
  otp: 52,
  thumb: 52,
  pin: 36,
  avatar: 40,
} as const;

// iOS Dynamic Type (Large). fontFamily is left unset: SF Pro on iOS, Roboto on Android.
export const type = {
  largeTitle: {
    fontSize: 34,
    lineHeight: 41,
    fontWeight: '700',
    letterSpacing: 0.34,
  },
  title1: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  title3: { fontSize: 20, lineHeight: 25, fontWeight: '600' },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 17, lineHeight: 22, fontWeight: '400' },
  callout: { fontSize: 16, lineHeight: 21, fontWeight: '400' },
  subheadline: { fontSize: 15, lineHeight: 20, fontWeight: '400' },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  caption1: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  caption2: {
    fontSize: 11,
    lineHeight: 13,
    fontWeight: '600',
    letterSpacing: 0.66,
  },
  price: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
} satisfies Record<string, TextStyle>;

export const shadow = {
  card: Platform.select({
    ios: {
      shadowColor: '#111827',
      shadowOpacity: 0.08,
      shadowRadius: 3,
      shadowOffset: { width: 0, height: 1 },
    },
    default: { elevation: 1 },
  }),
  bar: Platform.select({
    ios: {
      shadowColor: '#111827',
      shadowOpacity: 0.1,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: -6 },
    },
    default: { elevation: 8 },
  }),
  pin: Platform.select({
    ios: {
      shadowColor: '#1d4ed8',
      shadowOpacity: 0.35,
      shadowRadius: 5,
      shadowOffset: { width: 0, height: 4 },
    },
    default: { elevation: 4 },
  }),
  // Track Order bottom sheet (tokens.json: shadow-sheet).
  sheet: Platform.select({
    ios: {
      shadowColor: '#111827',
      shadowOpacity: 0.14,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: -8 },
    },
    default: { elevation: 12 },
  }),
};

export const themes = { light, dark };
export type Colors = typeof light;

export function useTheme() {
  const scheme = useColorScheme();
  const colors = scheme === 'dark' ? dark : light;
  return {
    colors,
    spacing,
    radius,
    size,
    type,
    shadow,
    isDark: scheme === 'dark',
  };
}
