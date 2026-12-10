import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAssets } from 'expo-asset';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { addUserInteractionListener } from 'expo-widgets';
import { HeroUINativeProvider } from 'heroui-native';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import rezenIcon from '../../assets/app-icons/rezen-default.png';
import rezenGrass from '../../assets/app-icons/rezen-grass.png';
import rezenGreen from '../../assets/app-icons/rezen-green.png';
import vollkornFont from '../../assets/fonts/Vollkorn-Regular.ttf';
import grassBackground from '../../assets/images/grass-background.png';
import rezenMask from '../../assets/images/rezen-no-bg.png';
import { ONBOARDING_COMPLETED_KEY } from '../constants/onboarding';
import '../global.css';
import { SheetAppearanceProvider, useSheetAppearance } from '../hooks/sheet-appearance';

if (Platform.OS !== 'web') void SplashScreen.preventAutoHideAsync();

const ONBOARDING_ASSETS = [rezenIcon, rezenGrass, rezenGreen, grassBackground, rezenMask] as unknown as number[];

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Vollkorn: vollkornFont });
  const [assets, assetError] = useAssets(ONBOARDING_ASSETS);
  const [startupStorageLoaded, setStartupStorageLoaded] = useState(false);
  const startupReady = (fontsLoaded || Boolean(fontError))
    && (assets !== undefined || Boolean(assetError))
    && startupStorageLoaded;

  useEffect(() => {
    AsyncStorage.multiGet([
      ONBOARDING_COMPLETED_KEY,
      'thermal.browser.sheet-appearance.v1',
      'thermal.browser.theme-mode.v1',
      'thermal.browser.status-bar-visible.v1',
      'thermal.browser.app-theme.v1',
      'thermal.browser.tabs.v1',
    ]).catch(() => undefined).finally(() => setStartupStorageLoaded(true));
  }, []);

  useEffect(() => {
    if (startupReady && Platform.OS !== 'web') void SplashScreen.hideAsync();
  }, [startupReady]);

  useEffect(() => {
    const subscription = addUserInteractionListener((event) => {
      if (
        (event.source === 'WhimsicalLogoWidget' || event.source === 'SearchBarWidget') &&
        event.target === 'search'
      ) {
        router.replace('/');
      }
    });
    return () => subscription.remove();
  }, []);

  if (!startupReady) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SheetAppearanceProvider>
        <HeroUINativeProvider>
          <ThemedNavigation />
        </HeroUINativeProvider>
      </SheetAppearanceProvider>
    </GestureHandlerRootView>
  );
}

function ThemedNavigation() {
  const { colorScheme, statusBarVisible } = useSheetAppearance();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <StatusBar hidden={!statusBarVisible} style={colorScheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }} />
    </ThemeProvider>
  );
}
