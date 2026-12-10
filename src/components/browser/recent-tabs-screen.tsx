import { Image } from 'expo-image';
import { Button } from 'heroui-native';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { LinearTransition, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Colors, resolveAppThemeTint, tintThemeColor } from '../../constants/theme';
import { useSheetAppearance } from '../../hooks/sheet-appearance';
import { AppThemeGrain } from './app-theme-grain';
import { BrowserGlyph } from './browser-icons';
import type { BrowserTab } from './types';

type RecentTabsScreenProps = {
  tabs: BrowserTab[];
  recentTabs: BrowserTab[];
  screenWidth: number;
  cardWidth: number;
  cardHeight: number;
  transitioning: boolean;
  topInset: number;
  bottomInset: number;
  onSelect: (tab: BrowserTab) => void;
  onCloseTab: (tabId: string) => void;
  onNewTab: () => void;
  onDone: () => void;
  onCloseAll: () => void;
};

export function RecentTabsScreen({
  tabs,
  recentTabs,
  screenWidth,
  cardWidth,
  cardHeight,
  transitioning,
  topInset,
  bottomInset,
  onSelect,
  onCloseTab,
  onNewTab,
  onDone,
  onCloseAll,
}: RecentTabsScreenProps) {
  const [centeredIndex, setCenteredIndex] = useState(0);
  const centeredIndexRef = useRef(0);
  const { colorScheme, appThemeColor, appGrainAmount } = useSheetAppearance();
  const baseColors = Colors[colorScheme];
  const appTint = resolveAppThemeTint(appThemeColor, colorScheme);
  const colors = {
    ...baseColors,
    background: tintThemeColor(baseColors.background, appTint, 0.2),
    backgroundElement: tintThemeColor(baseColors.backgroundElement, appTint, 0.34),
    surface: tintThemeColor(baseColors.surface, appTint, 0.3),
  };
  const itemWidth = Math.min(cardWidth, screenWidth - 40);
  const sideInset = (screenWidth - itemWidth) / 2;
  const stackOverlap = itemWidth * 0.72;
  const stackGap = 10;
  const snapInterval = itemWidth - stackOverlap + stackGap;

  function updateCenteredIndex(offset: number) {
    const nextIndex = Math.round(offset / snapInterval);
    if (centeredIndexRef.current === nextIndex) return;
    centeredIndexRef.current = nextIndex;
    setCenteredIndex(nextIndex);
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppThemeGrain amount={appGrainAmount} />
      <View style={styles.sheet}>
        <View style={[styles.header, { paddingTop: topInset + 8 }]}>
          <View>
            <Text style={[styles.title, { color: colors.text }]}>Recent tabs</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{tabs.length} {tabs.length === 1 ? 'window' : 'windows'}</Text>
          </View>
          <View style={styles.actions}>
            <RecentIconButton label="New tab" icon="plus" onPress={onNewTab} backgroundColor={colors.surface} />
            <RecentIconButton label="Done" icon="close" onPress={onDone} backgroundColor={colors.surface} />
          </View>
        </View>
        {tabs.length === 0 ? (
          <View style={styles.emptyTabs}>
            <View style={[styles.emptyTabsMark, { backgroundColor: colors.backgroundElement }]}><BrowserGlyph name="panels-top-left" size={24} color={colors.textSecondary} /></View>
            <Text style={[styles.emptyTabsTitle, { color: colors.text }]}>No recent tabs</Text>
            <Button variant="primary" size="sm" onPress={onNewTab} style={styles.emptyTabsButton}>
              <BrowserGlyph name="plus" size={17} color="#FFFFFF" />
              <Button.Label>New tab</Button.Label>
            </Button>
          </View>
        ) : (
          <Animated.ScrollView
            horizontal
            style={styles.stack}
            contentContainerStyle={styles.stackContent}
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
            bounces={false}
            onScroll={(event) => updateCenteredIndex(event.nativeEvent.contentOffset.x)}
            onMomentumScrollEnd={(event) => updateCenteredIndex(event.nativeEvent.contentOffset.x)}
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
                centeredIndex={centeredIndex}
                transitioning={transitioning}
                width={itemWidth}
                height={cardHeight}
                overlap={stackOverlap}
                gap={stackGap}
                onSelect={onSelect}
                onClose={onCloseTab}
              />
            ))}
            <View style={{ width: sideInset }} />
          </Animated.ScrollView>
        )}
        <Button
          variant="secondary"
          size="sm"
          accessibilityLabel="Close all tabs"
          isDisabled={tabs.length === 0}
          onPress={onCloseAll}
          style={[styles.closeAllButton, { bottom: bottomInset + 16, backgroundColor: colors.surface }]}>
          <AppThemeGrain amount={appGrainAmount} />
          <BrowserGlyph name="close" size={16} color={colors.textSecondary} />
          <Button.Label>Close all</Button.Label>
        </Button>
        <Button
          variant="primary"
          size="sm"
          accessibilityLabel="New tab"
          onPress={onNewTab}
          style={[styles.newTabButton, { bottom: bottomInset + 14, backgroundColor: appTint ?? undefined }]}>
          <AppThemeGrain amount={appGrainAmount} />
          <BrowserGlyph name="plus" size={18} color="#FFFFFF" />
          <Button.Label>New tab</Button.Label>
        </Button>
      </View>
    </View>
  );
}

