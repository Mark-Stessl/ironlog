import { useWindowDimensions } from 'react-native';

// Colors: iOS-style dark (black page, grouped grey surfaces) with an ice cyan accent.
export const C = {
  bg: '#000000',
  card: '#1C1C1E',
  cardHi: '#2C2C2E',
  border: '#2C2C2E',
  borderHi: '#3A3A3C',
  /** Hairline between the rows of a list. */
  sep: '#38383A',
  text: '#F5F5F7',
  textDim: '#AEAEB2',
  textFaint: '#8E8E93',
  accent: '#5CD6EE',
  accentDim: 'rgba(92, 214, 238, 0.14)',
  accentLine: 'rgba(92, 214, 238, 0.45)',
  onAccent: '#032A33',
  good: '#30D158',
  goodDim: 'rgba(48, 209, 88, 0.14)',
  danger: '#FF453A',
  gold: '#E9BE58',
  water: '#64B5FF',
  backdrop: '#000000',
} as const;

// Fonts: Inter, the closest to the iPhone's own San Francisco.
// Each weight is its own font family so it renders the same on Android, iOS and web.
export const F = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semi: 'Inter_600SemiBold',
  display: 'Inter_700Bold',
  displaySemi: 'Inter_600SemiBold',
} as const;

export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const R = { sm: 10, md: 12, lg: 16 } as const;

/** Width from which the app switches to the desktop layout (sidebar, side panels). */
export const DESKTOP_MIN_WIDTH = 900;

export function useIsDesktop(): boolean {
  return useWindowDimensions().width >= DESKTOP_MIN_WIDTH;
}
