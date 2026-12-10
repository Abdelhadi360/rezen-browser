import { Canvas, Rect, Shader, Skia } from '@shopify/react-native-skia';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

export type ColorPickerPosition = { angle: number; radius: number };

type ColorPickerProps = {
  size?: number;
  padding?: number;
  borderRadius?: number;
  bulletRadius?: number;
  spreadFactor?: number;
  minSpread?: number;
  maxSpread?: number;
  minLight?: number;
  maxLight?: number;
  showColorWheel?: boolean;
  showDotPattern?: boolean;
  colorScheme?: 'light' | 'dark';
  translucentSurface?: boolean;
  numPoints?: number;
  emitInitialColorChange?: boolean;
  initialPosition?: ColorPickerPosition;
  onColorChange?: (colors: string[]) => void;
  onPositionChange?: (position: ColorPickerPosition) => void;
};

const COLOR_WHEEL_EFFECT = Skia.RuntimeEffect.Make(`
uniform float2 dimensions;
uniform float radius;
uniform float minLight;
uniform float maxLight;

float hueChannel(float hue, float lightness, float offset) {
  float k = mod(offset + hue / 30.0, 12.0);
  float amplitude = min(lightness, 1.0 - lightness);
  return lightness - amplitude * max(-1.0, min(min(k - 3.0, 9.0 - k), 1.0));
}

half4 main(float2 position) {
  float2 center = dimensions * 0.5;
  float2 delta = position - center;
  float distance = length(delta);
  if (distance > radius) return half4(0.0);

  float angle = atan(delta.y, delta.x);
  float hue = mod(degrees(angle) + 360.0, 360.0);
  float lightness = mix(minLight, maxLight, distance / radius);
  return half4(
    hueChannel(hue, lightness, 0.0),
    hueChannel(hue, lightness, 8.0),
    hueChannel(hue, lightness, 4.0),
    1.0
  );
}
`);

const DOT_PATTERN_EFFECT = Skia.RuntimeEffect.Make(`
uniform float spacing;
uniform float dotRadius;
uniform float isDark;
uniform float surfaceOpacity;

half4 main(float2 position) {
  float2 localPosition = mod(position, float2(spacing, spacing)) - float2(spacing * 0.5);
  float distance = length(localPosition);
  float alpha = 1.0 - smoothstep(dotRadius - 0.5, dotRadius + 0.5, distance);
  float3 color = mix(float3(0.16, 0.19, 0.22), float3(0.86, 0.89, 0.92), isDark);
  if (isDark > 0.5) {
    float3 surfaceColor = float3(46.0, 49.0, 53.0) / 255.0;
    return half4(mix(surfaceColor, color, alpha * 0.24), surfaceOpacity);
  }
  return half4(color, alpha * 0.24);
}
`);

function hslToHex(hue: number, saturation: number, lightness: number) {
  const normalizedLightness = lightness / 100;
  const normalizedSaturation = saturation / 100;
  const k = (n: number) => (n + hue / 30) % 12;
  const amplitude = normalizedSaturation * Math.min(normalizedLightness, 1 - normalizedLightness);
  const channel = (n: number) => normalizedLightness - amplitude * Math.max(-1, Math.min(Math.min(k(n) - 3, 9 - k(n)), 1));
  return `#${[channel(0), channel(8), channel(4)]
    .map((value) => Math.round(value * 255).toString(16).padStart(2, '0'))
    .join('')}`;
}

function hslToRgbString(hue: number, lightness: number) {
  'worklet';
  const normalizedHue = ((hue % 360) + 360) % 360;
  const normalizedLightness = lightness * 0.01;
  const chroma = 1 - Math.abs(2 * normalizedLightness - 1);
  const secondary = chroma * (1 - Math.abs((normalizedHue / 60) % 2 - 1));
  const offset = normalizedLightness - chroma / 2;
  const channels = normalizedHue < 60 ? [chroma, secondary, 0]
    : normalizedHue < 120 ? [secondary, chroma, 0]
    : normalizedHue < 180 ? [0, chroma, secondary]
    : normalizedHue < 240 ? [0, secondary, chroma]
    : normalizedHue < 300 ? [secondary, 0, chroma]
    : [chroma, 0, secondary];
  return `rgb(${Math.round((channels[0] + offset) * 255)}, ${Math.round((channels[1] + offset) * 255)}, ${Math.round((channels[2] + offset) * 255)})`;
}

