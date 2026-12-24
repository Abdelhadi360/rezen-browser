import { BlurView } from 'expo-blur';
import { BottomSheet } from 'heroui-native';
import { useEffect, type ComponentRef, type RefObject } from 'react';
import { Keyboard, StyleSheet, TextInput, View } from 'react-native';

import { AppThemeTint, Colors, resolveAppThemeTint, tintThemeColor } from '../../constants/theme';
import { useSheetAppearance } from '../../hooks/sheet-appearance';
import { SearchProviderPicker, type SearchProvider, type SearchProviderId } from './search-provider-picker';

type NewTabSearchSheetProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  blurTargetRef: RefObject<ComponentRef<typeof View> | null>;
  addressDraft: string;
  onAddressChange: (value: string) => void;
  onSubmit: (value: string) => void;
  onFocus: () => void;
  onBlur: () => void;
  addressInputRef: RefObject<ComponentRef<typeof TextInput> | null>;
  providerId: SearchProviderId | null;
  providerPopoverOpen: boolean;
  onProviderPopoverChange: (isOpen: boolean) => void;
  providerTriggerRef: RefObject<import('heroui-native').PopoverTriggerRef | null>;
  providerQuery: string;
  onChooseProvider: (provider: SearchProvider) => void;
  onCancelProviderSearch: () => void;
};

export function NewTabSearchSheet({
  isOpen,
  onOpenChange,
  blurTargetRef,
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
}: NewTabSearchSheetProps) {
  const { appearance, colorScheme, appThemeColor } = useSheetAppearance();
  const baseColors = Colors[colorScheme];
  const appTint = resolveAppThemeTint(appThemeColor, colorScheme);
  const colors = {
    ...baseColors,
    surface: tintThemeColor(baseColors.surface, appTint, AppThemeTint.surface),
  };
  const useBlur = appearance === 'blur';

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => addressInputRef.current?.focus(), 240);
    return () => clearTimeout(timer);
  }, [addressInputRef, isOpen]);

  return (
    <BottomSheet isOpen={isOpen} onOpenChange={(nextOpen) => {
      onOpenChange(nextOpen);
      if (!nextOpen) {
        Keyboard.dismiss();
        addressInputRef.current?.blur();
      }
    }}>
      <BottomSheet.Portal>
        <BottomSheet.Overlay />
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
              style={[StyleSheet.absoluteFill, styles.sheetBlur]}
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
                onOpenChange(false);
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
  );
}

const styles = StyleSheet.create({
  sheetBlur: { top: -36, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
  searchField: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, borderRadius: 34, borderWidth: 1 },
  searchInput: { flex: 1, minWidth: 0, paddingVertical: 10, fontSize: 20, fontWeight: '400' },
});
