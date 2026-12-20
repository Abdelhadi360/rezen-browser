import { Image } from 'expo-image';
import { Plus } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn, LinearTransition, runOnJS, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { AppThemeTint, Colors, resolveAppThemeTint, tintThemeColor } from '../../constants/theme';
import { useSheetAppearance } from '../../hooks/sheet-appearance';
import { AppThemeGrain } from './app-theme-grain';
import type { BrowserTab } from './types';

type RecentTabsScreenProps = {
  tabs: BrowserTab[];
  recentTabs: BrowserTab[];
  screenWidth: number;
  cardWidth: number;
  cardHeight: number;
  transitioning: boolean;
  bottomInset: number;
  onSelect: (tab: BrowserTab) => void;
  onCloseTab: (tabId: string) => void;
  onOpenSearch: () => void;
};

export function RecentTabsScreen({
  tabs,
  recentTabs,
  screenWidth,
  cardWidth,
  cardHeight,
  transitioning,
  bottomInset,
  onSelect,
  onCloseTab,
  onOpenSearch,
}: RecentTabsScreenProps) {
  const { colorScheme, appThemeColor, appGrainAmount } = useSheetAppearance();
  const baseColors = Colors[colorScheme];
  const appTint = resolveAppThemeTint(appThemeColor, colorScheme);
  const colors = {
    ...baseColors,
    background: tintThemeColor(baseColors.background, appTint, AppThemeTint.canvas),
    backgroundElement: tintThemeColor(baseColors.backgroundElement, appTint, AppThemeTint.selected),
    surface: tintThemeColor(baseColors.surface, appTint, AppThemeTint.surface),
  };
  const itemWidth = Math.min(cardWidth, screenWidth - 40);
  const sideInset = (screenWidth - itemWidth) / 2;
  const stackOverlap = itemWidth * 0.72;
  const stackGap = 10;
  const snapInterval = itemWidth - stackOverlap + stackGap;
  const scrollOffset = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      // eslint-disable-next-line react-hooks/immutability
      scrollOffset.value = event.contentOffset.x;
    },
  });
  return (
    <View style={styles.root}>
      <View style={styles.sheet}>
        {tabs.length === 0 ? null : (
          <Animated.ScrollView
            horizontal
            style={styles.stack}
            contentContainerStyle={styles.stackContent}
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
            bounces={false}
            contentInsetAdjustmentBehavior="never"
            onScroll={scrollHandler}
            scrollEventThrottle={16}
            decelerationRate="fast"
            snapToInterval={snapInterval}
            snapToAlignment="start"
            keyboardShouldPersistTaps="handled">
            <View style={{ width: sideInset }} />
            {recentTabs.map((tab, index) => (
              <RecentTabCard
                key={tab.id}
                tab={tab}
                index={index}
                count={recentTabs.length}
                transitioning={transitioning}
                width={itemWidth}
                height={cardHeight}
                overlap={stackOverlap}
                gap={stackGap}
                snapInterval={snapInterval}
                scrollOffset={scrollOffset}
                onSelect={onSelect}
                onClose={onCloseTab}
              />
            ))}
            <View style={{ width: sideInset }} />
          </Animated.ScrollView>
        )}
        <Animated.View
          entering={FadeIn.delay(80).duration(220)}
          pointerEvents={transitioning ? 'none' : 'auto'}
          style={[styles.bottomBar, { bottom: bottomInset, opacity: transitioning ? 0 : 1 }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="New search"
            hitSlop={10}
            onPress={onOpenSearch}
            style={({ pressed }) => [styles.newTabButton, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.72 : 1 }]}>
            <AppThemeGrain amount={appGrainAmount} />
            <View pointerEvents="none" style={styles.centeredButtonIcon}><Plus size={22} color={colors.text} strokeWidth={2.2} /></View>
          </Pressable>
        </Animated.View>
      </View>
    </View>
  );
}