export const ColorPicker = memo(function ColorPicker({
  size = 280,
  padding = 20,
  borderRadius = 18,
  bulletRadius = 24,
  spreadFactor = 0.4,
  minSpread = Math.PI / 1.5,
  maxSpread = Math.PI / 3,
  minLight = 15,
  maxLight = 90,
  showColorWheel = false,
  showDotPattern = false,
  colorScheme = 'light',
  translucentSurface = false,
  numPoints = 1,
  emitInitialColorChange = true,
  initialPosition,
  onColorChange,
  onPositionChange,
}: ColorPickerProps) {
  const wheelRadius = size / 2 - padding;
  const surfaceColor = colorScheme === 'dark'
    ? translucentSurface
      ? showDotPattern ? 'transparent' : 'rgba(46, 49, 53, 0.38)'
      : '#2E3135'
    : translucentSurface ? 'rgba(255, 255, 255, 0.01)' : '#F0F4F8';
  const angle = useSharedValue(initialPosition?.angle ?? -Math.PI / 2);
  const radius = useSharedValue(wheelRadius * (initialPosition?.radius ?? 0.7));
  const lastColorUpdate = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const targetAngle = useSharedValue(initialPosition?.angle ?? -Math.PI / 2);
  const targetRadius = useSharedValue(wheelRadius * (initialPosition?.radius ?? 0.7));
  const pressScale = useSharedValue(1);

  function updateMarkerColors(nextAngle: number, nextRadius: number) {
    const normalizedRadius = nextRadius / wheelRadius;
    const spread = (minSpread + (maxSpread - minSpread) * Math.pow(normalizedRadius, 3)) * spreadFactor;
    const lightness = maxLight * normalizedRadius;
    const colors = [
      hslToHex(((nextAngle + spread) * 180) / Math.PI, 100, lightness),
      hslToHex((nextAngle * 180) / Math.PI, 100, lightness),
      hslToHex(((nextAngle - spread) * 180) / Math.PI, 100, lightness),
    ];
    if (emitInitialColorChange || onColorChange) {
      const points = numPoints <= 1 ? [colors[1]] : numPoints === 2 ? [colors[0], colors[1]] : colors;
      onColorChange?.(points);
    }
  }

  const updateMarkers = (x: number, y: number, shouldSpring = false) => {
    'worklet';
    const offsetX = x - size / 2;
    const offsetY = y - size / 2;
    const nextRadius = Math.max(0, Math.min(wheelRadius, Math.sqrt(offsetX * offsetX + offsetY * offsetY)));
    let nextAngle = Math.atan2(offsetY, offsetX);
    if (nextAngle < 0) nextAngle += Math.PI * 2;
    targetAngle.value = nextAngle;
    targetRadius.value = nextRadius;
    angle.value = shouldSpring ? withSpring(nextAngle, { damping: 15, stiffness: 280, mass: 0.6 }) : nextAngle;
    radius.value = shouldSpring ? withSpring(nextRadius, { damping: 15, stiffness: 280, mass: 0.6 }) : nextRadius;
    if (shouldSpring) runOnJS(updateMarkerColors)(nextAngle, nextRadius);
    const timestamp = Date.now();
    if (timestamp - lastColorUpdate.value >= 16) {
      lastColorUpdate.value = timestamp;
      runOnJS(updateMarkerColors)(nextAngle, nextRadius);
    }
  };

  const dragGesture = Gesture.Pan()
    .minDistance(0)
    .onBegin((event) => {
      startX.value = event.x;
      startY.value = event.y;
      pressScale.value = withSequence(
        withTiming(0.82, { duration: 65 }),
        withSpring(1, { damping: 12, stiffness: 300, mass: 0.55 }),
      );
      updateMarkers(event.x, event.y, true);
    })
    .onUpdate((event) => {
      const deltaX = event.x - startX.value;
      const deltaY = event.y - startY.value;
      if (deltaX * deltaX + deltaY * deltaY > 16) updateMarkers(event.x, event.y);
    })
    .onEnd(() => {
      runOnJS(updateMarkerColors)(targetAngle.value, targetRadius.value);
      if (onPositionChange) {
        runOnJS(onPositionChange)({ angle: targetAngle.value, radius: targetRadius.value / wheelRadius });
      }
    });

  const centerX = size / 2;
  const centerY = size / 2;
  const markerSize = bulletRadius * 2;
  const firstMarkerStyle = useAnimatedStyle(() => {
    const normalizedRadius = radius.value / wheelRadius;
    const spread = (minSpread + (maxSpread - minSpread) * Math.pow(normalizedRadius, 3)) * spreadFactor;
    const markerAngle = angle.value + spread;
    return {
      left: centerX + Math.cos(markerAngle) * radius.value - markerSize * 0.3,
      top: centerY + Math.sin(markerAngle) * radius.value - markerSize * 0.3,
      backgroundColor: hslToRgbString(((markerAngle * 180) / Math.PI), maxLight * normalizedRadius),
    };
  });
  const mainMarkerStyle = useAnimatedStyle(() => {
    const normalizedRadius = radius.value / wheelRadius;
    return {
      left: centerX + Math.cos(angle.value) * radius.value - bulletRadius,
      top: centerY + Math.sin(angle.value) * radius.value - bulletRadius,
      transform: [{ scale: pressScale.value }],
      backgroundColor: hslToRgbString((angle.value * 180) / Math.PI, maxLight * normalizedRadius),
    };
  });
  const lastMarkerStyle = useAnimatedStyle(() => {
    const normalizedRadius = radius.value / wheelRadius;
    const spread = (minSpread + (maxSpread - minSpread) * Math.pow(normalizedRadius, 3)) * spreadFactor;
    const markerAngle = angle.value - spread;
    return {
      left: centerX + Math.cos(markerAngle) * radius.value - markerSize * 0.3,
      top: centerY + Math.sin(markerAngle) * radius.value - markerSize * 0.3,
      backgroundColor: hslToRgbString(((markerAngle * 180) / Math.PI), maxLight * normalizedRadius),
    };
  });

  return (
    <GestureDetector gesture={dragGesture}>
      <View testID="color-picker-view" accessibilityRole="adjustable" accessibilityLabel="Color picker view" style={[styles.container, { width: size, height: size, borderRadius, backgroundColor: surfaceColor }]}>
        {showDotPattern && DOT_PATTERN_EFFECT ? (
          <Canvas opaque={false} android={{ surfaceType: 'TextureView' }} pointerEvents="none" style={[StyleSheet.absoluteFill, styles.wheel, styles.transparentCanvas]}>
            <Rect x={0} y={0} width={size} height={size}>
              <Shader
                source={DOT_PATTERN_EFFECT}
                uniforms={{
                  spacing: 10,
                  dotRadius: 1.5,
                  isDark: colorScheme === 'dark' ? 1 : 0,
                  surfaceOpacity: translucentSurface ? 0.38 : 1,
                }}
              />
            </Rect>
          </Canvas>
        ) : null}
        {showColorWheel && COLOR_WHEEL_EFFECT ? (
          <Canvas opaque={false} android={{ surfaceType: 'TextureView' }} pointerEvents="none" style={[StyleSheet.absoluteFill, styles.wheel, styles.transparentCanvas]}>
            <Rect x={0} y={0} width={size} height={size}>
              <Shader
                source={COLOR_WHEEL_EFFECT}
                uniforms={{
                  dimensions: [size, size],
                  radius: wheelRadius,
                  minLight: minLight / 100,
                  maxLight: maxLight / 100,
                }}
              />
            </Rect>
          </Canvas>
        ) : null}

        {numPoints >= 2 ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.secondaryMarker, firstMarkerStyle, { width: markerSize * 0.6, height: markerSize * 0.6 }]}
          />
        ) : null}

        <Animated.View
          pointerEvents="none"
          style={[styles.primaryMarker, mainMarkerStyle, { width: markerSize, height: markerSize }]}
        />

        {numPoints >= 3 ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.secondaryMarker, lastMarkerStyle, { width: markerSize * 0.6, height: markerSize * 0.6 }]}
          />
        ) : null}
      </View>
    </GestureDetector>
  );
});

const styles = StyleSheet.create({
  container: { alignSelf: 'center', position: 'relative', overflow: 'hidden', backgroundColor: '#F0F4F8' },
  wheel: { borderRadius: 999 },
  transparentCanvas: { backgroundColor: 'transparent' },
  primaryMarker: { position: 'absolute', borderRadius: 999, borderWidth: 3, borderColor: 'rgba(255,255,255,0.92)' },
  secondaryMarker: { position: 'absolute', borderRadius: 999, borderWidth: 2, borderColor: 'rgba(255,255,255,0.85)' },
});