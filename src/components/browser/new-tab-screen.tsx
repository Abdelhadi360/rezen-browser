import { router } from 'expo-router';
import { Button } from 'heroui-native';
import { Archive, Plus, Settings } from 'lucide-react-native';
import type { ComponentRef } from 'react';
import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { appThemeDetailColor, AppThemeTint, Colors, resolveAppThemeTint, tintThemeColor } from '../../constants/theme';
import { useSheetAppearance } from '../../hooks/sheet-appearance';
import { AppThemeGrain } from './app-theme-grain';
import { NewTabBackground } from './new-tab-background';
import { NewTabSearchSheet } from './new-tab-search-sheet';
import { SearchHistorySheet } from './search-history-sheet';
import type { SearchProvider, SearchProviderId } from './search-provider-picker';

type NewTabScreenProps = {
  blurTargetRef: React.RefObject<ComponentRef<typeof View> | null>;
  bottomBarEntryKey: number;
  searchHistory: string[];
  onSelectHistory: (url: string) => void;
  onDeleteHistory: (url: string) => void;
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
  blurTargetRef,
  bottomBarEntryKey,
  searchHistory,
  onSelectHistory,
  onDeleteHistory,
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
  const { colorScheme, appThemeColor, appGrainAmount } = useSheetAppearance();
  const baseColors = Colors[colorScheme];
  const appTint = resolveAppThemeTint(appThemeColor, colorScheme);
  const colors = {
    ...baseColors,
    surface: tintThemeColor(baseColors.surface, appTint, AppThemeTint.surface),
    backgroundElement: tintThemeColor(baseColors.backgroundElement, appTint, AppThemeTint.selected),
    icon: appThemeDetailColor(baseColors.text, appThemeColor, colorScheme),
    border: appThemeColor ? appThemeDetailColor(baseColors.text, appThemeColor, colorScheme) : baseColors.border,
  };
  const [isSearchSheetOpen, setIsSearchSheetOpen] = useState(false);
  const [isHistorySheetOpen, setIsHistorySheetOpen] = useState(false);
  const sideButtonProgress = useSharedValue(bottomBarEntryKey > 0 ? 0 : 1);
  const sideButtonMotion = useAnimatedStyle(() => ({
    opacity: sideButtonProgress.value,
    transform: [{ translateY: (1 - sideButtonProgress.value) * 56 }],
  }));

  useEffect(() => {
    if (bottomBarEntryKey === 0) return;
    // eslint-disable-next-line react-hooks/immutability
    sideButtonProgress.value = 0;
    sideButtonProgress.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) });
  }, [bottomBarEntryKey, sideButtonProgress]);

  return (
    <NewTabBackground motionStyle={undefined} blurTargetRef={blurTargetRef}>
      <View style={[styles.bottomBar, { bottom: insets.bottom }]}>
        <Animated.View
          style={[styles.sideButtonSlot, styles.recentTabsButton, sideButtonMotion]}>
          <Button
            variant="secondary"
            size="sm"
            isIconOnly
            accessibilityLabel="Open search history"
            onPress={() => setIsHistorySheetOpen(true)}
            style={[styles.sideButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <AppThemeGrain amount={appGrainAmount} />
            <View pointerEvents="none" style={styles.centeredButtonIcon}>
              <Archive size={21} color={colors.icon} strokeWidth={2} />
            </View>
          </Button>
        </Animated.View>

        <Button
          variant="secondary"
          size="sm"
          accessibilityLabel="New search"
          onPress={() => setIsSearchSheetOpen(true)}
          style={[styles.sideButton, styles.newTabButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <AppThemeGrain amount={appGrainAmount} />
          <View style={styles.centeredButtonIcon}>
            <Plus size={22} color={colors.icon} strokeWidth={2.2} />
          </View>
        </Button>
        <SearchHistorySheet
          isOpen={isHistorySheetOpen}
          onOpenChange={setIsHistorySheetOpen}
          blurTargetRef={blurTargetRef}
          urls={searchHistory}
          onSelect={onSelectHistory}
          onDelete={onDeleteHistory}
        />
        <NewTabSearchSheet
          isOpen={isSearchSheetOpen}
          onOpenChange={setIsSearchSheetOpen}
          blurTargetRef={blurTargetRef}
          addressDraft={addressDraft}
          onAddressChange={onAddressChange}
          onSubmit={onSubmit}
          onFocus={onFocus}
          onBlur={onBlur}
          addressInputRef={addressInputRef}
          providerId={providerId}
          providerPopoverOpen={providerPopoverOpen}
          onProviderPopoverChange={onProviderPopoverChange}
          providerTriggerRef={providerTriggerRef}
          providerQuery={providerQuery}
          onChooseProvider={onChooseProvider}
          onCancelProviderSearch={onCancelProviderSearch}
        />

        <Animated.View
          style={[styles.sideButtonSlot, styles.settingsButton, sideButtonMotion]}>
          <Button
            variant="secondary"
            size="sm"
            isIconOnly
            accessibilityLabel="Settings"
            onPress={() => router.push('/settings')}
            style={[styles.sideButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <AppThemeGrain amount={appGrainAmount} />
            <View style={styles.centeredButtonIcon}>
              <Settings size={23} color={colors.icon} strokeWidth={1.7} />
            </View>
          </Button>
        </Animated.View>
      </View>
    </NewTabBackground>
  );
}

const styles = StyleSheet.create({
  bottomBar: { position: 'absolute', left: 20, right: 20, height: 88, alignItems: 'center', justifyContent: 'center' },
  sideButtonSlot: { position: 'absolute', top: 20 },
  sideButton: { width: 48, height: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 0, borderRadius: 24, borderWidth: 1, overflow: 'hidden', shadowOpacity: 0, elevation: 0 },
  settingsButton: { right: 0 },
  centeredButtonIcon: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  recentTabsButton: { left: 0 },
  newTabButton: { position: 'absolute', alignSelf: 'center', width: 76, height: 48, minHeight: 48, borderRadius: 24, overflow: 'hidden' },
});