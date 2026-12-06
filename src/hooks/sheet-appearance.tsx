import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { Uniwind } from 'uniwind';

const SHEET_APPEARANCE_KEY = 'thermal.browser.sheet-appearance.v1';
const THEME_MODE_KEY = 'thermal.browser.theme-mode.v1';

export type SheetAppearance = 'normal' | 'blur';
export type ThemeMode = 'system' | 'light' | 'dark';

const SheetAppearanceContext = createContext<{
  appearance: SheetAppearance;
  setAppearance: (appearance: SheetAppearance) => void;
  themeMode: ThemeMode;
  colorScheme: 'light' | 'dark';
  setThemeMode: (themeMode: ThemeMode) => void;
}>({ appearance: 'normal', setAppearance: () => undefined, themeMode: 'system', colorScheme: 'light', setThemeMode: () => undefined });

export function SheetAppearanceProvider({ children }: { children: ReactNode }) {
  const [appearance, setAppearanceState] = useState<SheetAppearance>('normal');
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');
  const systemColorScheme = useColorScheme();
  const colorScheme = themeMode === 'system' ? systemColorScheme ?? 'light' : themeMode;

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

  return (
    <SheetAppearanceContext.Provider value={{ appearance, setAppearance, themeMode, colorScheme, setThemeMode }}>
      {children}
    </SheetAppearanceContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSheetAppearance() {
  return useContext(SheetAppearanceContext);
}