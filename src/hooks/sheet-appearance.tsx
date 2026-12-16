import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { ScopedVariables, Uniwind } from 'uniwind';

import { createHeroThemeVariables } from '../constants/hero-theme';

const SHEET_APPEARANCE_KEY = 'thermal.browser.sheet-appearance.v1';
const THEME_MODE_KEY = 'thermal.browser.theme-mode.v1';
const STATUS_BAR_VISIBLE_KEY = 'thermal.browser.status-bar-visible.v1';
const APP_THEME_KEY = 'thermal.browser.app-theme.v1';

export type SheetAppearance = 'normal' | 'blur';
export type ThemeMode = 'system' | 'light' | 'dark';

const SheetAppearanceContext = createContext<{
  appearance: SheetAppearance;
  setAppearance: (appearance: SheetAppearance) => void;
  themeMode: ThemeMode;
  colorScheme: 'light' | 'dark';
  setThemeMode: (themeMode: ThemeMode) => void;
  statusBarVisible: boolean;
  setStatusBarVisible: (visible: boolean) => void;
  appThemeColor: string | null;
  appGrainAmount: number;
  applyAppTheme: (color: string, grainAmount: number) => void;
  clearAppTheme: () => void;
}>({ appearance: 'normal', setAppearance: () => undefined, themeMode: 'system', colorScheme: 'light', setThemeMode: () => undefined, statusBarVisible: true, setStatusBarVisible: () => undefined, appThemeColor: null, appGrainAmount: 0, applyAppTheme: () => undefined, clearAppTheme: () => undefined });

export function SheetAppearanceProvider({ children }: { children: ReactNode }) {
  const [appearance, setAppearanceState] = useState<SheetAppearance>('normal');
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');
  const [statusBarVisible, setStatusBarVisibleState] = useState(true);
  const [appThemeColor, setAppThemeColor] = useState<string | null>(null);
  const [appGrainAmount, setAppGrainAmount] = useState(0);
  const systemColorScheme = useColorScheme();
  const colorScheme = themeMode === 'system' ? systemColorScheme ?? 'light' : themeMode;
  const heroThemeVariables = useMemo(
    () => createHeroThemeVariables(appThemeColor, themeMode, systemColorScheme),
    [appThemeColor, systemColorScheme, themeMode],
  );

  useEffect(() => {
    AsyncStorage.getItem(SHEET_APPEARANCE_KEY).then((saved) => {
      if (saved === 'normal' || saved === 'blur') setAppearanceState(saved);
    }).catch(() => undefined);
    AsyncStorage.getItem(THEME_MODE_KEY).then((saved) => {
      if (saved === 'system' || saved === 'light' || saved === 'dark') {
        setThemeModeState(saved);
        Uniwind.setTheme(saved);
      }
    }).catch(() => undefined);
    AsyncStorage.getItem(STATUS_BAR_VISIBLE_KEY).then((saved) => {
      if (saved === 'true' || saved === 'false') setStatusBarVisibleState(saved === 'true');
    }).catch(() => undefined);
    AsyncStorage.getItem(APP_THEME_KEY).then((saved) => {
      if (!saved) return;
      const value = JSON.parse(saved) as { color?: string; grainAmount?: number };
      if (typeof value.color === 'string' && /^#[\da-f]{6}$/i.test(value.color)) setAppThemeColor(value.color);
      if (typeof value.grainAmount === 'number' && Number.isFinite(value.grainAmount)) setAppGrainAmount(Math.max(0, Math.min(1, value.grainAmount)));
    }).catch(() => undefined);
  }, []);

  function setAppearance(nextAppearance: SheetAppearance) {
    setAppearanceState(nextAppearance);
    AsyncStorage.setItem(SHEET_APPEARANCE_KEY, nextAppearance).catch(() => undefined);
  }

  function setThemeMode(nextThemeMode: ThemeMode) {
    setThemeModeState(nextThemeMode);
    Uniwind.setTheme(nextThemeMode);
    AsyncStorage.setItem(THEME_MODE_KEY, nextThemeMode).catch(() => undefined);
  }

  function setStatusBarVisible(visible: boolean) {
    setStatusBarVisibleState(visible);
    AsyncStorage.setItem(STATUS_BAR_VISIBLE_KEY, String(visible)).catch(() => undefined);
  }

  function applyAppTheme(color: string, grainAmount: number) {
    if (!/^#[\da-f]{6}$/i.test(color)) return;
    const nextGrainAmount = Math.max(0, Math.min(1, grainAmount));
    setAppThemeColor(color);
    setAppGrainAmount(nextGrainAmount);
    AsyncStorage.setItem(APP_THEME_KEY, JSON.stringify({ color, grainAmount: nextGrainAmount })).catch(() => undefined);
  }

  function clearAppTheme() {
    setAppThemeColor(null);
    setAppGrainAmount(0);
    AsyncStorage.removeItem(APP_THEME_KEY).catch(() => undefined);
  }

  return (
    <SheetAppearanceContext.Provider value={{ appearance, setAppearance, themeMode, colorScheme, setThemeMode, statusBarVisible, setStatusBarVisible, appThemeColor, appGrainAmount, applyAppTheme, clearAppTheme }}>
      <ScopedVariables variables={heroThemeVariables}>{children}</ScopedVariables>
    </SheetAppearanceContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSheetAppearance() {
  return useContext(SheetAppearanceContext);
}