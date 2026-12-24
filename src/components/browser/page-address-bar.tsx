import { Canvas, Fill } from '@shopify/react-native-skia';
import { BlurView } from 'expo-blur';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { BottomSheet, Button, Switch } from 'heroui-native';
import { ChevronLeft, Copy, ExternalLink, Minus, Monitor, PanelsTopLeft, Plus, Settings2 } from 'lucide-react-native';
import type { ComponentRef, RefObject } from 'react';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, SlideInRight, SlideOutRight, useSharedValue, type SharedValue } from 'react-native-reanimated';

import { appThemeDetailColor, Colors, type ThemeColors } from '../../constants/theme';
import { useSheetAppearance } from '../../hooks/sheet-appearance';
import { AppThemeGrain } from './app-theme-grain';
import { BrowserGlyph } from './browser-icons';
import { WebsiteColorControls, type WebsiteColorTarget } from './page-color-controls';
import SquircleSurface from './squircle-surface';
import type { BrowserTab } from './types';

type PageAddressBarProps = {
  tab: BrowserTab;
  isCompact?: boolean;
  isOrb?: boolean;
  orbX: SharedValue<number>;
  orbY: SharedValue<number>;
  screenWidth: number;
  screenHeight: number;
  onOrbPositionChange: (x: number, y: number) => void;
  addressValue: string;
  isEditing: boolean;
  isLoading: boolean;
  toolbarTextColor: string;
  pageBarColor: string;
  canGoBack: boolean;
  canGoForward: boolean;
  pageZoom: number;
  isDesktopSite: boolean;
  onZoomChange: (zoom: number) => void;
  onDesktopChange: (desktop: boolean) => void;
  recentTabs: BrowserTab[];
  onOpenRecentTabs: () => void;
  blurTargetRef: RefObject<ComponentRef<typeof View> | null>;
  overflowOpen: boolean;
  colorTarget: WebsiteColorTarget;
  colorValue: string;
  addressInputRef: React.RefObject<ComponentRef<typeof TextInput> | null>;
  onAddressChange: (value: string) => void;
  onFocus: () => void;
  onBlur: () => void;
  onSubmit: (value: string) => void;
  onOverflowChange: (isOpen: boolean) => void;
  onGoBack: () => void;
  onGoForward: () => void;
  onRefresh: () => void;
  onColorTargetChange: (target: WebsiteColorTarget) => void;
  onColorChange: (color: string) => void;
  onColorReset: () => void;
  onCollapse?: () => void;
  onExpand?: () => void;
};

