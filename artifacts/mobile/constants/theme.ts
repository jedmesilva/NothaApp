/**
 * notha design tokens (v2.1) — single source of truth for all styling.
 */

// ---------------------------------------------------------------------------
// Colors
// ---------------------------------------------------------------------------
export const palette = {
  // Backgrounds & surfaces
  bg: '#FFFFFF',
  card: '#FFFFFF',
  // Brand / ink
  dark: '#15301f',
  darkSoft: '#244732',
  black: '#000000',
  ink: '#15301f',
  inkSoft: '#526a5e',
  inkFaint: '#6d8177',
  line: '#d3d6d5',
  focus: '#3d7a57',
  // Pastel accents (v2.1)
  blue: '#D6EEF9',
  yellow: '#FAEBB0',
  // Neutral surface chips / pills
  chipUrgent: '#EEF0EF',
  chipMuted: '#EEF0EF',
  // Semantic alerts (v2.1)
  red: '#B23B2E',
  redBg: '#FBE9E7',
  redLight: '#F5968A',
  green: '#2F6B48',
  greenBg: '#E3F4EA',
  amber: '#805A00',
  amberBg: '#FDF3D0',
  amberLight: '#F5C451',
  // Badges / selos
  gold: '#E9B949',
  goldInk: '#5C4308',
  // On-dark overlays (content inside #15301f hero cards)
  onDarkSoft: 'rgba(255,255,255,0.72)' as const,
  onDarkMid: '#b5c4bb',
  onDarkFaint: '#b5c4bb',
  onDarkMuted: '#b5c4bb',
  onDarkSubtle: 'rgba(255,255,255,0.12)' as const,
  onDarkTrack: 'rgba(255,255,255,0.15)' as const,
  onDarkBorder: 'rgba(255,255,255,0.18)' as const,
  // Dashed empty badge outline
  dashedMuted: '#b5c4bb',
  // Modal scrims
  scrim: 'rgba(0,0,0,0.47)' as const,
  scrimHeavy: 'rgba(0,0,0,0.52)' as const,
};

// ---------------------------------------------------------------------------
// Spacing scale (4-point grid)
// ---------------------------------------------------------------------------
export const spacing = {
  1: 4,
  2: 8,
  2.5: 10,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
} as const;

// ---------------------------------------------------------------------------
// Border-radius scale (v2.1: card=24, destaque=32, pill=999)
// ---------------------------------------------------------------------------
export const radii = {
  sm: 12,
  md: 14,
  lg: 16,
  xl: 20,
  '2xl': 24,
  card: 24,
  cardLg: 24,
  hero: 32,
  full: 999,
} as const;

// ---------------------------------------------------------------------------
// Font size scale
// ---------------------------------------------------------------------------
export const fontSize = {
  '2xs': 11,
  xs: 12,
  sm: 12.5,
  'sm+': 13.5,
  base: 14,
  'base+': 14.5,
  md: 15,
  'md+': 15.5,
  lg: 16,
  'lg+': 16.5,
  xl: 18,
  '2xl': 18,
  '3xl': 20,
  '4xl': 22,
  '5xl': 24,
  '6xl': 28,
  '7xl': 34,
  display: 40,
  hero: 44,
  mega: 48,
} as const;

// ---------------------------------------------------------------------------
// Font families (Plus Jakarta Sans)
// ---------------------------------------------------------------------------
export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  display: 'PlusJakartaSans_600SemiBold',
} as const;

// ---------------------------------------------------------------------------
// Shadow presets — flat design (no shadows/elevation)
// ---------------------------------------------------------------------------
export const shadows = {
  subtle: {},
  card: {},
  sheet: {},
} as const;

// ---------------------------------------------------------------------------
// Layout constants (v2.1: buttonHeight=54, minTouchTarget=44)
// ---------------------------------------------------------------------------
export const layout = {
  gutter: spacing[4],
  screenPadX: spacing[5],
  minTouchTarget: 44,
  buttonHeight: 54,
  bottomNavHeight: 64,
  bottomScrollPad: 112,
  headerButtonSize: 44,
  maxContentWidth: 640,
} as const;

// ---------------------------------------------------------------------------
// Touch feedback tokens (v2.4: scale=0.97, scaleSmall=0.9, duration=120ms)
// ---------------------------------------------------------------------------
export const touch = {
  scale: 0.97,
  scaleSmall: 0.9,
  duration: 120,
} as const;

const theme = { palette, spacing, radii, fontSize, fonts, shadows, layout, touch };
export default theme;