function RecentTabCard({
  tab,
  index,
  count,
  centeredIndex,
  transitioning,
  width,
  height,
  overlap,
  gap,
  onSelect,
  onClose,
}: {
  tab: BrowserTab;
  index: number;
  count: number;
  centeredIndex: number;
  transitioning: boolean;
  width: number;
  height: number;
  overlap: number;
  gap: number;
  onSelect: (tab: BrowserTab) => void;
  onClose: (tabId: string) => void;
}) {
  const { colorScheme, appThemeColor } = useSheetAppearance();
  const baseColors = Colors[colorScheme];
  const appTint = resolveAppThemeTint(appThemeColor, colorScheme);
  const colors = {
    ...baseColors,
    surface: tintThemeColor(baseColors.surface, appTint, 0.3),
    border: tintThemeColor(baseColors.border, appTint, 0.3),
  };
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));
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
            zIndex: index === centeredIndex
              ? count + 1
              : index > centeredIndex
                ? count - (index - centeredIndex)
                : index + 1,
            marginRight: index === count - 1 ? 0 : -overlap + gap,
            opacity: transitioning ? 0 : undefined,
          },
        ]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${tab.title}`}
          onPress={() => onSelect(tab)}
          style={[styles.tabPreview, { backgroundColor: safePageColor(tab.pageSurfaceColor ?? '#F3F4F5') }]}>
          {tab.thumbnail ? <Image source={{ uri: tab.thumbnail }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
          <View style={[styles.tabTitle, { backgroundColor: colors.surface }]}><Text numberOfLines={1} style={[styles.tabTitleText, { color: colors.text }]}>{tab.title}</Text></View>
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}

function RecentIconButton({
  label,
  icon,
  onPress,
  backgroundColor,
}: {
  label: string;
  icon: 'plus' | 'close';
  onPress: () => void;
  backgroundColor: string;
}) {
  const { appGrainAmount } = useSheetAppearance();
  return (
    <Button variant="secondary" size="sm" isIconOnly accessibilityLabel={label} onPress={onPress} style={[styles.iconButton, { backgroundColor }]}>
      <AppThemeGrain amount={appGrainAmount} />
      <BrowserGlyph name={icon} />
    </Button>
  );
}

function safePageColor(value: string) {
  const color = value.trim();
  if (/^#[\da-f]{3,4}(?:[\da-f]{3,4})?$/i.test(color)) return color;
  if (/^rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+(?:\s*,\s*[\d.]+)?\s*\)$/i.test(color)) return color;
  return '#FFFFFF';
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, zIndex: 10, backgroundColor: 'transparent' },
  sheet: { flex: 1, backgroundColor: 'transparent' },
  header: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 5, minHeight: 72, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 8 },
  title: { color: '#202428', fontSize: 24, fontWeight: '700' },
  subtitle: { marginTop: 3, color: '#777D82', fontSize: 12 },
  actions: { flexDirection: 'row', gap: 6 },
  iconButton: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: '#F1F2F3' },
  stack: { ...StyleSheet.absoluteFill, zIndex: 1 },
  stackContent: { flexDirection: 'row', alignItems: 'center', paddingVertical: 0 },
  tabWindow: { overflow: 'hidden', borderRadius: 24, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E4E6E8', elevation: 4, shadowColor: '#252B31', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.14, shadowRadius: 12 },
  tabPreview: { flex: 1, overflow: 'hidden', borderRadius: 23 },
  tabTitle: { position: 'absolute', top: 10, left: 10, right: 10, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.88)' },
  tabTitleText: { color: '#30353A', fontSize: 12, fontWeight: '600' },
  emptyTabs: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  emptyTabsMark: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ECEDEF' },
  emptyTabsTitle: { color: '#353A3F', fontSize: 15, fontWeight: '600' },
  emptyTabsButton: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 5, paddingHorizontal: 16, borderRadius: 21 },
  closeAllButton: { position: 'absolute', left: 20, zIndex: 5, minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 13, borderRadius: 22, overflow: 'hidden' },
  newTabButton: { position: 'absolute', right: 20, zIndex: 5, minHeight: 44, justifyContent: 'center', paddingHorizontal: 17, borderRadius: 24, overflow: 'hidden' },
});