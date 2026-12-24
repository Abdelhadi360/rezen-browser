import AsyncStorage from '@react-native-async-storage/async-storage';
import { Canvas, Rect, Shader, Skia } from '@shopify/react-native-skia';
import { BlurView } from 'expo-blur';
import { Button, Popover, type PopoverTriggerRef } from 'heroui-native';
import { Minus, Plus } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentProps, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MeshGradientView } from '../../../modules/mesh-gradient/src';
import { AppThemeTint, Colors, resolveAppThemeTint, tintThemeColor } from '../../constants/theme';
import { useSheetAppearance } from '../../hooks/sheet-appearance';
import { PressFeedback } from '../ui/press-feedback';
import { AppThemeGrain } from './app-theme-grain';
import { ColorPicker, type ColorPickerPosition } from './color-picker';

const GRADIENT_POINTS = [
  [0, 0], [0.7, 0], [1, 0],
  [0, 0.5], [0.5, 0.5], [1, 0.5],
  [0, 1], [0.5, 1], [1, 1],
];

const BACKGROUND_KEY = 'thermal.browser.new-tab-background.v1';
const SOLID_SWATCHES = ['#F7F7F2', '#EDB8C2', '#EB8E64', '#48BBA7', '#6688C7'];
const MESH_SWATCHES = ['#F3C44F', '#A7C85C', '#756C91', '#A86F88', '#343B42'];
const GRAIN_DIAL_SIZE = 120;
const GRAIN_DIAL_CENTER = GRAIN_DIAL_SIZE / 2;
const GRAIN_DIAL_STEPS = 12;
const GRAIN_DOT_ORBIT = 46;
const GRAIN_HANDLE_CENTER_RADIUS = GRAIN_DOT_ORBIT - 14;
const NOISE_EFFECT = Skia.RuntimeEffect.Make(`
uniform float amount;
half4 main(float2 position) {
  float value = fract(sin(dot(floor(position), float2(12.9898, 78.233))) * 43758.5453);
  return half4(0.08, 0.06, 0.05, value * amount * 0.28);
}
`);

type BackgroundMode = 'solid' | 'mesh';
type BackgroundSnapshot = {
  color: string | null;
  mode: BackgroundMode;
  noise: number;
  meshAnchors: string[] | null;
  meshPointCount: number;
};

let backgroundSnapshot: BackgroundSnapshot = {
  color: null,
  mode: 'mesh',
  noise: 0,
  meshAnchors: null,
  meshPointCount: 3,
};
let backgroundSnapshotPromise: Promise<BackgroundSnapshot> | null = null;

