import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { BottomSheet, Button } from 'heroui-native';
import { PanelsTopLeft, Plus, Settings } from 'lucide-react-native';
import type { ComponentProps, ComponentRef } from 'react';
import { useEffect, useState } from 'react';
import { Keyboard, StyleSheet, TextInput, View } from 'react-native';
import type { GestureType } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, resolveAppThemeTint, tintThemeColor } from '../../constants/theme';
import { useSheetAppearance } from '../../hooks/sheet-appearance';
import { AppThemeGrain } from './app-theme-grain';
import { NewTabBackground } from './new-tab-background';
import type { SearchProviderId } from './search-provider-picker';
import { SearchProviderPicker, type SearchProvider } from './search-provider-picker';
import type { BrowserTab } from './types';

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
  const { appearance, colorScheme, appThemeColor, appGrainAmount } = useSheetAppearance();
  const baseColors = Colors[colorScheme];
  const appTint = resolveAppThemeTint(appThemeColor, colorScheme);
  const colors = {
    ...baseColors,
    surface: tintThemeColor(baseColors.surface, appTint, 0.3),
    backgroundElement: tintThemeColor(baseColors.backgroundElement, appTint, 0.34),
  };
  const useBlur = appearance === 'blur';
  const [isSearchSheetOpen, setIsSearchSheetOpen] = useState(false);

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
    <NewTabBackground motionStyle={motionStyle} homePinchGesture={homePinchGesture} blurTargetRef={blurTargetRef}>
      <View style={[styles.bottomBar, { bottom: insets.bottom }]}>
        <Button
          variant="secondary"
          size="sm"
          isIconOnly
          accessibilityLabel="Open recent tabs"
          onPress={onOpenRecentTabs}
          style={[styles.sideButton, styles.recentTabsButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <AppThemeGrain amount={appGrainAmount} />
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
              accessibilityLabel="New search"
              onPress={() => setIsSearchSheetOpen(true)}
              style={[styles.sideButton, styles.newTabButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <AppThemeGrain amount={appGrainAmount} />
              <View style={styles.centeredButtonIcon}>
                <Plus size={22} color={colors.text} strokeWidth={2.2} />
              </View>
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
          <AppThemeGrain amount={appGrainAmount} />
          <View style={styles.centeredButtonIcon}>
            <Settings size={23} color={colors.text} strokeWidth={1.7} />
          </View>
        </Button>
      </View>
    </NewTabBackground>
  );
}

const styles = StyleSheet.create({
  bottomBar: { position: 'absolute', left: 20, right: 20, height: 88, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sideButton: { width: 48, height: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 0, borderRadius: 24, borderWidth: 1, overflow: 'hidden', shadowOpacity: 0, elevation: 0 },
  centeredButtonIcon: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  recentTabsButton: { overflow: 'hidden' },
  tabStack: { width: 50, height: 58, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  tabPreview: { position: 'absolute', width: 34, height: 46, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderRadius: 9 },
  backTabPreview: { left: 7, top: 5, transform: [{ rotate: '9deg' }] },
  frontTabPreview: { left: 12, top: 10, transform: [{ rotate: '-7deg' }] },
  newTabButton: { width: 76, height: 48, minHeight: 48, borderRadius: 24, overflow: 'hidden' },
  sheetOverlay: { backgroundColor: 'rgba(37, 34, 47, 0.58)' },
  searchField: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, borderRadius: 34, borderWidth: 1 },
  searchInput: { flex: 1, minWidth: 0, paddingVertical: 10, fontSize: 20, fontWeight: '400' },
});