import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Button } from 'heroui-native';
import { PanelsTopLeft, Plus, Settings } from 'lucide-react-native';
import type { ComponentProps, ComponentRef } from 'react';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, resolveAppThemeTint, tintThemeColor } from '../../constants/theme';
import { useSheetAppearance } from '../../hooks/sheet-appearance';
import { AppThemeGrain } from './app-theme-grain';
import { NewTabBackground } from './new-tab-background';
import { NewTabSearchSheet } from './new-tab-search-sheet';
import type { SearchProvider, SearchProviderId } from './search-provider-picker';
import type { BrowserTab } from './types';

type NewTabScreenProps = {
  motionStyle: ComponentProps<typeof Animated.View>['style'];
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
  const { colorScheme, appThemeColor, appGrainAmount } = useSheetAppearance();
  const baseColors = Colors[colorScheme];
  const appTint = resolveAppThemeTint(appThemeColor, colorScheme);
  const colors = {
    ...baseColors,
    surface: tintThemeColor(baseColors.surface, appTint, 0.3),
    backgroundElement: tintThemeColor(baseColors.backgroundElement, appTint, 0.34),
  };
  const [isSearchSheetOpen, setIsSearchSheetOpen] = useState(false);

  return (
    <NewTabBackground motionStyle={motionStyle} blurTargetRef={blurTargetRef}>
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

        <Button
          variant="secondary"
          size="sm"
          isIconOnly
          accessibilityLabel="Settings"
          onPress={() => router.push('/settings')}
          style={[styles.sideButton, styles.settingsButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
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
  bottomBar: { position: 'absolute', left: 20, right: 20, height: 88, alignItems: 'center', justifyContent: 'center' },
  sideButton: { width: 48, height: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 0, borderRadius: 24, borderWidth: 1, overflow: 'hidden', shadowOpacity: 0, elevation: 0 },
  settingsButton: { position: 'absolute', right: 0 },
  centeredButtonIcon: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  recentTabsButton: { position: 'absolute', left: 0, overflow: 'hidden' },
  tabStack: { width: 50, height: 58, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  tabPreview: { position: 'absolute', width: 34, height: 46, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderRadius: 9 },
  backTabPreview: { left: 7, top: 5, transform: [{ rotate: '9deg' }] },
  frontTabPreview: { left: 12, top: 10, transform: [{ rotate: '-7deg' }] },
  newTabButton: { position: 'absolute', alignSelf: 'center', width: 76, height: 48, minHeight: 48, borderRadius: 24, overflow: 'hidden' },
});