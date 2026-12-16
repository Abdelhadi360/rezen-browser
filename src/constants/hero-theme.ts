import type { ThemeMode } from '../hooks/sheet-appearance';

type HslColor = { hue: number; saturation: number; lightness: number };

function parseHexColor(color: string): HslColor | null {
  if (!/^#[\da-f]{6}$/i.test(color)) return null;
  const value = Number.parseInt(color.slice(1), 16);
  const red = ((value >> 16) & 255) / 255;
  const green = ((value >> 8) & 255) / 255;
  const blue = (value & 255) / 255;
  const maximum = Math.max(red, green, blue);
  const minimum = Math.min(red, green, blue);
  const difference = maximum - minimum;
  const lightness = (maximum + minimum) / 2;
  let hue = 0;
  let saturation = 0;

  if (difference > 0) {
    saturation = difference / (1 - Math.abs(2 * lightness - 1));
    if (maximum === red) hue = ((green - blue) / difference) % 6;
    else if (maximum === green) hue = (blue - red) / difference + 2;
    else hue = (red - green) / difference + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }

  return { hue, saturation, lightness };
}

function hslToHex(hue: number, saturation: number, lightness: number) {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const section = hue / 60;
  const secondary = chroma * (1 - Math.abs((section % 2) - 1));
  const offset = lightness - chroma / 2;
  const channels = section < 1 ? [chroma, secondary, 0]
    : section < 2 ? [secondary, chroma, 0]
    : section < 3 ? [0, chroma, secondary]
    : section < 4 ? [0, secondary, chroma]
    : section < 5 ? [secondary, 0, chroma]
    : [chroma, 0, secondary];
  return `#${channels.map((channel) => Math.round((channel + offset) * 255).toString(16).padStart(2, '0')).join('')}`;
}

function rgba(color: string, alpha: number) {
  const value = Number.parseInt(color.slice(1), 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
}

export function createHeroThemeVariables(color: string | null, themeMode: ThemeMode, systemColorScheme: 'light' | 'dark' | null | undefined): Record<string, string> {
  if (!color) return {};
  const selected = parseHexColor(color);
  if (!selected) return {};

  const isDark = themeMode === 'dark' || (themeMode === 'system' && systemColorScheme === 'dark');
  const hue = selected.hue;
  const neutralSaturation = Math.max(0.035, Math.min(0.14, selected.saturation * 0.12));
  const neutral = (lightness: number) => hslToHex(hue, neutralSaturation, lightness);
  const foreground = neutral(isDark ? 0.96 : 0.16);
  const muted = neutral(isDark ? 0.68 : 0.48);
  const accentSaturation = Math.max(0.5, Math.min(0.86, selected.saturation));
  const accentLightness = isDark
    ? Math.max(0.58, Math.min(0.72, selected.lightness))
    : Math.max(0.34, Math.min(0.52, selected.lightness));
  const accent = hslToHex(hue, accentSaturation, accentLightness);
  const defaultHover = hslToHex(hue, Math.max(neutralSaturation, 0.12), isDark ? 0.18 : 0.86);
  const accentHover = hslToHex(hue, accentSaturation, Math.max(isDark ? 0.48 : 0.26, accentLightness - 0.08));
  const accentForeground = isDark ? neutral(0.12) : '#FFFFFF';
  const background = neutral(isDark ? 0.085 : 0.975);
  const surface = neutral(isDark ? 0.15 : 0.995);
  const surfaceSecondary = neutral(isDark ? 0.19 : 0.95);
  const surfaceTertiary = neutral(isDark ? 0.225 : 0.925);
  const defaultColor = neutral(isDark ? 0.24 : 0.92);
  const border = neutral(isDark ? 0.29 : 0.86);
  const separator = neutral(isDark ? 0.35 : 0.78);
  const fieldBackground = neutral(isDark ? 0.16 : 1);
  const segment = neutral(isDark ? 0.25 : 1);

  return {
    '--background': background,
    '--foreground': foreground,
    '--surface': surface,
    '--surface-foreground': foreground,
    '--surface-secondary': surfaceSecondary,
    '--surface-secondary-foreground': foreground,
    '--surface-tertiary': surfaceTertiary,
    '--surface-tertiary-foreground': foreground,
    '--overlay': surface,
    '--overlay-foreground': foreground,
    '--backdrop': isDark ? 'rgba(0, 0, 0, 0.42)' : 'rgba(12, 14, 18, 0.24)',
    '--muted': muted,
    '--default': defaultColor,
    '--default-foreground': foreground,
    '--fill': rgba(foreground, isDark ? 0.09 : 0.045),
    '--fill-hover': rgba(foreground, isDark ? 0.12 : 0.07),
    '--accent': accent,
    '--accent-foreground': accentForeground,
    '--color-default-hover': defaultHover,
    '--color-accent-hover': accentHover,
    '--color-field-hover': hslToHex(hue, Math.max(neutralSaturation, 0.1), isDark ? 0.12 : 0.9),
    '--color-surface-hover': hslToHex(hue, Math.max(neutralSaturation, 0.1), isDark ? 0.11 : 0.93),
    '--field-background': fieldBackground,
    '--field-foreground': foreground,
    '--field-placeholder': muted,
    '--field-border': 'transparent',
    '--segment': segment,
    '--segment-foreground': foreground,
    '--border': border,
    '--separator': separator,
    '--focus': accent,
    '--link': accent,
  } satisfies Record<`--${string}`, string>;
}