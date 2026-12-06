import { BlurView } from 'expo-blur';
import { BottomSheet } from 'heroui-native';
import type { ComponentRef, RefObject } from 'react';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View, type TextStyle } from 'react-native';

import { Colors } from '../../constants/theme';
import { useSheetAppearance } from '../../hooks/sheet-appearance';

export type FontSelectionInfo = {
  family: string;
  weight: string;
  style: string;
  text: string;
  variants: { weight: string; style: string }[];
};

export function FontInfoSheet({
  font,
  isOpen,
  blurTargetRef,
  onOpenChange,
}: {
  font: FontSelectionInfo | null;
  isOpen: boolean;
  blurTargetRef: RefObject<ComponentRef<typeof View> | null>;
  onOpenChange: (isOpen: boolean) => void;
}) {
  const { appearance, colorScheme } = useSheetAppearance();
  const colors = Colors[colorScheme];
  const useBlur = appearance === 'blur';
  const [expanded, setExpanded] = useState(false);

  const variants = font?.variants.length ? font.variants : [{ weight: font?.weight ?? '400', style: font?.style ?? 'normal' }];

  return (
    <BottomSheet isOpen={isOpen} onOpenChange={onOpenChange}>
      <BottomSheet.Portal>
        <BottomSheet.Overlay />
        <BottomSheet.Content
          snapPoints={['52%', '90%']}
          enableDynamicSizing={false}
          onChange={(index) => setExpanded(index > 0)}
          contentContainerClassName="h-full px-5 pt-4"
          backgroundClassName={Platform.OS === 'android' && useBlur ? 'rounded-t-[28px] bg-transparent' : colorScheme === 'dark' ? 'rounded-t-[28px] bg-[#191B1E]' : 'rounded-t-[28px]'}>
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
          <View style={styles.content}>
            <View style={styles.header}>
              <View style={styles.heading}>
                <BottomSheet.Title style={[styles.title, { color: colors.text }]}>About font</BottomSheet.Title>
                <Text numberOfLines={1} style={[styles.family, { color: colors.textSecondary }]}>{font?.family ?? 'Unknown font'}</Text>
              </View>
              <BottomSheet.Close />
            </View>
            {font ? (
              <>
                <Text numberOfLines={2} style={[styles.selectedText, { backgroundColor: colors.backgroundElement, color: colors.text }]}>{font.text}</Text>
                {expanded ? (
                  <ScrollView contentContainerStyle={styles.variantList} showsVerticalScrollIndicator={false}>
                    {variants.map((variant) => {
                      const weight = normalizeWeight(variant.weight);
                      const style = variant.style === 'italic' || variant.style === 'oblique' ? 'italic' : 'normal';
                      return (
                        <View key={`${variant.weight}-${variant.style}`} style={styles.variantRow}>
                          <Text style={[styles.variantLabel, { color: colors.textSecondary }]}>{weightLabel(weight)}{style === 'italic' ? ' Italic' : ''}</Text>
                          <Text
                            numberOfLines={1}
                            style={[styles.variantSample, { color: colors.text, fontWeight: weight, fontStyle: style } as TextStyle]}>
                            {font.text || 'The quick brown fox jumps over the lazy dog'}
                          </Text>
                        </View>
                      );
                    })}
                  </ScrollView>
                ) : (
                  <View style={styles.expandHint}>
                    <Text style={[styles.hintText, { color: colors.textSecondary }]}>Expand to view available styles</Text>
                  </View>
                )}
              </>
            ) : null}
          </View>
        </BottomSheet.Content>
      </BottomSheet.Portal>
    </BottomSheet>
  );
}

function normalizeWeight(weight: string): TextStyle['fontWeight'] {
  const parsed = Number.parseInt(weight, 10);
  if (Number.isFinite(parsed)) return String(Math.max(100, Math.min(900, Math.round(parsed / 100) * 100))) as TextStyle['fontWeight'];
  if (weight === 'bold') return '700';
  return '400';
}

function weightLabel(weight: TextStyle['fontWeight']) {
  const labels: Record<string, string> = {
    '100': 'Thin', '200': 'Extra light', '300': 'Light', '400': 'Regular',
    '500': 'Medium', '600': 'Semi bold', '700': 'Bold', '800': 'Extra bold', '900': 'Black',
  };
  return labels[String(weight)] ?? 'Regular';
}

const styles = StyleSheet.create({
  content: { flex: 1, gap: 18 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  heading: { flex: 1, gap: 3 },
  title: { fontSize: 20, fontWeight: '700' },
  family: { fontSize: 13 },
  selectedText: { padding: 14, borderRadius: 12, overflow: 'hidden', fontSize: 16 },
  variantList: { gap: 12, paddingBottom: 22 },
  variantRow: { minHeight: 54, gap: 3 },
  variantLabel: { fontSize: 11, fontWeight: '600' },
  variantSample: { fontSize: 17 },
  expandHint: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hintText: { fontSize: 13 },
});