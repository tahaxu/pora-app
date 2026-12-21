import { Platform } from 'react-native';

export const COLORS = {
  // Dark forest green surfaces (Home / Hero Score Card / Modals)
  forestBg: '#0D2B20',
  forestCard: '#0F3326',
  forestViewfinder: '#0A241B',
  forestSurface: '#163F30',
  forestBorder: '#235340',
  forestTrack: '#224A3B',

  // Brand emerald accents
  emerald: '#2D8C6A',
  emeraldDark: '#237255',
  emeraldSoft: '#E8F5EE',
  emeraldText: '#1E6B4F',
  emeraldGlow: '#43BA8D',

  // Warm cream light surfaces (Result / Label / Modals)
  creamBg: '#F8F7F2',
  labelBg: '#FAF9F5',
  cardWhite: '#FFFFFF',
  cardTint: '#FBFBF8',
  borderLight: '#E6E4DC',
  borderSubtle: '#EEECE5',

  // Clinical risk accents
  coral: '#E45E3E',
  coralSoft: '#FCEBE6',
  coralBorder: '#F4C8BC',
  coralText: '#B83B1E',

  amber: '#D98A2B',
  amberSoft: '#FDF3E3',
  amberBorder: '#F2D5A7',
  amberText: '#9E5E12',

  safeGreen: '#26805E',
  safeSoft: '#E8F6EF',
  safeBorder: '#CBEAD9',

  neutralDot: '#94A19B',
  neutralSoft: '#F1F2EE',
  neutralBorder: '#DFE2DC',
  neutralText: '#5A6962',

  // Typography
  textPrimary: '#13261E',
  textSecondary: '#52645C',
  textMuted: '#7D8C85',
  textOnDark: '#F7FBF8',
  textOnDarkMuted: '#9FC2B3',

  // Overlay
  backdrop: 'rgba(6, 20, 14, 0.56)',
} as const;

export const SERIF_FONT = Platform.select({
  ios: 'Georgia',
  android: 'serif',
  default: 'Georgia',
});

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  pill: 999,
} as const;

export const SHADOW = Platform.select({
  ios: {
    shadowColor: '#0A241B',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
  },
  android: {
    elevation: 3,
  },
  default: {},
});