// eslint-disable-next-line react-refresh/only-export-components
export function preloadNewTabBackground() {
  if (!backgroundSnapshotPromise) {
    backgroundSnapshotPromise = AsyncStorage.getItem(BACKGROUND_KEY)
      .then((saved) => {
        if (!saved) return backgroundSnapshot;
        const value = JSON.parse(saved) as { color?: string; mode?: BackgroundMode; noise?: number; meshAnchors?: string[]; meshPointCount?: number };
        backgroundSnapshot = {
          color: typeof value.color === 'string' && /^#[\da-f]{6}$/i.test(value.color) ? value.color : null,
          mode: value.mode === 'solid' ? 'solid' : 'mesh',
          noise: typeof value.noise === 'number' ? Math.max(0, Math.min(1, value.noise)) : 0,
          meshAnchors: Array.isArray(value.meshAnchors) && value.meshAnchors.length >= 1 && value.meshAnchors.length <= 3 && value.meshAnchors.every((anchor) => typeof anchor === 'string' && /^#[\da-f]{6}$/i.test(anchor)) ? value.meshAnchors : null,
          meshPointCount: typeof value.meshPointCount === 'number' ? Math.max(1, Math.min(3, value.meshPointCount)) : 3,
        };
        return backgroundSnapshot;
      })
      .catch(() => backgroundSnapshot);
  }
  return backgroundSnapshotPromise.then(() => backgroundSnapshot);
}

type NewTabBackgroundProps = {
  motionStyle: ComponentProps<typeof Animated.View>['style'];
  blurTargetRef: RefObject<ComponentRef<typeof View> | null>;
  backgroundOnly?: boolean;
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

export function NewTabBackground({ motionStyle, blurTargetRef, backgroundOnly = false, children }: NewTabBackgroundProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { appearance, colorScheme, appThemeColor, appGrainAmount, applyAppTheme, clearAppTheme } = useSheetAppearance();
  const baseColors = Colors[colorScheme];
  const appTint = resolveAppThemeTint(appThemeColor, colorScheme);
  const colors = {
    ...baseColors,
    surfaceElevated: tintThemeColor(baseColors.surfaceElevated, appTint, AppThemeTint.surface),
    backgroundElement: tintThemeColor(baseColors.backgroundElement, appTint, AppThemeTint.selected),
  };
  const useBlur = appearance === 'blur';
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [backgroundColor, setBackgroundColor] = useState<string | null>(() => backgroundSnapshot.color);
  const [backgroundMode, setBackgroundMode] = useState<BackgroundMode>(() => backgroundSnapshot.mode);
  const [meshAnchors, setMeshAnchors] = useState<string[] | null>(() => backgroundSnapshot.meshAnchors);
  const [meshPointCount, setMeshPointCount] = useState(() => backgroundSnapshot.meshPointCount);
  const [pickerPosition, setPickerPosition] = useState<ColorPickerPosition>({ angle: -Math.PI / 2, radius: 0.7 });
  const [noiseAmount, setNoiseAmount] = useState(() => backgroundSnapshot.noise);
  const [backgroundReady, setBackgroundReady] = useState(false);
  const [popoverAnchor, setPopoverAnchor] = useState({ x: width / 2, y: height / 3 });
  const popoverTriggerRef = useRef<PopoverTriggerRef>(null);
  const pickerPopoverWidth = Math.min(280, width - 28);
  const selectedBackgroundColor = backgroundColor ?? (colorScheme === 'dark' ? '#24272B' : '#F7F7F2');
  const pickerThemeColor = meshAnchors?.[1] ?? selectedBackgroundColor;
  const isPickerThemeApplied = appThemeColor !== null;
  const noiseProgress = useSharedValue(0);
  const lastNoiseAngle = useSharedValue(0);
  const noiseStep = useSharedValue(0);
  const noiseHandleScale = useSharedValue(1);
  const noiseHandleStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: noiseHandleScale.value }],
  }));

  const handleColorWheelChange = (pickedColors: string[]) => {
    if (!pickedColors.length) return;
    setMeshAnchors(pickedColors);
    setBackgroundColor(pickedColors.length > 1 ? pickedColors[1] : pickedColors[0]);
    setBackgroundMode('mesh');
  };

  const handlePickerPositionChange = (position: ColorPickerPosition) => {
    setPickerPosition(position);
  };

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
    preloadNewTabBackground()
      .then((snapshot) => {
        if (cancelled) return;
        setBackgroundColor(snapshot.color);
        setBackgroundMode(snapshot.mode);
        setNoiseAmount(snapshot.noise);
        setMeshAnchors(snapshot.meshAnchors);
        setMeshPointCount(snapshot.meshPointCount);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setBackgroundReady(true);
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!backgroundReady) return;
    backgroundSnapshot = { color: backgroundColor, mode: backgroundMode, noise: noiseAmount, meshAnchors, meshPointCount };
    const timer = setTimeout(() => {
      AsyncStorage.setItem(BACKGROUND_KEY, JSON.stringify({ color: backgroundColor, mode: backgroundMode, noise: noiseAmount, meshAnchors, meshPointCount })).catch(() => undefined);
    }, 250);
    return () => clearTimeout(timer);
  }, [backgroundColor, backgroundMode, backgroundReady, meshAnchors, meshPointCount, noiseAmount]);

  useEffect(() => {
    if (!backgroundReady || !isPickerThemeApplied) return;
    if (appThemeColor !== pickerThemeColor || appGrainAmount !== noiseAmount) {
      applyAppTheme(pickerThemeColor, noiseAmount);
    }
  }, [appGrainAmount, appThemeColor, applyAppTheme, backgroundReady, isPickerThemeApplied, noiseAmount, pickerThemeColor]);

  const noiseGesture = Gesture.Pan()
    .minDistance(0)
    .shouldCancelWhenOutside(false)
    .onBegin((event) => {
      // eslint-disable-next-line react-hooks/immutability
      noiseProgress.value = noiseAmount;
      // eslint-disable-next-line react-hooks/immutability
      noiseStep.value = Math.round(noiseAmount * GRAIN_DIAL_STEPS) / GRAIN_DIAL_STEPS;
      // eslint-disable-next-line react-hooks/immutability
      lastNoiseAngle.value = Math.atan2(event.y - GRAIN_DIAL_CENTER, event.x - GRAIN_DIAL_CENTER);
      const handleAngle = noiseAmount * Math.PI * 2 - Math.PI / 2;
      const handleX = GRAIN_DIAL_CENTER + Math.cos(handleAngle) * GRAIN_HANDLE_CENTER_RADIUS;
      const handleY = GRAIN_DIAL_CENTER + Math.sin(handleAngle) * GRAIN_HANDLE_CENTER_RADIUS;
      const handleDeltaX = event.x - handleX;
      const handleDeltaY = event.y - handleY;
      if (handleDeltaX * handleDeltaX + handleDeltaY * handleDeltaY < 400) {
        // eslint-disable-next-line react-hooks/immutability
        noiseHandleScale.value = withTiming(1.2, { duration: 100 });
      }
    })
    .onUpdate((event) => {
      const angle = Math.atan2(event.y - GRAIN_DIAL_CENTER, event.x - GRAIN_DIAL_CENTER);
      let delta = angle - lastNoiseAngle.value;
      if (delta > Math.PI) delta -= Math.PI * 2;
      if (delta < -Math.PI) delta += Math.PI * 2;
      // eslint-disable-next-line react-hooks/immutability
      lastNoiseAngle.value = angle;
      // eslint-disable-next-line react-hooks/immutability
      noiseProgress.value = Math.max(0, Math.min(1, noiseProgress.value + delta / (Math.PI * 2)));
      const snappedProgress = Math.round(noiseProgress.value * GRAIN_DIAL_STEPS) / GRAIN_DIAL_STEPS;
      if (snappedProgress !== noiseStep.value) {
        // eslint-disable-next-line react-hooks/immutability
        noiseStep.value = snappedProgress;
        runOnJS(setNoiseAmount)(snappedProgress);
      }
    })
    .onFinalize(() => {
      // eslint-disable-next-line react-hooks/immutability
      noiseHandleScale.value = withSpring(1, { damping: 14, stiffness: 260 });
    });

  const backgroundLongPressGesture = Gesture.LongPress()
    .minDuration(380)
    .maxDistance(24)
    .shouldCancelWhenOutside(true)
    .onStart((event) => {
      runOnJS(openPickerAt)(event.x, event.y);
    });

  const backgroundContent = (
    <Animated.View pointerEvents={backgroundOnly ? 'none' : 'auto'} style={[backgroundOnly ? StyleSheet.absoluteFill : styles.homeScreen, { backgroundColor: colors.background }, motionStyle]}>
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
        {appTint ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: appTint, opacity: colorScheme === 'dark' ? 0.06 : 0.04 }]} /> : null}
        <AppThemeGrain amount={appGrainAmount} />
        {noiseAmount > 0 && noiseAmount !== appGrainAmount && NOISE_EFFECT ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Canvas style={StyleSheet.absoluteFill}>
              <Rect x={0} y={0} width={width} height={height}>
                <Shader source={NOISE_EFFECT} uniforms={{ amount: noiseAmount }} />
              </Rect>
            </Canvas>
          </View>
        ) : null}

        {backgroundOnly ? null : children}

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
              width={pickerPopoverWidth}
              background={null}
              style={{
                ...styles.pickerPanel,
                overflow: useBlur || isPickerThemeApplied ? 'hidden' : 'visible',
                borderWidth: 0,
                backgroundColor: useBlur ? 'transparent' : isPickerThemeApplied ? appThemeColor : colors.surfaceElevated,
              }}>
              {useBlur ? (
                <BlurView
                  blurTarget={Platform.OS === 'android' ? blurTargetRef : undefined}
                  blurMethod={Platform.OS === 'android' ? 'dimezisBlurViewSdk31Plus' : undefined}
                  intensity={72}
                  tint={colorScheme === 'dark' ? 'dark' : 'light'}
                  pointerEvents="none"
                  style={[StyleSheet.absoluteFill, styles.pickerBlur]}
                />
              ) : null}
              {useBlur && isPickerThemeApplied && appThemeColor ? (
                <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.pickerThemeSurface, { backgroundColor: appThemeColor }]} />
              ) : null}
              {isPickerThemeApplied && appGrainAmount > 0 && NOISE_EFFECT ? (
                <Canvas pointerEvents="none" style={StyleSheet.absoluteFill}>
                  <Rect x={0} y={0} width={pickerPopoverWidth} height={height}>
                    <Shader source={NOISE_EFFECT} uniforms={{ amount: appGrainAmount }} />
                  </Rect>
                </Canvas>
              ) : null}
              <ColorPicker
                size={Math.min(260, pickerPopoverWidth - 18)}
                padding={20}
                borderRadius={15}
                bulletRadius={24}
                colorScheme={colorScheme}
                translucentSurface={useBlur}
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
                  <PressFeedback key={`solid-${color}`} borderRadius={19} scale={0.96}>
                    {({ onPressIn, onPressOut }) => <Button
                    variant="ghost"
                    size="sm"
                    isIconOnly
                    accessibilityLabel={`Choose solid ${color}`}
                    accessibilityState={{ selected: backgroundMode === 'solid' && selectedBackgroundColor === color }}
                    onPress={() => { setBackgroundColor(color); setBackgroundMode('solid'); setMeshAnchors(null); }}
                    onPressIn={onPressIn}
                    onPressOut={onPressOut}
                    style={[styles.swatchRing, backgroundMode === 'solid' && selectedBackgroundColor === color && styles.swatchRingSelected]}>
                    <View style={[styles.swatch, { backgroundColor: color }]} />
                    </Button>}
                  </PressFeedback>
                ))}
                {MESH_SWATCHES.map((color) => (
                  <PressFeedback key={`mesh-${color}`} borderRadius={19} scale={0.96}>
                    {({ onPressIn, onPressOut }) => <Button
                    variant="ghost"
                    size="sm"
                    isIconOnly
                    accessibilityLabel={`Choose mesh ${color}`}
                    accessibilityState={{ selected: backgroundMode === 'mesh' && selectedBackgroundColor === color }}
                    onPress={() => { setBackgroundColor(color); setBackgroundMode('mesh'); setMeshAnchors(null); }}
                    onPressIn={onPressIn}
                    onPressOut={onPressOut}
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
                    </Button>}
                  </PressFeedback>
                ))}
              </ScrollView>

              <View style={styles.noiseSection}>
                <Button
                  variant="primary"
                  size="sm"
                  isIconOnly
                  accessibilityLabel={isPickerThemeApplied ? 'Remove app theme tint and grain' : 'Apply picker color and grain as the app theme'}
                  accessibilityState={{ selected: isPickerThemeApplied }}
                  onPress={() => isPickerThemeApplied ? clearAppTheme() : applyAppTheme(pickerThemeColor, noiseAmount)}
                  style={[styles.applyThemeButton, { backgroundColor: isPickerThemeApplied ? '#FFFFFF' : pickerThemeColor }]}>
                </Button>
                <GestureDetector gesture={noiseGesture}>
                  <View accessibilityRole="adjustable" accessibilityLabel="Grain intensity dial" style={styles.noiseDial}>
                    {Array.from({ length: GRAIN_DIAL_STEPS }, (_, index) => {
                      const angle = (index / GRAIN_DIAL_STEPS) * Math.PI * 2 - Math.PI / 2;
                      return <View key={index} style={[styles.noiseDot, { left: GRAIN_DIAL_CENTER + Math.cos(angle) * GRAIN_DOT_ORBIT - 3.5, top: GRAIN_DIAL_CENTER + Math.sin(angle) * GRAIN_DOT_ORBIT - 3.5 }]} />;
                    })}
                    <View style={styles.noiseDialCenter} />
                    <View
                      pointerEvents="none"
                      style={[styles.noiseNeedleOrbit, { transform: [{ rotate: `${noiseAmount * 360}deg` }] }] }>
                      <Animated.View style={[styles.noiseNeedle, noiseHandleStyle]} />
                    </View>
                  </View>
                </GestureDetector>
              </View>
            </Popover.Content>
          </Popover.Portal>
        </Popover>
    </Animated.View>
  );

  return backgroundOnly ? (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>{backgroundContent}</View>
  ) : (
    <GestureDetector gesture={backgroundLongPressGesture}>{backgroundContent}</GestureDetector>
  );
}

