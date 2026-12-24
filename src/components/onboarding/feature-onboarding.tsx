import { Image } from 'expo-image';
import { Button } from 'heroui-native';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import Animated, { interpolateColor, useAnimatedProps, useAnimatedStyle, useDerivedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import onboardingImage1 from '../../../assets/images/onboarding/rezen-onboarding-1.png';
import onboardingImage2 from '../../../assets/images/onboarding/rezen-onboarding-2.png';
import onboardingImage3 from '../../../assets/images/onboarding/rezen-onboarding-3.png';
import onboardingImage4 from '../../../assets/images/onboarding/rezen-onboarding-4.png';
import { isDefaultBrowser, requestDefaultBrowser } from '../../../modules/default-browser/src';
import { GrainOverlay } from './grain-overlay';

const PAGES = [
  {
    title: 'Search the whole web with @',
    description: 'Type @, choose a site, and search right from the address bar.',
    color: '#e97783',
    kind: 'search',
  },
  {
    title: 'Peek before you open',
    description: 'Long-press any link to preview it without leaving your page.',
    color: '#82b6f1',
    kind: 'preview',
  },
  {
    title: 'Two pages, one view',
    description: 'Put pages side by side and keep both in reach.',
    color: '#87B977',
    kind: 'split',
  },
  {
    title: 'Make Rezen your browser',
    description: 'Choose Rezen as your phone\'s default browser to open links here.',
    color: '#A17DA9',
    kind: 'default',
  },
] as const;
const FOOTER_TINTS = ['#FFF0EB', '#E8F7F9', '#EEF5E9', '#F3EDF5'];
const ONBOARDING_IMAGES = [onboardingImage1, onboardingImage2, onboardingImage3, onboardingImage4];
const AnimatedPath = Animated.createAnimatedComponent(Path);

export function FeatureOnboarding({ onFinish, onBack, fontsLoaded }: { onFinish: () => void; onBack: () => void; fontsLoaded: boolean }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const artworkSize = Math.max(140, Math.min(width - 48, 390, height - insets.top - insets.bottom - 330));
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [isRequestingDefault, setIsRequestingDefault] = useState(false);
  const [defaultMessage, setDefaultMessage] = useState('');
  const pageProgress = useDerivedValue(() => withTiming(pageIndex, { duration: 350 }));

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (pageIndex > 0) {
        const previousPage = pageIndex - 1;
        scrollRef.current?.scrollTo({ x: width * previousPage, animated: true });
        setPageIndex(previousPage);
      } else {
        onBack();
      }
      return true;
    });

    return () => subscription.remove();
  }, [onBack, pageIndex, width]);

  const footerTintStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(pageProgress.value, [0, 1, 2, 3], FOOTER_TINTS),
  }));
  const waveTintProps = useAnimatedProps(() => ({
    fill: interpolateColor(pageProgress.value, [0, 1, 2, 3], FOOTER_TINTS),
  }));

  function handleMomentumEnd(event: NativeSyntheticEvent<NativeScrollEvent>) {
    setPageIndex(Math.max(0, Math.min(PAGES.length - 1, Math.round(event.nativeEvent.contentOffset.x / width))));
  }

  function moveTo(index: number) {
    scrollRef.current?.scrollTo({ x: width * index, animated: true });
    setPageIndex(index);
  }

  async function handleDefaultRequest() {
    if (Platform.OS !== 'android') {
      setDefaultMessage('On iPhone, choose Settings > Apps > Default Apps > Browser App to select Rezen.');
      return;
    }

    setIsRequestingDefault(true);
    setDefaultMessage('');
    try {
      if (await isDefaultBrowser()) {
        onFinish();
        return;
      }
      if (await requestDefaultBrowser()) {
        onFinish();
      } else {
        setDefaultMessage('No change made. You can set Rezen as default later in Android Settings.');
      }
    } catch {
      setDefaultMessage('Could not open the browser chooser. You can change this later in Android Settings.');
    } finally {
      setIsRequestingDefault(false);
    }
  }

  return (
    <View style={[styles.root, { width, height }]}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleMomentumEnd}
        scrollEventThrottle={16}
        style={StyleSheet.absoluteFill}>
        {PAGES.map((item, index) => (
          <View
            key={item.kind}
            style={[
              styles.page,
              { width, height, backgroundColor: item.color, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 110 },
            ]}>
            <GrainOverlay />
            <Image
              source={ONBOARDING_IMAGES[index]}
              style={[styles.artwork, { width: artworkSize, height: artworkSize }]}
              contentFit="contain"
              accessibilityLabel={`${item.title} illustration`}
            />
            <View style={styles.copy}>
              <Text style={[styles.title, fontsLoaded ? styles.vollkorn : undefined]}>{item.title}</Text>
              <Text style={styles.description}>{item.description}</Text>
              {index === 3 && defaultMessage ? (
                <Text accessibilityLiveRegion="polite" style={styles.defaultMessage}>{defaultMessage}</Text>
              ) : null}
            </View>
          </View>
        ))}
      </ScrollView>

      <View pointerEvents="box-none" style={styles.footerWrap}>
        <Svg width="100%" height={18} viewBox="0 0 400 25" preserveAspectRatio="none" style={styles.wave}>
          <AnimatedPath animatedProps={waveTintProps} d="M0 13 C7 1 15 1 23 13 S38 25 46 13 S61 1 69 13 S84 25 92 13 S107 1 115 13 S130 25 138 13 S153 1 161 13 S176 25 184 13 S199 1 207 13 S222 25 230 13 S245 1 253 13 S268 25 276 13 S291 1 299 13 S314 25 322 13 S337 1 345 13 S360 25 368 13 S383 1 391 13 S398 23 400 13 L400 25 L0 25 Z" />
        </Svg>
        <Animated.View style={[styles.footer, { paddingBottom: insets.bottom + 6 }, footerTintStyle]}>
          <View style={styles.footerTop}>
            <View style={styles.footerSide}>
              {pageIndex === PAGES.length - 1 ? (
                <Button variant="ghost" size="sm" feedbackVariant="scale" onPress={onFinish} style={styles.skipButton}>
                  <Button.Label style={styles.skipLabel}>Skip</Button.Label>
                </Button>
              ) : null}
            </View>
            <View pointerEvents="none" style={styles.dots} accessibilityLabel={`Page ${pageIndex + 1} of ${PAGES.length}`}>
              {PAGES.map((item, index) => (
                <View key={item.kind} style={[styles.dot, index === pageIndex && styles.activeDot]} />
              ))}
            </View>
            <Button
              variant="primary"
              size="md"
              feedbackVariant="scale"
              accessibilityRole="button"
              accessibilityLabel={pageIndex === PAGES.length - 1 ? 'Set Rezen as default browser' : 'Next page'}
              isDisabled={isRequestingDefault}
              onPress={() => pageIndex === PAGES.length - 1 ? void handleDefaultRequest() : moveTo(pageIndex + 1)}
              style={styles.primaryButton}>
              <Button.Label style={styles.primaryLabel}>
                {isRequestingDefault ? 'Opening...' : pageIndex === PAGES.length - 1 ? 'Set default' : 'Next'}
              </Button.Label>
            </Button>
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden', backgroundColor: '#FFF0EB' },
  page: { flex: 1, alignItems: 'center', paddingHorizontal: 24, overflow: 'hidden' },
  copy: { width: '100%', marginTop: 24, alignItems: 'center' },
  title: { zIndex: 1, width: '100%', maxWidth: 430, color: '#FFFCF8', fontSize: 36, lineHeight: 43, fontWeight: '800', textAlign: 'center' },
  description: { zIndex: 1, maxWidth: 350, marginTop: 15, color: 'rgba(255,252,248,0.9)', fontSize: 17, lineHeight: 25, textAlign: 'center' },
  artwork: { zIndex: 1, borderRadius: 20, overflow: 'hidden' },
  defaultMessage: { zIndex: 1, maxWidth: 370, marginTop: 15, color: '#FFFCF8', fontSize: 13, lineHeight: 19, textAlign: 'center' },
  footerWrap: { position: 'absolute', right: 0, bottom: 0, left: 0 },
  wave: { position: 'absolute', top: -17, left: 0 },
  footer: { paddingHorizontal: 24, paddingTop: 12 },
  footerTop: { minHeight: 48, position: 'relative', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  footerSide: { width: 104, alignItems: 'flex-start' },
  dots: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#E6D7D5' },
  activeDot: { backgroundColor: '#D96F7A' },
  primaryButton: { minWidth: 104, height: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, borderRadius: 24, backgroundColor: '#1551F5' },
  primaryLabel: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  skipButton: { minWidth: 70, height: 40, alignItems: 'center', justifyContent: 'center' },
  skipLabel: { color: '#26252B', fontSize: 14, fontWeight: '600' },
  vollkorn: { fontFamily: 'Vollkorn' },
});
