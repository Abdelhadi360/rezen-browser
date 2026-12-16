/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
    surface: '#FFFFFF',
    surfaceElevated: '#F8F8F6',
    border: '#E2E4E6',
    accent: '#343A40',
  },
  dark: {
    text: '#ffffff',
    background: '#111315',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
    surface: '#191B1E',
    surfaceElevated: '#24272B',
    border: '#3A3E43',
    accent: '#E4E7EA',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;
export type ThemeColors = { [Key in keyof typeof Colors.light]: string };

export const AppThemeTint = {
  canvas: 0.04,
  surface: 0.16,
  selected: 0.22,
  border: 0.14,
} as const;

export function resolveAppThemeTint(color: string | null, colorScheme: 'light' | 'dark') {
  if (!color) return null;
  if (colorScheme === 'light') return color;
  const value = Number.parseInt(color.slice(1), 16);
  const channel = (shift: number) => Math.round(((value >> shift) & 255) * 0.86).toString(16).padStart(2, '0');
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

export function tintThemeColor(baseColor: string, tintColor: string | null, amount = 0.1) {
  if (!tintColor) return baseColor;
  const base = Number.parseInt(baseColor.slice(1), 16);
  const tint = Number.parseInt(tintColor.slice(1), 16);
  const channel = (shift: number) => {
    const source = (base >> shift) & 255;
    const target = (tint >> shift) & 255;
    return Math.round(source + (target - source) * amount).toString(16).padStart(2, '0');
  };
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

export function appThemeDetailColor(baseColor: string, themeColor: string | null, colorScheme: 'light' | 'dark', amount = 0.42) {
  if (!themeColor) return baseColor;
  const contrastBase = colorScheme === 'dark' ? '#F4F6F8' : '#17191C';
  return tintThemeColor(contrastBase, themeColor, amount);
}

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
