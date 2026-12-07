import AsyncStorage from '@react-native-async-storage/async-storage';
import { Canvas, Rect, Shader, Skia } from '@shopify/react-native-skia';
import { BlurView } from 'expo-blur';
import { Button, Popover, type PopoverTriggerRef } from 'heroui-native';
import { Minus, Plus } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState, type ComponentProps, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, type GestureType } from 'react-native-gesture-handler';
import Animated, { runOnJS, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MeshGradientView } from '../../../modules/mesh-gradient/src';
import { Colors } from '../../constants/theme';
import { useSheetAppearance } from '../../hooks/sheet-appearance';
import { ColorPicker, type ColorPickerPosition } from './color-picker';

const GRADIENT_POINTS = [
  [0, 0], [0.7, 0], [1, 0],
  [0, 0.5], [0.5, 0.5], [1, 0.5],
  [0, 1], [0.5, 1], [1, 1],
];

const BACKGROUND_KEY = 'thermal.browser.new-tab-background.v1';
const SOLID_SWATCHES = ['#F7F7F2', '#EDB8C2', '#EB8E64', '#48BBA7', '#6688C7'];
const MESH_SWATCHES = ['#F3C44F', '#A7C85C', '#756C91', '#A86F88', '#343B42'];
const NOISE_EFFECT = Skia.RuntimeEffect.Make(`
uniform float amount;
half4 main(float2 position) {
  float value = fract(sin(dot(floor(position), float2(12.9898, 78.233))) * 43758.5453);
  return half4(0.08, 0.06, 0.05, value * amount * 0.28);
}
`);

type BackgroundMode = 'solid' | 'mesh';

type NewTabBackgroundProps = {
  motionStyle: ComponentProps<typeof Animated.View>['style'];
  homePinchGesture: GestureType;
  blurTargetRef: RefObject<ComponentRef<typeof View> | null>;
  children: ReactNode;
};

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

