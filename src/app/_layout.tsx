import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { addUserInteractionListener } from 'expo-widgets';
import { HeroUINativeProvider } from 'heroui-native';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import '../global.css';
import { SheetAppearanceProvider, useSheetAppearance } from '../hooks/sheet-appearance';

export default function RootLayout() {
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
  const { colorScheme } = useSheetAppearance();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }} />
    </ThemeProvider>
  );
}