const styles = StyleSheet.create({
  homeScreen: { flex: 1, overflow: 'hidden', backgroundColor: '#F7F7F2' },
  popoverAnchor: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  pickerPanel: { padding: 8, borderRadius: 24, backgroundColor: '#F4F3F0', borderWidth: 0 },
  pickerBlur: { borderRadius: 24 },
  sectionLabel: { fontSize: 14, fontWeight: '600' },
  colorPointControls: { height: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 2, marginBottom: 8 },
  pointControlButton: { width: 30, height: 30, minHeight: 30, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 0, borderRadius: 8 },
  palette: { alignItems: 'center', gap: 9, paddingVertical: 12 },
  swatchRing: { width: 38, height: 38, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19, borderWidth: 2, borderColor: 'transparent' },
  swatchRingSelected: { borderColor: '#FFFFFF', shadowColor: '#303238', shadowOpacity: 0.22, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
  swatch: { width: 28, height: 28, overflow: 'hidden', borderRadius: 14, borderWidth: 1, borderColor: 'rgba(30, 32, 36, 0.12)' },
  meshSwatch: { backgroundColor: 'transparent' },
  noiseSection: { minHeight: 138, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 12, marginTop: 1 },
  pickerThemeSurface: { borderRadius: 24 },
  applyThemeButton: { width: 88, height: 88, minHeight: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 0 },
  noiseDial: { width: GRAIN_DIAL_SIZE, height: GRAIN_DIAL_SIZE, position: 'relative' },
  noiseDot: { position: 'absolute', width: 7, height: 7, borderRadius: 4, backgroundColor: '#BEC0C3' },
  noiseDialCenter: { position: 'absolute', left: GRAIN_DIAL_CENTER - 36, top: GRAIN_DIAL_CENTER - 36, width: 72, height: 72, borderRadius: 36, borderWidth: 1.5, borderColor: '#C8C9CC' },
  noiseNeedleOrbit: { position: 'absolute', left: GRAIN_DIAL_CENTER, top: GRAIN_DIAL_CENTER, width: 0, height: 0 },
  noiseNeedle: { position: 'absolute', left: -5, top: -48, width: 10, height: 28, borderRadius: 5, backgroundColor: '#FFFFFF' },
});