import { SquircleView } from '@pankajtime12/react-native-squircle-view';
import AsyncStorage from '@react-native-async-storage/async-storage';
import MaskedView from '@react-native-masked-view/masked-view';
import { useFonts } from 'expo-font';
import { Image } from 'expo-image';
import { Button } from 'heroui-native';
import type { ComponentType, ReactElement, ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, Extrapolation, interpolate, SlideInLeft, SlideInRight, SlideOutLeft, SlideOutRight, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import rezenIcon from '../../../assets/app-icons/rezen-default.png';
import vollkornFont from '../../../assets/fonts/Vollkorn-Regular.ttf';
import grassBackground from '../../../assets/images/grass-background.png';
import rezenMask from '../../../assets/images/rezen-no-bg.png';

import { ONBOARDING_COMPLETED_KEY } from '@/constants/onboarding';
import { FeatureOnboarding } from './feature-onboarding';

const CompatibleMaskedView = MaskedView as unknown as ComponentType<{
  children: ReactNode;
  maskElement: ReactElement;
  style?: StyleProp<ViewStyle>;
  androidRenderingMode?: 'software' | 'hardware';
}>;

export function OnboardingScreen({ onFinish }: { onFinish: () => void }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [showFeatures, setShowFeatures] = useState(false);
  const [hasEnteredFeatures, setHasEnteredFeatures] = useState(false);
  const [fontsLoaded] = useFonts({
    'Vollkorn': vollkornFont,
  });

  async function finishOnboarding() {
    await AsyncStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true').catch(() => undefined);
    onFinish();
  }

  const isCompact = height < 700;

  const introProgress = useSharedValue(0);

  useEffect(() => {
    const revealTimer = setTimeout(() => {
      introProgress.value = withTiming(1, {
        duration: 1250,
        easing: Easing.bezier(0.2, 0.72, 0.25, 1),
      });
    }, 550);

    return () => clearTimeout(revealTimer);
  }, [introProgress]);

  const introSize = Math.min(width * 0.52, 220);
  const introMaskStyle = useAnimatedStyle(() => {
    const targetScale = Math.max(width, height) * 2.15 / introSize;
    return {
      transform: [
        { translateY: interpolate(introProgress.value, [0, 1], [0, 56], Extrapolation.CLAMP) },
        { scale: interpolate(introProgress.value, [0, 1], [1, targetScale], Extrapolation.CLAMP) },
      ],
    };
  }, [introSize, width, height]);

  const onboardingScreen = (
    <View style={styles.onboardingScreen}>
      <Image
        source={grassBackground}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        accessibilityIgnoresInvertColors
      />

      <View style={[styles.topContent, { paddingTop: insets.top + (isCompact ? 24 : 52) }]}>
        <CompatibleMaskedView
          style={[styles.appIcon, { width: width * 0.43, height: width * 0.43 }]}
          androidRenderingMode={Platform.OS === 'android' ? 'software' : undefined}
          maskElement={
            <SquircleView
              style={StyleSheet.absoluteFill}
              squircleParams={{ cornerRadius: 32, cornerSmoothing: 1, fillColor: '#FFFFFF' }}
            />
          }>
          <Image source={rezenIcon} style={StyleSheet.absoluteFill} contentFit="cover" />
        </CompatibleMaskedView>
        <Text
          style={[
            styles.brand,
            fontsLoaded ? styles.vollkorn : undefined,
            { marginTop: isCompact ? 8 : 12 },
          ]}>
          Rezen
        </Text>
      </View>

      <View style={[styles.message, { bottom: insets.bottom + (isCompact ? 96 : 112) }]}>
        <Text style={[styles.welcome, fontsLoaded ? styles.vollkorn : undefined]}>
          Welcome to a playful{`\n`}internet
        </Text>
      </View>

      <View style={[styles.startButtonWrap, { bottom: insets.bottom + 24 }]}>
        <Button
          variant="primary"
          size="lg"
          feedbackVariant="scale"
          accessibilityLabel="Start browsing"
          onPress={() => {
            setHasEnteredFeatures(true);
            setShowFeatures(true);
          }}
          style={styles.startButton}>
          <Button.Label style={styles.startLabel}>Start</Button.Label>
        </Button>
      </View>
    </View>
  );

  return (
    <View style={[styles.root, { width, height }]}>
      {showFeatures ? (
        <Animated.View
          key="features"
          entering={SlideInRight.duration(560).easing(Easing.out(Easing.cubic))}
          exiting={SlideOutRight.duration(440).easing(Easing.in(Easing.cubic))}
          style={StyleSheet.absoluteFill}>
          <FeatureOnboarding
            fontsLoaded={fontsLoaded}
            onBack={() => setShowFeatures(false)}
            onFinish={() => { void finishOnboarding(); }}
          />
        </Animated.View>
      ) : (
        <Animated.View
          key="welcome"
          entering={hasEnteredFeatures ? SlideInLeft.duration(560).easing(Easing.out(Easing.cubic)) : undefined}
          exiting={hasEnteredFeatures ? SlideOutLeft.duration(440).easing(Easing.in(Easing.cubic)) : undefined}
          style={StyleSheet.absoluteFill}>
          <CompatibleMaskedView
            style={StyleSheet.absoluteFill}
            androidRenderingMode={Platform.OS === 'android' ? 'hardware' : undefined}
            maskElement={
              <View style={[StyleSheet.absoluteFill, styles.maskCanvas]}>
                <Animated.View
                  renderToHardwareTextureAndroid
                  style={[styles.maskShape, { width: introSize, height: introSize }, introMaskStyle]}>
                  <Image source={rezenMask} style={StyleSheet.absoluteFill} contentFit="contain" />
                </Animated.View>
              </View>
            }>
            {onboardingScreen}
          </CompatibleMaskedView>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden', backgroundColor: '#FEF8E6' },
  onboardingScreen: { flex: 1, overflow: 'hidden', backgroundColor: '#66BDF4' },
  maskCanvas: { alignItems: 'center', justifyContent: 'center' },
  maskShape: { overflow: 'hidden' },
  topContent: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  appIcon: { maxWidth: 120, maxHeight: 120, borderRadius: 32 },
  brand: {
    color: '#FFFFFF',
    fontSize: 42,
    lineHeight: 72,
    fontWeight: '700',
    textAlign: 'center',
  },
  vollkorn: { fontFamily: 'Vollkorn' },
  message: { position: 'absolute', left: 32, right: 32, alignItems: 'center' },
  welcome: {
    color: '#303030',
    fontSize: 52,
    lineHeight: 64,
    fontWeight: '700',
    textAlign: 'center',
  },
  startButtonWrap: { position: 'absolute', left: 28, right: 28 },
  startButton: {
    width: '100%',
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 3,
    borderColor: '#FEFEFC',
    backgroundColor: '#fef8e6',
    shadowOpacity: 0,
    elevation: 0,
  },
  startLabel: { color: '#1f1f1f', fontSize: 17, fontWeight: '700' },
});