import { Image } from 'expo-image';
import { BottomSheet } from 'heroui-native';
import { Globe2 } from 'lucide-react-native';
import { useState, type ComponentRef, type RefObject } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { LinearTransition, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { BlurView } from 'expo-blur';
import { Colors } from '../../constants/theme';
import { useSheetAppearance } from '../../hooks/sheet-appearance';

type SearchHistorySheetProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  blurTargetRef: RefObject<ComponentRef<typeof View> | null>;
  urls: string[];
  onSelect: (url: string) => void;
  onDelete: (url: string) => void;
};

type SearchHistoryColors = Record<keyof typeof Colors.light, string>;

export function SearchHistorySheet({ isOpen, onOpenChange, blurTargetRef, urls, onSelect, onDelete }: SearchHistorySheetProps) {
  const { appearance, colorScheme } = useSheetAppearance();
  const colors = Colors[colorScheme];
  const useBlur = appearance === 'blur';

  return (
    <BottomSheet isOpen={isOpen} onOpenChange={onOpenChange}>
      <BottomSheet.Portal>
        <BottomSheet.Overlay />
        <BottomSheet.Content
          snapPoints={['72%', '90%']}
          enableDynamicSizing={false}
          contentContainerClassName="h-full pt-4"
          backgroundClassName={useBlur ? 'rounded-t-[28px] bg-transparent' : 'rounded-t-[28px]'}>
          {useBlur ? (
            <BlurView
              blurTarget={Platform.OS === 'android' ? blurTargetRef : undefined}
              blurMethod={Platform.OS === 'android' ? 'dimezisBlurViewSdk31Plus' : undefined}
              intensity={72}
              tint={colorScheme === 'dark' ? 'dark' : 'light'}
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, styles.sheetBlur]}
            />
          ) : null}
          <View style={styles.content}>
            <View style={styles.header}>
              <BottomSheet.Title style={[styles.title, { color: colors.text }]}>Search history</BottomSheet.Title>
            </View>
            {urls.length > 0 ? (
              <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
                {urls.map((url) => (
                  <SearchHistoryRow
                    key={url}
                    url={url}
                    colors={colors}
                    onSelect={() => {
                      onOpenChange(false);
                      onSelect(url);
                    }}
                    onDelete={onDelete}
                  />
                ))}
              </ScrollView>
            ) : (
              <View style={styles.emptyState}>
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No search history yet</Text>
              </View>
            )}
          </View>
        </BottomSheet.Content>
      </BottomSheet.Portal>
    </BottomSheet>
  );
}

function SearchHistoryRow({
  url,
  colors,
  onSelect,
  onDelete,
}: {
  url: string;
  colors: SearchHistoryColors;
  onSelect: () => void;
  onDelete: (url: string) => void;
}) {
  const { width } = useWindowDimensions();
  const [hasFavicon, setHasFavicon] = useState(true);
  const translateX = useSharedValue(0);
  const opacity = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: translateX.value }],
  }));
  const origin = url.match(/^https?:\/\/[^/]+/i)?.[0];
  const panToDelete = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-14, 14])
    .onUpdate((event) => {
      // eslint-disable-next-line react-hooks/immutability
      translateX.value = event.translationX;
      // eslint-disable-next-line react-hooks/immutability
      opacity.value = Math.max(0.35, 1 - Math.abs(event.translationX) / width);
    })
    .onEnd((event) => {
      const shouldDelete = Math.abs(event.translationX) > 84 || Math.abs(event.velocityX) > 720;
      if (shouldDelete) {
        const direction = event.translationX === 0 ? Math.sign(event.velocityX) : Math.sign(event.translationX);
        // eslint-disable-next-line react-hooks/immutability
        translateX.value = withTiming(direction * width, { duration: 180 }, (finished) => {
          if (finished) runOnJS(onDelete)(url);
        });
        // eslint-disable-next-line react-hooks/immutability
        opacity.value = withTiming(0, { duration: 160 });
      } else {
        translateX.value = withTiming(0, { duration: 160 });
        opacity.value = withTiming(1, { duration: 160 });
      }
    });

  return (
    <GestureDetector gesture={panToDelete}>
      <Animated.View layout={LinearTransition.duration(180)} style={[styles.rowContainer, animatedStyle]}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Open ${url}`} onPress={onSelect} style={styles.row}>
          <View style={styles.favicon}>
            {origin && hasFavicon ? (
              <Image source={{ uri: `${origin}/favicon.ico` }} style={styles.faviconImage} contentFit="contain" onError={() => setHasFavicon(false)} />
            ) : (
              <Globe2 size={19} color={colors.textSecondary} strokeWidth={1.8} />
            )}
          </View>
          <Text numberOfLines={1} ellipsizeMode="middle" style={[styles.url, { color: colors.text }]}>{url}</Text>
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  sheetBlur: { top: -36, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
  content: { flex: 1, gap: 14 },
  header: { minHeight: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20 },
  title: { fontSize: 20, fontWeight: '700' },
  list: { paddingBottom: 24 },
  rowContainer: { overflow: 'visible' },
  row: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 14 },
  favicon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  faviconImage: { width: 24, height: 24 },
  url: { flex: 1, minWidth: 0, fontSize: 14 },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 14 },
});