function makeMeshColors(color: string, darkDefault = false, anchors?: string[]) {
  if (anchors?.length) {
    const left = anchors[0] ?? color;
    const center = anchors.length === 1 ? anchors[0] : anchors[1] ?? color;
    const right = anchors.length < 3 ? anchors[anchors.length - 1] ?? color : anchors[2];
    return [
      mixColor(left, '#FFFFFF', 0.18), mixColor(center, '#FFFFFF', 0.14), mixColor(right, '#FFFFFF', 0.18),
      left, center, right,
      mixColor(left, '#101214', 0.16), mixColor(center, '#101214', 0.18), mixColor(right, '#101214', 0.16),
    ];
  }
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

export function NewTabBackground({ motionStyle, homePinchGesture, blurTargetRef, children }: NewTabBackgroundProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { appearance, colorScheme } = useSheetAppearance();
  const colors = Colors[colorScheme];
  const useBlur = appearance === 'blur';
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [backgroundColor, setBackgroundColor] = useState<string | null>(null);
  const [backgroundMode, setBackgroundMode] = useState<BackgroundMode>('mesh');
  const [meshAnchors, setMeshAnchors] = useState<string[] | null>(null);
  const [meshPointCount, setMeshPointCount] = useState(3);
  const [pickerPosition, setPickerPosition] = useState<ColorPickerPosition>({ angle: -Math.PI / 2, radius: 0.7 });
  const [noiseAmount, setNoiseAmount] = useState(0);
  const [backgroundReady, setBackgroundReady] = useState(false);
  const [popoverAnchor, setPopoverAnchor] = useState({ x: width / 2, y: height / 3 });
  const popoverTriggerRef = useRef<PopoverTriggerRef>(null);
  const selectedBackgroundColor = backgroundColor ?? (colorScheme === 'dark' ? '#24272B' : '#F7F7F2');
  const noiseProgress = useSharedValue(0);
  const lastNoiseAngle = useSharedValue(0);

  const handleColorWheelChange = useCallback((pickedColors: string[]) => {
    if (!pickedColors.length) return;
    setMeshAnchors(pickedColors);
    setBackgroundColor(pickedColors.length > 1 ? pickedColors[1] : pickedColors[0]);
    setBackgroundMode('mesh');
  }, []);

  const handlePickerPositionChange = useCallback((position: ColorPickerPosition) => {
    setPickerPosition(position);
  }, []);

  function openPickerAt(x: number, y: number) {
    setPopoverAnchor({
      x: Math.max(12, Math.min(x, width - 12)),
      y: Math.max(insets.top + 12, Math.min(y, height - insets.bottom - 12)),
    });
    setIsPickerOpen(true);
  }

  useEffect(() => {
    if (!isPickerOpen) return;
    const frame = requestAnimationFrame(() => {
      requestAnimationFrame(() => popoverTriggerRef.current?.open());
    });
    return () => cancelAnimationFrame(frame);
  }, [isPickerOpen, popoverAnchor]);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(BACKGROUND_KEY)
      .then((saved) => {
        if (!saved || cancelled) return;
        const value = JSON.parse(saved) as { color?: string; mode?: BackgroundMode; noise?: number; meshAnchors?: string[]; meshPointCount?: number };
        if (typeof value.color === 'string' && /^#[\da-f]{6}$/i.test(value.color)) setBackgroundColor(value.color);
        if (value.mode === 'solid' || value.mode === 'mesh') setBackgroundMode(value.mode);
        if (typeof value.noise === 'number') setNoiseAmount(Math.max(0, Math.min(1, value.noise)));
        if (Array.isArray(value.meshAnchors) && value.meshAnchors.length >= 1 && value.meshAnchors.length <= 3 && value.meshAnchors.every((anchor) => typeof anchor === 'string' && /^#[\da-f]{6}$/i.test(anchor))) setMeshAnchors(value.meshAnchors);
        if (typeof value.meshPointCount === 'number') setMeshPointCount(Math.max(1, Math.min(3, value.meshPointCount)));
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
      AsyncStorage.setItem(BACKGROUND_KEY, JSON.stringify({ color: backgroundColor, mode: backgroundMode, noise: noiseAmount, meshAnchors, meshPointCount })).catch(() => undefined);
    }, 250);
    return () => clearTimeout(timer);
  }, [backgroundColor, backgroundMode, backgroundReady, meshAnchors, meshPointCount, noiseAmount]);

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
      runOnJS(openPickerAt)(event.x, event.y);
    });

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
            colors={makeMeshColors(selectedBackgroundColor, backgroundColor === null && colorScheme === 'dark', meshAnchors ?? undefined)}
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

        {children}

        <Popover isOpen={isPickerOpen} onOpenChange={setIsPickerOpen}>
          <Popover.Trigger ref={popoverTriggerRef} asChild>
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
              <ColorPicker
                size={Math.min(260, width - 72)}
                padding={20}
                bulletRadius={24}
                showDotPattern
                numPoints={meshPointCount}
                emitInitialColorChange={false}
                initialPosition={pickerPosition}
                onColorChange={handleColorWheelChange}
                onPositionChange={handlePickerPositionChange}
              />
              <View style={styles.colorPointControls}>
                <Button
                  variant="ghost"
                  size="sm"
                  isIconOnly
                  accessibilityLabel="Use fewer mesh colors"
                  isDisabled={meshPointCount <= 1}
                  onPress={() => setMeshPointCount((count) => Math.max(1, count - 1))}
                  style={styles.pointControlButton}>
                  <Minus size={18} color={colors.textSecondary} />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  isIconOnly
                  accessibilityLabel="Use more mesh colors"
                  isDisabled={meshPointCount >= 3}
                  onPress={() => setMeshPointCount((count) => Math.min(3, count + 1))}
                  style={styles.pointControlButton}>
                  <Plus size={18} color={colors.textSecondary} />
                </Button>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.palette}>
                {SOLID_SWATCHES.map((color) => (
                  <Button
                    key={`solid-${color}`}
                    variant="ghost"
                    size="sm"
                    isIconOnly
                    accessibilityLabel={`Choose solid ${color}`}
                    accessibilityState={{ selected: backgroundMode === 'solid' && selectedBackgroundColor === color }}
                    onPress={() => { setBackgroundColor(color); setBackgroundMode('solid'); setMeshAnchors(null); }}
                    style={[styles.swatchRing, backgroundMode === 'solid' && selectedBackgroundColor === color && styles.swatchRingSelected]}>
                    <View style={[styles.swatch, { backgroundColor: color }]} />
                  </Button>
                ))}
                {MESH_SWATCHES.map((color) => (
                  <Button
                    key={`mesh-${color}`}
                    variant="ghost"
                    size="sm"
                    isIconOnly
                    accessibilityLabel={`Choose mesh ${color}`}
                    accessibilityState={{ selected: backgroundMode === 'mesh' && selectedBackgroundColor === color }}
                    onPress={() => { setBackgroundColor(color); setBackgroundMode('mesh'); setMeshAnchors(null); }}
                    style={[styles.swatchRing, backgroundMode === 'mesh' && selectedBackgroundColor === color && styles.swatchRingSelected]}>
                    <View style={[styles.swatch, styles.meshSwatch]}>
                      <MeshGradientView
                        pointerEvents="none"
                        style={StyleSheet.absoluteFill}
                        columns={3}
                        rows={3}
                        colors={makeMeshColors(color)}
                        points={GRADIENT_POINTS}
                        smoothsColors
                      />
                    </View>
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
                      style={[styles.noiseNeedleOrbit, { transform: [{ rotate: `${noiseAmount * 360}deg` }] }] }>
                      <View style={styles.noiseNeedle} />
                    </View>
                  </View>
                </GestureDetector>
              </View>
            </Popover.Content>
          </Popover.Portal>
        </Popover>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  homeScreen: { flex: 1, overflow: 'hidden', backgroundColor: '#F7F7F2' },
  popoverAnchor: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  pickerPanel: { padding: 18, borderRadius: 18, backgroundColor: '#F4F3F0', borderWidth: 1, borderColor: 'rgba(35, 37, 42, 0.12)' },
  sectionLabel: { fontSize: 14, fontWeight: '600' },
  colorPointControls: { height: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 2, marginBottom: 8 },
  pointControlButton: { width: 30, height: 30, minHeight: 30, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 0, borderRadius: 8 },
  palette: { alignItems: 'center', gap: 9, paddingVertical: 12 },
  swatchRing: { width: 38, height: 38, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19, borderWidth: 2, borderColor: 'transparent' },
  swatchRingSelected: { borderColor: '#FFFFFF', shadowColor: '#303238', shadowOpacity: 0.22, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
  swatch: { width: 28, height: 28, overflow: 'hidden', borderRadius: 14, borderWidth: 1, borderColor: 'rgba(30, 32, 36, 0.12)' },
  meshSwatch: { backgroundColor: 'transparent' },
  noiseSection: { minHeight: 138, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 1 },
  noiseCopy: { alignSelf: 'flex-start', paddingTop: 12 },
  noiseValue: { marginTop: 5, fontSize: 13, fontVariant: ['tabular-nums'] },
  noiseDial: { width: 112, height: 112, alignItems: 'center', justifyContent: 'center' },
  noiseDot: { position: 'absolute', width: 7, height: 7, borderRadius: 4, backgroundColor: '#BEC0C3' },
  noiseDialCenter: { width: 68, height: 68, borderRadius: 34, borderWidth: 1.5, borderColor: '#C8C9CC' },
  noiseNeedleOrbit: { position: 'absolute', left: 56, top: 56, width: 0, height: 0 },
  noiseNeedle: { position: 'absolute', left: -2.5, top: -51, width: 5, height: 18, borderRadius: 3, backgroundColor: '#FFFFFF' },
});