export function PageAddressBar({
  tab,
  isCompact = false,
  isOrb = false,
  orbX,
  orbY,
  screenWidth,
  screenHeight,
  onOrbPositionChange,
  addressValue,
  isEditing,
  isLoading,
  toolbarTextColor,
  pageBarColor,
  canGoBack,
  canGoForward,
  pageZoom,
  isDesktopSite,
  onZoomChange,
  onDesktopChange,
  recentTabs,
  onOpenRecentTabs,
  blurTargetRef,
  overflowOpen,
  colorTarget,
  colorValue,
  addressInputRef,
  onAddressChange,
  onFocus,
  onBlur,
  onSubmit,
  onOverflowChange,
  onGoBack,
  onGoForward,
  onRefresh,
  onColorTargetChange,
  onColorChange,
  onColorReset,
  onCollapse,
  onExpand,
}: PageAddressBarProps) {
  const { appearance, colorScheme, appThemeColor, appGrainAmount } = useSheetAppearance();
  const baseColors = Colors[colorScheme];
  const colors = {
    ...baseColors,
    text: appThemeDetailColor(baseColors.text, appThemeColor, colorScheme),
  };
  const useBlur = appearance === 'blur';
  const dragStartX = useSharedValue(0);
  const dragStartY = useSharedValue(0);

  const orbGesture = Gesture.Pan()
    .minDistance(8)
    .onStart(() => {
      // eslint-disable-next-line react-hooks/immutability
      dragStartX.value = orbX.value;
      // eslint-disable-next-line react-hooks/immutability
      dragStartY.value = orbY.value;
    })
    .onUpdate((event) => {
      // eslint-disable-next-line react-hooks/immutability
      orbX.value = Math.max(0, Math.min(screenWidth - 46, dragStartX.value + event.translationX));
      // eslint-disable-next-line react-hooks/immutability
      orbY.value = Math.max(0, Math.min(screenHeight - 46, dragStartY.value + event.translationY));
    })
    .onEnd(() => {
      const diameter = 46;
      const edgeDistances = [
        { edge: 'left', distance: orbX.value },
        { edge: 'right', distance: screenWidth - diameter - orbX.value },
        { edge: 'top', distance: orbY.value },
        { edge: 'bottom', distance: screenHeight - diameter - orbY.value },
      ];
      const nearestEdge = edgeDistances.reduce((nearest, current) => current.distance < nearest.distance ? current : nearest).edge;
      if (nearestEdge === 'left') {
        // eslint-disable-next-line react-hooks/immutability
        orbX.value = 0;
      }
      if (nearestEdge === 'right') {
        orbX.value = screenWidth - diameter;
      }
      if (nearestEdge === 'top') {
        // eslint-disable-next-line react-hooks/immutability
        orbY.value = 0;
      }
      if (nearestEdge === 'bottom') {
        orbY.value = screenHeight - diameter;
      }
      runOnJS(onOrbPositionChange)(orbX.value, orbY.value);
    });

  if (isOrb) {
    return (
      <GestureDetector gesture={orbGesture}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Expand address bar"
          onPress={onExpand}
          style={styles.orbTrigger}>
          <BrowserGlyph name="chevron-right" size={17} color={toolbarTextColor} />
        </Pressable>
      </GestureDetector>
    );
  }

  if (isCompact) {
    const domain = tab.url?.replace(/^https?:\/\//i, '').replace(/^www\./i, '').split(/[/?#]/)[0] || 'New tab';
    return (
      <View style={styles.compactAddress}>
        <Canvas opaque={false} android={{ surfaceType: 'TextureView' }} pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Fill color={pageBarColor} />
        </Canvas>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Expand address bar"
          onPress={onExpand}
          style={({ pressed }) => [styles.compactBody, pressed && styles.compactPressed]}>
          <Text numberOfLines={1} style={[styles.compactDomain, { color: toolbarTextColor }]}>{domain}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Move address bar to the screen edge"
          onPress={onCollapse}
          hitSlop={6}
          style={({ pressed }) => [styles.compactTrigger, pressed && styles.compactPressed]}>
          <BrowserGlyph name="chevron-right" size={17} color={toolbarTextColor} />
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.address, { backgroundColor: pageBarColor }]}>
      {isLoading ? <ActivityIndicator size="small" color={toolbarTextColor} /> : null}
      <TextInput
        ref={addressInputRef}
        value={isEditing ? addressValue : tab.url ?? ''}
        onChangeText={onAddressChange}
        onFocus={onFocus}
        onBlur={onBlur}
        onSubmitEditing={({ nativeEvent }) => onSubmit(nativeEvent.text)}
        placeholder="Search or enter an address"
        placeholderTextColor={colors.textSecondary}
        returnKeyType="go"
        autoCapitalize="none"
        autoCorrect={false}
        selectTextOnFocus
        keyboardType="url"
        style={[styles.addressInput, { color: toolbarTextColor }]}
        accessibilityLabel="Website address"
      />
      <Button variant="secondary" size="sm" isIconOnly accessibilityLabel="Open recent tabs" onPress={onOpenRecentTabs} style={[styles.recentTabsButton, { backgroundColor: colors.surface }]}>
        <AppThemeGrain amount={appGrainAmount} />
        <View pointerEvents="none" style={styles.addressTabStack}>
          {recentTabs.slice(0, 2).map((tab, index) => (
            <View key={tab.id} style={[styles.addressTabPreview, index === 0 ? styles.addressBackTab : styles.addressFrontTab, { borderColor: colors.surface, backgroundColor: colors.backgroundElement }]}>
              {tab.thumbnail ? <Image source={{ uri: tab.thumbnail }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <PanelsTopLeft size={10} color={colors.textSecondary} strokeWidth={2.2} />}
            </View>
          ))}
          {recentTabs.length === 0 ? <PanelsTopLeft size={16} color={colors.textSecondary} strokeWidth={2} /> : null}
        </View>
      </Button>
      <BottomSheet isOpen={overflowOpen} onOpenChange={onOverflowChange}>
        <BottomSheet.Trigger asChild>
          <Button variant="ghost" size="sm" isIconOnly accessibilityLabel="More browser actions" accessibilityState={{ expanded: overflowOpen }} style={styles.overflowTrigger}>
            <BrowserGlyph name="ellipsis" size={20} color={toolbarTextColor} />
          </Button>
        </BottomSheet.Trigger>
        <BottomSheet.Portal>
          <BottomSheet.Overlay variant="blur" blurViewProps={{ blurTarget: blurTargetRef, blurMethod: 'dimezisBlurViewSdk31Plus', intensity: 36, tint: colorScheme === 'dark' ? 'dark' : 'light' } as never} />
          <BottomSheet.Content snapPoints={['82%']} enableDynamicSizing={false} contentContainerClassName="h-full px-5 pt-3" backgroundClassName={useBlur ? 'rounded-t-[28px] bg-transparent' : 'rounded-t-[28px]'}>
            {useBlur ? <BlurView blurTarget={Platform.OS === 'android' ? blurTargetRef : undefined} blurMethod={Platform.OS === 'android' ? 'dimezisBlurViewSdk31Plus' : undefined} intensity={72} tint={colorScheme === 'dark' ? 'dark' : 'light'} pointerEvents="none" style={[StyleSheet.absoluteFill, styles.sheetBlur]} /> : null}
            <BrowserOverflowSheet
              addressValue={tab.url ?? ''}
              tabTitle={tab.title}
              pageZoom={pageZoom}
              isDesktopSite={isDesktopSite}
              colors={colors}
              colorScheme={colorScheme}
              canGoBack={canGoBack}
              canGoForward={canGoForward}
              onGoBack={onGoBack}
              onGoForward={onGoForward}
              onRefresh={onRefresh}
              onZoomChange={onZoomChange}
              onDesktopChange={onDesktopChange}
              colorTarget={colorTarget}
              colorValue={colorValue}
              onColorTargetChange={onColorTargetChange}
              onColorChange={onColorChange}
              onColorReset={onColorReset}
            />
          </BottomSheet.Content>
        </BottomSheet.Portal>
      </BottomSheet>
    </View>
  );
}


function BrowserOverflowSheet({
  addressValue, tabTitle, pageZoom, isDesktopSite, colors, colorScheme, canGoBack, canGoForward,
  onGoBack, onGoForward, onRefresh, onZoomChange, onDesktopChange,
  colorTarget, colorValue, onColorTargetChange, onColorChange, onColorReset,
}: {
  addressValue: string; tabTitle: string; pageZoom: number; isDesktopSite: boolean;
  colors: ThemeColors; colorScheme: 'light' | 'dark'; canGoBack: boolean; canGoForward: boolean;
  onGoBack: () => void; onGoForward: () => void; onRefresh: () => void;
  onZoomChange: (zoom: number) => void; onDesktopChange: (desktop: boolean) => void;
  colorTarget: WebsiteColorTarget; colorValue: string;
  onColorTargetChange: (target: WebsiteColorTarget) => void; onColorChange: (color: string) => void; onColorReset: () => void;
}) {
  const [siteSettingsOpen, setSiteSettingsOpen] = useState(false);
  const zoomPercent = Math.round(pageZoom * 100);
  return (
    <View style={styles.sheetContent}>
      <View style={styles.sheetHeader}>
        <View style={styles.sheetTitleBlock}>
          <Text numberOfLines={1} style={[styles.sheetTitle, { color: colors.text }]}>{tabTitle}</Text>
          <Text numberOfLines={1} style={[styles.sheetAddress, { color: colors.textSecondary }]}>{addressValue}</Text>
        </View>
        <Button variant="secondary" size="sm" isIconOnly accessibilityLabel="Copy link" onPress={() => void Clipboard.setStringAsync(addressValue)} style={styles.headerIcon}>
          <Copy size={18} color={colors.text} />
        </Button>
      </View>

      <View style={styles.overflowActions}>
        <Button variant="secondary" size="sm" isIconOnly accessibilityLabel="Go back" isDisabled={!canGoBack} onPress={onGoBack} style={styles.popoverAction}><BrowserGlyph name="chevron-left" size={17} color={colors.text} /></Button>
        <Button variant="secondary" size="sm" isIconOnly accessibilityLabel="Go forward" isDisabled={!canGoForward} onPress={onGoForward} style={styles.popoverAction}><BrowserGlyph name="chevron-right" size={17} color={colors.text} /></Button>
        <Button variant="secondary" size="sm" isIconOnly accessibilityLabel="Refresh page" onPress={onRefresh} style={styles.popoverAction}><BrowserGlyph name="rotate-cw" size={17} color={colors.text} /></Button>
      </View>

      <View style={[styles.actionRow, { backgroundColor: colors.backgroundElement }]}>
        <View style={styles.actionLabel}><Monitor size={19} color={colors.text} /><Text style={[styles.actionText, { color: colors.text }]}>Desktop site</Text></View>
        <Switch isSelected={isDesktopSite} onSelectedChange={onDesktopChange} />
      </View>

      <View style={[styles.actionRow, { backgroundColor: colors.backgroundElement }]}>
        <View style={styles.actionLabel}><Text style={[styles.actionText, { color: colors.text }]}>Page zoom</Text></View>
        <View style={styles.zoomControls}>
          <Button variant="secondary" size="sm" isIconOnly accessibilityLabel="Decrease page zoom" isDisabled={pageZoom <= 0.5} onPress={() => onZoomChange(Math.max(0.5, pageZoom - 0.1))} style={styles.zoomAction}><Minus size={17} color={colors.text} /></Button>
          <Text style={[styles.zoomValue, { color: colors.text }]}>{zoomPercent}%</Text>
          <Button variant="secondary" size="sm" isIconOnly accessibilityLabel="Increase page zoom" isDisabled={pageZoom >= 2} onPress={() => onZoomChange(Math.min(2, pageZoom + 0.1))} style={styles.zoomAction}><Plus size={17} color={colors.text} /></Button>
        </View>
      </View>

      <Button variant="secondary" size="sm" onPress={() => setSiteSettingsOpen(true)} style={styles.sheetActionButton}><Settings2 size={18} color={colors.text} /><Button.Label>Site settings</Button.Label></Button>
      <Button variant="secondary" size="sm" onPress={() => void Linking.openURL(addressValue)} style={styles.sheetActionButton}><ExternalLink size={18} color={colors.text} /><Button.Label>Open in default browser</Button.Label></Button>

      {siteSettingsOpen ? (
        <Animated.View entering={SlideInRight.duration(220)} exiting={SlideOutRight.duration(180)} style={[styles.nestedPanel, { backgroundColor: colorScheme === 'dark' ? '#191B1E' : '#FFFFFF' }]}>
          <View style={styles.nestedHeader}>
            <Button variant="secondary" size="sm" isIconOnly accessibilityLabel="Back to page actions" onPress={() => setSiteSettingsOpen(false)} style={styles.backButton}><ChevronLeft size={21} color={colors.text} /></Button>
            <Text style={[styles.nestedTitle, { color: colors.text }]}>Site settings</Text>
          </View>
          <SquircleSurface cornerSmoothing={0.82} style={[styles.colorControlsSurface, { backgroundColor: colors.backgroundElement }]}>
            <WebsiteColorControls target={colorTarget} color={colorValue} translucent={false} onTargetChange={onColorTargetChange} onColorChange={onColorChange} onReset={onColorReset} />
          </SquircleSurface>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  recentTabsButton: { width: 38, height: 38, minHeight: 38, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 0, borderRadius: 19, borderWidth: 0, overflow: 'hidden', shadowOpacity: 0, elevation: 0 },
  addressTabStack: { width: 38, height: 42, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  addressTabPreview: { position: 'absolute', width: 24, height: 32, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderRadius: 7 },
  addressBackTab: { left: 5, top: 4, transform: [{ rotate: '9deg' }] },
  addressFrontTab: { left: 9, top: 7, transform: [{ rotate: '-7deg' }] },

  address: { flex: 1, minWidth: 0, height: 44, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 10, borderRadius: 24, backgroundColor: '#F3F4F5' },
  compactAddress: { flex: 1, minWidth: 0, height: '100%', flexDirection: 'row', alignItems: 'center', gap: 0, paddingHorizontal: 0, overflow: 'hidden', borderRadius: 26 },
  compactBody: { flex: 1, minWidth: 0, height: '100%', justifyContent: 'center', paddingLeft: 12, paddingRight: 3 },
  compactDomain: { flexShrink: 1, fontSize: 13, fontWeight: '600' },
  compactTrigger: { width: 40, height: '100%', alignItems: 'center', justifyContent: 'center' },
  compactPressed: { opacity: 0.62 },
  orbTrigger: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 23 },
  addressInput: { flex: 1, paddingVertical: 8, color: '#292D31', fontSize: 13 },
  overflowTrigger: { width: 28, height: 36, alignItems: 'center', justifyContent: 'center' },
  sheetTitleBlock: { flex: 1, minWidth: 0 },
  sheetAddress: { marginTop: 2, fontSize: 12 },
  headerIcon: { width: 36, height: 36, minHeight: 36, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 0, borderRadius: 18 },
  actionRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, borderRadius: 16 },
  actionLabel: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  actionText: { fontSize: 14, fontWeight: '600' },
  zoomControls: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  zoomValue: { minWidth: 48, textAlign: 'center', fontSize: 13, fontWeight: '700' },
  sheetActionButton: { height: 44, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 10, paddingHorizontal: 14, borderRadius: 12 },
  zoomAction: { width: 40, height: 40, minHeight: 40, paddingHorizontal: 0, borderRadius: 12 },
  nestedPanel: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 20, paddingHorizontal: 20, paddingTop: 12 },
  nestedHeader: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  backButton: { width: 40, height: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 0, borderRadius: 20 },
  nestedTitle: { fontSize: 18, fontWeight: '700' },
  sheetContent: { flex: 1, paddingHorizontal: 22, paddingTop: 12, paddingBottom: 28, gap: 14 },
  sheetBlur: { top: -36, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
  sheetHeader: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sheetTitle: { fontSize: 18, fontWeight: '700' },
  overflowActions: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  popoverAction: { flex: 1, height: 44, minHeight: 44, borderRadius: 12 },
  popoverDivider: { height: 1, marginVertical: 11, backgroundColor: '#E7E9EA' },
  colorControlsSurface: { padding: 14, borderRadius: 22, overflow: 'hidden' },
});
