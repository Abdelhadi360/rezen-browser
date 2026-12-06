import AsyncStorage from '@react-native-async-storage/async-storage';
import { Canvas, Rect, Shader, Skia } from '@shopify/react-native-skia';
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { BottomSheet, Button, Popover, type PopoverTriggerRef } from 'heroui-native';
import { PanelsTopLeft, Plus, Settings, X } from 'lucide-react-native';
import type { ComponentProps, ComponentRef } from 'react';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, type GestureType } from 'react-native-gesture-handler';
import Animated, { runOnJS, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MeshGradientView } from '../../../modules/mesh-gradient/src';
import { Colors } from '../../constants/theme';
import { useSheetAppearance } from '../../hooks/sheet-appearance';
import type { SearchProviderId } from './search-provider-picker';
import { SearchProviderPicker, type SearchProvider } from './search-provider-picker';
import type { BrowserTab } from './types';

const GRADIENT_POINTS = [
  [0, 0], [0.7, 0], [1, 0],
  [0, 0.5], [0.5, 0.5], [1, 0.5],
  [0, 1], [0.5, 1], [1, 1],
];

const BACKGROUND_KEY = 'thermal.browser.new-tab-background.v1';
const BACKGROUND_COLORS = [
  '#F7F7F2', '#EDB8C2', '#A86F88', '#EB8E64', '#F3C44F',
  '#A7C85C', '#48BBA7', '#6688C7', '#756C91', '#343B42',
];
const NOISE_EFFECT = Skia.RuntimeEffect.Make(`
uniform float amount;
half4 main(float2 position) {
  float value = fract(sin(dot(floor(position), float2(12.9898, 78.233))) * 43758.5453);
  return half4(0.08, 0.06, 0.05, value * amount * 0.28);
}
`);

type BackgroundMode = 'solid' | 'mesh';

