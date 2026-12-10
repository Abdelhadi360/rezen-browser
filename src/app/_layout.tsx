import { Canvas, Rect, Shader, Skia } from '@shopify/react-native-skia';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { addUserInteractionListener } from 'expo-widgets';
import { HeroUINativeProvider } from 'heroui-native';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { resolveAppThemeTint } from '../constants/theme';
import '../global.css';
import { SheetAppearanceProvider, useSheetAppearance } from '../hooks/sheet-appearance';

const APP_GRAIN_EFFECT = Skia.RuntimeEffect.Make(`
uniform float amount;
half4 main(float2 position) {
  float value = fract(sin(dot(floor(position), float2(12.9898, 78.233))) * 43758.5453);
  return half4(0.08, 0.06, 0.05, value * amount * 0.28);
}
`);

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
  const { colorScheme, statusBarVisible, appThemeColor, appGrainAmount } = useSheetAppearance();
  const { width, height } = useWindowDimensions();
  const tint = resolveAppThemeTint(appThemeColor, colorScheme);
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <StatusBar hidden={!statusBarVisible} style={colorScheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }} />
      {tint || appGrainAmount > 0 ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {tint ? <View style={[StyleSheet.absoluteFill, { backgroundColor: tint, opacity: colorScheme === 'dark' ? 0.18 : 0.16 }]} /> : null}
          {appGrainAmount > 0 && APP_GRAIN_EFFECT ? (
            <Canvas style={StyleSheet.absoluteFill}>
              <Rect x={0} y={0} width={width} height={height}>
                <Shader source={APP_GRAIN_EFFECT} uniforms={{ amount: appGrainAmount }} />
              </Rect>
            </Canvas>
          ) : null}
        </View>
      ) : null}
    </ThemeProvider>
  );
}