function RecentTabCard({
  tab,
  index,
  count,
  transitioning,
  width,
  height,
  overlap,
  gap,
  snapInterval,
  scrollOffset,
  onSelect,
  onClose,
}: {
  tab: BrowserTab;
  index: number;
  count: number;
  transitioning: boolean;
  width: number;
  height: number;
  overlap: number;
  gap: number;
  snapInterval: number;
  scrollOffset: SharedValue<number>;
  onSelect: (tab: BrowserTab) => void;
  onClose: (tabId: string) => void;
}) {
  const { colorScheme, appThemeColor } = useSheetAppearance();
  const baseColors = Colors[colorScheme];
  const appTint = resolveAppThemeTint(appThemeColor, colorScheme);
  const colors = {
    ...baseColors,
    surface: tintThemeColor(baseColors.surface, appTint, AppThemeTint.surface),
    border: tintThemeColor(baseColors.border, appTint, AppThemeTint.border),
  };
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => {
    const scrollProgress = scrollOffset.value / snapInterval;
    const leftGapProgress = Math.max(0, scrollProgress - index);
    return {
      opacity: opacity.value,
      transform: [{ translateX: -overlap * leftGapProgress }, { translateY: translateY.value }],
    };
  });
  const swipeToClose = Gesture.Pan()
    .activeOffsetY(-10)
    .failOffsetX([-20, 20])
    .onUpdate((event) => {
      // eslint-disable-next-line react-hooks/immutability
      translateY.value = Math.min(0, event.translationY);
      // eslint-disable-next-line react-hooks/immutability
      opacity.value = Math.max(0.35, 1 + event.translationY / height);
    })
    .onEnd((event) => {
      if (event.translationY < -72 || event.velocityY < -700) {
        // eslint-disable-next-line react-hooks/immutability
        translateY.value = withTiming(-height, { duration: 180 }, (finished) => {
          if (finished) runOnJS(onClose)(tab.id);
        });
        // eslint-disable-next-line react-hooks/immutability
        opacity.value = withTiming(0, { duration: 160 });
      } else {
        translateY.value = withTiming(0, { duration: 160 });
        opacity.value = withTiming(1, { duration: 160 });
      }
    });

  return (
    <GestureDetector gesture={swipeToClose}>
      <Animated.View
        layout={LinearTransition.duration(180)}
        style={[
          styles.tabWindow,
          animatedStyle,
          {
            width,
            height,
            backgroundColor: colors.surface,
            borderColor: colors.border,
            opacity: transitioning ? 0 : 1,
            zIndex: count - index,
            marginRight: index === count - 1 ? 0 : -overlap + gap,
          },
        ]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${tab.title}`}
          onPress={() => onSelect(tab)}
          style={[styles.tabPreview, { backgroundColor: safePageColor(tab.pageSurfaceColor ?? '#F3F4F5') }]}>
          {tab.thumbnail ? <Image source={{ uri: tab.thumbnail }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}

function safePageColor(value: string) {
  const color = value.trim();
  if (/^#[\da-f]{3,4}(?:[\da-f]{3,4})?$/i.test(color)) return color;
  if (/^rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+(?:\s*,\s*[\d.]+)?\s*\)$/i.test(color)) return color;
  return '#FFFFFF';
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, zIndex: 10 },
  sheet: { flex: 1, backgroundColor: 'transparent' },
  stack: { flex: 1, zIndex: 1 },
  stackContent: { flexDirection: 'row', alignItems: 'center', paddingVertical: 0 },
  tabWindow: { overflow: 'hidden', borderRadius: 24, backgroundColor: '#FFFFFF', borderWidth: 0, elevation: 4, shadowColor: '#252B31', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.14, shadowRadius: 12 },
  tabPreview: { flex: 1, overflow: 'hidden', borderRadius: 23 },
  emptyTabs: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  _emptyTabsMark: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ECEDEF' },
  _emptyTabsTitle: { color: '#353A3F', fontSize: 15, fontWeight: '600' },
  bottomBar: { position: 'absolute', left: 20, right: 20, height: 88, zIndex: 50, elevation: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  centeredButtonIcon: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  newTabButton: { width: 76, height: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 0, borderRadius: 24, borderWidth: 1, overflow: 'hidden', shadowOpacity: 0, elevation: 0 },
});