function mixColor(color: string, target: string, amount: number) {
  const sourceValue = Number.parseInt(color.slice(1), 16);
  const targetValue = Number.parseInt(target.slice(1), 16);
  const channel = (shift: number) => {
    const source = (sourceValue >> shift) & 255;
    const destination = (targetValue >> shift) & 255;
    return Math.round(source + (destination - source) * amount).toString(16).padStart(2, '0');
  };
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

function makeMeshColors(color: string, darkDefault = false) {
  if (darkDefault) {
    const shadow = mixColor(color, '#090A0B', 0.48);
    const deep = mixColor(color, '#090A0B', 0.68);
    const lift = mixColor(color, '#FFFFFF', 0.12);
    return [shadow, deep, shadow, deep, color, shadow, shadow, deep, lift];
  }
  const light = mixColor(color, '#FFFFFF', 0.65);
  const near = mixColor(color, '#FFFFFF', 0.35);
  const deep = mixColor(color, '#151515', 0.12);
  return [light, near, light, near, color, near, light, deep, light];
}

type NewTabScreenProps = {
  motionStyle: ComponentProps<typeof Animated.View>['style'];
  homePinchGesture: GestureType;
  blurTargetRef: React.RefObject<ComponentRef<typeof View> | null>;
  recentTabs: BrowserTab[];
  onOpenRecentTabs: () => void;
  addressDraft: string;
  onAddressChange: (value: string) => void;
  onSubmit: (value: string) => void;
  onFocus: () => void;
  onBlur: () => void;
  addressInputRef: React.RefObject<ComponentRef<typeof TextInput> | null>;
  providerId: SearchProviderId | null;
  providerPopoverOpen: boolean;
  onProviderPopoverChange: (isOpen: boolean) => void;
  providerTriggerRef: React.RefObject<import('heroui-native').PopoverTriggerRef | null>;
  providerQuery: string;
  onChooseProvider: (provider: SearchProvider) => void;
  onCancelProviderSearch: () => void;
};

export function NewTabScreen({
  motionStyle,
  homePinchGesture,
  blurTargetRef,
  recentTabs,
  onOpenRecentTabs,
  addressDraft,
  onAddressChange,
  onSubmit,
  onFocus,
  onBlur,
  addressInputRef,
  providerId,
  providerPopoverOpen,
  onProviderPopoverChange,
  providerTriggerRef,
  providerQuery,
  onChooseProvider,
  onCancelProviderSearch,
}: NewTabScreenProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { appearance, colorScheme } = useSheetAppearance();
  const colors = Colors[colorScheme];
  const useBlur = appearance === 'blur';
  const [isSearchSheetOpen, setIsSearchSheetOpen] = useState(false);
  const [isBackgroundPickerOpen, setIsBackgroundPickerOpen] = useState(false);
  const [backgroundColor, setBackgroundColor] = useState<string | null>(null);
  const [backgroundMode, setBackgroundMode] = useState<BackgroundMode>('mesh');
  const [noiseAmount, setNoiseAmount] = useState(0);
  const [backgroundReady, setBackgroundReady] = useState(false);
  const [popoverAnchor, setPopoverAnchor] = useState({ x: width / 2, y: height / 3 });
  const backgroundPopoverTriggerRef = useRef<PopoverTriggerRef>(null);
  const selectedBackgroundColor = backgroundColor ?? (colorScheme === 'dark' ? '#24272B' : '#F7F7F2');
  const noiseProgress = useSharedValue(0);
  const lastNoiseAngle = useSharedValue(0);

  function openBackgroundPickerAt(x: number, y: number) {
    setPopoverAnchor({
      x: Math.max(12, Math.min(x, width - 12)),
      y: Math.max(insets.top + 12, Math.min(y, height - insets.bottom - 12)),
    });
    setIsBackgroundPickerOpen(true);
  }

  useEffect(() => {
    if (!isBackgroundPickerOpen) return;
    const frame = requestAnimationFrame(() => {
      requestAnimationFrame(() => backgroundPopoverTriggerRef.current?.open());
    });
    return () => cancelAnimationFrame(frame);
  }, [isBackgroundPickerOpen, popoverAnchor]);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(BACKGROUND_KEY)
      .then((saved) => {
        if (!saved || cancelled) return;
        const value = JSON.parse(saved) as { color?: string; mode?: BackgroundMode; noise?: number };
        if (typeof value.color === 'string' && /^#[\da-f]{6}$/i.test(value.color)) setBackgroundColor(value.color);
        if (value.mode === 'solid' || value.mode === 'mesh') setBackgroundMode(value.mode);
        if (typeof value.noise === 'number') setNoiseAmount(Math.max(0, Math.min(1, value.noise)));
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setBackgroundReady(true);
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!backgroundReady) return;
    const timer = setTimeout(() => {
      AsyncStorage.setItem(BACKGROUND_KEY, JSON.stringify({ color: backgroundColor, mode: backgroundMode, noise: noiseAmount })).catch(() => undefined);
    }, 250);
    return () => clearTimeout(timer);
  }, [backgroundColor, backgroundMode, backgroundReady, noiseAmount]);

  const noiseGesture = Gesture.Pan()
    .minDistance(0)
    .shouldCancelWhenOutside(false)
    .onBegin((event) => {
      // eslint-disable-next-line react-hooks/immutability
      noiseProgress.value = noiseAmount;
      // eslint-disable-next-line react-hooks/immutability
      lastNoiseAngle.value = Math.atan2(event.y - 56, event.x - 56);
    })
    .onUpdate((event) => {
      const angle = Math.atan2(event.y - 56, event.x - 56);
      let delta = angle - lastNoiseAngle.value;
      if (delta > Math.PI) delta -= Math.PI * 2;
      if (delta < -Math.PI) delta += Math.PI * 2;
      // eslint-disable-next-line react-hooks/immutability
      lastNoiseAngle.value = angle;
      // eslint-disable-next-line react-hooks/immutability
      noiseProgress.value = Math.max(0, Math.min(1, noiseProgress.value + delta / (Math.PI * 2)));
      runOnJS(setNoiseAmount)(noiseProgress.value);
    });

  const backgroundLongPressGesture = Gesture.LongPress()
    .minDuration(450)
    .maxDistance(24)
    .shouldCancelWhenOutside(true)
    .simultaneousWithExternalGesture(homePinchGesture)
    .onStart((event) => {
      runOnJS(openBackgroundPickerAt)(event.x, event.y);
    });

  useEffect(() => {
    if (!isSearchSheetOpen) return;
    const timer = setTimeout(() => addressInputRef.current?.focus(), 240);
    return () => clearTimeout(timer);
  }, [addressInputRef, isSearchSheetOpen]);

  function handleSearchSheetChange(isOpen: boolean) {
    setIsSearchSheetOpen(isOpen);
    if (!isOpen) {
      Keyboard.dismiss();
      addressInputRef.current?.blur();
    }
  }

  return (
    <GestureDetector gesture={backgroundLongPressGesture}>
    <Animated.View style={[styles.homeScreen, { backgroundColor: colors.background }, motionStyle]}>
      {backgroundMode === 'solid' ? (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: selectedBackgroundColor }]} />
      ) : (
        <MeshGradientView
          style={StyleSheet.absoluteFill}
          columns={3}
          rows={3}
          colors={makeMeshColors(selectedBackgroundColor, backgroundColor === null && colorScheme === 'dark')}
          points={GRADIENT_POINTS}
          smoothsColors
        />
      )}
      {noiseAmount > 0 && NOISE_EFFECT ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Canvas style={StyleSheet.absoluteFill}>
            <Rect x={0} y={0} width={width} height={height}>
              <Shader source={NOISE_EFFECT} uniforms={{ amount: noiseAmount }} />
            </Rect>
          </Canvas>
        </View>
      ) : null}
      <Popover
        isOpen={isBackgroundPickerOpen}
        onOpenChange={setIsBackgroundPickerOpen}>
        <Popover.Trigger ref={backgroundPopoverTriggerRef} asChild>
          <Pressable
            accessible={false}
            pointerEvents="none"
            style={[styles.popoverAnchor, { left: popoverAnchor.x, top: popoverAnchor.y }]}
          />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Overlay />
          <Popover.Content
            presentation="popover"
            placement="bottom"
            align="center"
            offset={8}
            avoidCollisions
            width={Math.min(340, width - 28)}
            background={null}
            style={{ ...styles.pickerPanel, backgroundColor: useBlur ? 'transparent' : colors.surfaceElevated, borderColor: colors.border }}>
            {useBlur ? (
              <BlurView
                blurTarget={Platform.OS === 'android' ? blurTargetRef : undefined}
                blurMethod={Platform.OS === 'android' ? 'dimezisBlurViewSdk31Plus' : undefined}
                intensity={72}
                tint={colorScheme === 'dark' ? 'dark' : 'light'}
                pointerEvents="none"
                style={StyleSheet.absoluteFill}
              />
            ) : null}
            <View style={styles.pickerHeader}>
              <View>
                <Popover.Title style={[styles.pickerTitle, { color: colors.text }]}>Background</Popover.Title>
                <Popover.Description style={[styles.pickerSubtitle, { color: colors.textSecondary }]}>Color, texture, and grain</Popover.Description>
              </View>
              <Button
                variant="tertiary"
                size="sm"
                isIconOnly
                accessibilityLabel="Close background picker"
                onPress={() => setIsBackgroundPickerOpen(false)}
                style={[styles.closeButton, { backgroundColor: colors.backgroundElement }]}>
                <X size={20} color={colors.text} />
              </Button>
            </View>

            <View style={[styles.modePicker, { backgroundColor: colors.backgroundElement }]}>
              {(['solid', 'mesh'] as const).map((mode) => (
                <Button
                  key={mode}
                  variant={backgroundMode === mode ? 'secondary' : 'ghost'}
                  size="sm"
                  accessibilityState={{ selected: backgroundMode === mode }}
                  onPress={() => setBackgroundMode(mode)}
                  style={styles.modeButton}>
                  <Button.Label>{mode === 'solid' ? 'Solid' : 'Mesh gradient'}</Button.Label>
                </Button>
              ))}
            </View>

            <Text style={[styles.sectionLabel, { color: colors.text }]}>Color</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.palette}>
              {BACKGROUND_COLORS.map((color) => (
                <Button
                  key={color}
                  variant="ghost"
                  size="sm"
                  isIconOnly
                  accessibilityLabel={`Choose ${color}`}
                  accessibilityState={{ selected: selectedBackgroundColor === color }}
                  onPress={() => setBackgroundColor(color)}
                  style={[styles.swatchRing, selectedBackgroundColor === color && styles.swatchRingSelected]}>
                  <View style={[styles.swatch, { backgroundColor: color }]} />
                </Button>
              ))}
            </ScrollView>

            <View style={styles.noiseSection}>
              <View style={styles.noiseCopy}>
                <Text style={[styles.sectionLabel, { color: colors.text }]}>Grain</Text>
                <Text style={[styles.noiseValue, { color: colors.textSecondary }]}>{Math.round(noiseAmount * 100)}%</Text>
              </View>
              <GestureDetector gesture={noiseGesture}>
                <View accessibilityRole="adjustable" accessibilityLabel="Grain intensity dial" style={styles.noiseDial}>
                  {Array.from({ length: 16 }, (_, index) => {
                    const angle = (index / 16) * Math.PI * 2 - Math.PI / 2;
                    return <View key={index} style={[styles.noiseDot, { left: 52 + Math.cos(angle) * 44 - 3.5, top: 52 + Math.sin(angle) * 44 - 3.5 }]} />;
                  })}
                  <View style={styles.noiseDialCenter} />
                  <View
                    pointerEvents="none"
                    style={[styles.noiseNeedleOrbit, { transform: [{ rotate: `${noiseAmount * 360}deg` }] }]}>
                    <View style={styles.noiseNeedle} />
                  </View>
                </View>
              </GestureDetector>
              <Text style={[styles.noiseHint, { color: colors.textSecondary }]}>Drag the dial clockwise to add grain</Text>
            </View>
          </Popover.Content>
        </Popover.Portal>
      </Popover>

      <View style={[styles.bottomBar, { bottom: insets.bottom + 12 }]}>
        <Button
          variant="secondary"
          size="sm"
          isIconOnly
          accessibilityLabel="Open recent tabs"
          onPress={onOpenRecentTabs}
          style={[styles.sideButton, styles.recentTabsButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View pointerEvents="none" style={styles.tabStack}>
            {recentTabs.slice(0, 2).map((tab, index) => (
              <View key={tab.id} style={[styles.tabPreview, index === 0 ? styles.backTabPreview : styles.frontTabPreview, { borderColor: colors.surface, backgroundColor: colors.backgroundElement }]}>
                {tab.thumbnail ? <Image source={{ uri: tab.thumbnail }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <PanelsTopLeft size={13} color={colors.textSecondary} strokeWidth={2.2} />}
              </View>
            ))}
            {recentTabs.length === 0 ? <PanelsTopLeft size={19} color={colors.textSecondary} strokeWidth={2} /> : null}
          </View>
        </Button>

        <BottomSheet isOpen={isSearchSheetOpen} onOpenChange={handleSearchSheetChange}>
          <BottomSheet.Trigger asChild>
            <Button
              variant="secondary"
              size="sm"
              isIconOnly
              accessibilityLabel="New search"
              onPress={() => setIsSearchSheetOpen(true)}
              style={[styles.sideButton, styles.newTabButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Plus size={22} color={colors.text} strokeWidth={2.2} />
            </Button>
          </BottomSheet.Trigger>
          <BottomSheet.Portal>
            <BottomSheet.Overlay style={styles.sheetOverlay} />
            <BottomSheet.Content
              snapPoints={['82%']}
              enableDynamicSizing={false}
              keyboardBehavior="interactive"
              contentContainerClassName="h-full px-5 pt-[18px]"
              backgroundClassName={useBlur ? 'rounded-t-[28px] bg-transparent' : 'rounded-t-[28px]'}>
              {useBlur ? (
                <BlurView
                  blurTarget={blurTargetRef}
                  blurMethod="dimezisBlurViewSdk31Plus"
                  intensity={72}
                  tint={colorScheme === 'dark' ? 'dark' : 'light'}
                  pointerEvents="none"
                  style={StyleSheet.absoluteFill}
                />
              ) : null}
                <View style={[styles.searchField, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <TextInput
                  ref={addressInputRef}
                  value={addressDraft}
                  onChangeText={onAddressChange}
                  onFocus={onFocus}
                  onBlur={onBlur}
                  onSubmitEditing={({ nativeEvent }) => {
                    Keyboard.dismiss();
                    setIsSearchSheetOpen(false);
                    onSubmit(nativeEvent.text);
                  }}
                  placeholder="Search..."
                  placeholderTextColor={colors.textSecondary}
                  returnKeyType="go"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  accessibilityLabel="Search or enter a website address"
                  style={[styles.searchInput, { color: colors.text }]}
                />
                <SearchProviderPicker
                  providerId={providerId}
                  blurTargetRef={blurTargetRef}
                  isOpen={providerPopoverOpen}
                  onOpenChange={onProviderPopoverChange}
                  triggerRef={providerTriggerRef}
                  query={providerQuery}
                  onChoose={onChooseProvider}
                  onCancel={onCancelProviderSearch}
                  placement="bottom"
                  compact
                />
              </View>
            </BottomSheet.Content>
          </BottomSheet.Portal>
        </BottomSheet>

        <Button
          variant="secondary"
          size="sm"
          isIconOnly
          accessibilityLabel="Settings"
          onPress={() => router.push('/settings')}
          style={[styles.sideButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Settings size={23} color={colors.text} strokeWidth={1.7} />
        </Button>
      </View>

    </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  homeScreen: { flex: 1, overflow: 'hidden', backgroundColor: '#F7F7F2' },
  popoverAnchor: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  pickerPanel: { padding: 18, borderRadius: 18, backgroundColor: '#F4F3F0', borderWidth: 1, borderColor: 'rgba(35, 37, 42, 0.12)' },
  pickerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 21 },
  pickerTitle: { fontSize: 21, fontWeight: '700' },
  pickerSubtitle: { marginTop: 3, fontSize: 13 },
  closeButton: { width: 38, height: 38, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19, backgroundColor: '#E8E7E3' },
  modePicker: { flexDirection: 'row', gap: 5, padding: 4, borderRadius: 16 },
  modeButton: { flex: 1, minHeight: 40, justifyContent: 'center', borderRadius: 12 },
  sectionLabel: { fontSize: 14, fontWeight: '600' },
  palette: { alignItems: 'center', gap: 9, paddingVertical: 16 },
  swatchRing: { width: 38, height: 38, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19, borderWidth: 2, borderColor: 'transparent' },
  swatchRingSelected: { borderColor: '#FFFFFF', shadowColor: '#303238', shadowOpacity: 0.22, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
  swatch: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(30, 32, 36, 0.12)' },
  noiseSection: { minHeight: 138, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 1 },
  noiseCopy: { alignSelf: 'flex-start', paddingTop: 12 },
  noiseValue: { marginTop: 5, fontSize: 13, fontVariant: ['tabular-nums'] },
  noiseDial: { width: 112, height: 112, alignItems: 'center', justifyContent: 'center' },
  noiseDot: { position: 'absolute', width: 7, height: 7, borderRadius: 4, backgroundColor: '#BEC0C3' },
  noiseDialCenter: { width: 68, height: 68, borderRadius: 34, borderWidth: 1.5, borderColor: '#C8C9CC' },
  noiseNeedleOrbit: { position: 'absolute', left: 56, top: 56, width: 0, height: 0 },
  noiseNeedle: { position: 'absolute', left: -2.5, top: -51, width: 5, height: 18, borderRadius: 3, backgroundColor: '#FFFFFF' },
  noiseHint: { position: 'absolute', left: 0, bottom: 1, fontSize: 12 },
  bottomBar: { position: 'absolute', left: 12, right: 12, height: 88, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sideButton: { width: 56, height: 56, minHeight: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 28, borderWidth: 1, shadowOpacity: 0, elevation: 0 },
  recentTabsButton: { overflow: 'hidden' },
  tabStack: { width: 50, height: 58, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  tabPreview: { position: 'absolute', width: 34, height: 46, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderRadius: 9 },
  backTabPreview: { left: 7, top: 5, transform: [{ rotate: '9deg' }] },
  frontTabPreview: { left: 12, top: 10, transform: [{ rotate: '-7deg' }] },
  newTabButton: { width: 58, height: 70, minHeight: 70, borderRadius: 29 },
  pressed: { opacity: 0.65 },
  sheetOverlay: { backgroundColor: 'rgba(37, 34, 47, 0.58)' },
  searchField: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, borderRadius: 34, borderWidth: 1 },
  searchInput: { flex: 1, minWidth: 0, paddingVertical: 10, fontSize: 20, fontWeight: '400' },
});