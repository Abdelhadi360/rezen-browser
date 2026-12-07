import { Canvas, Rect, Shader, Skia } from '@shopify/react-native-skia';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

export type ColorPickerPosition = { angle: number; radius: number };

type ColorPickerProps = {
  size?: number;
  padding?: number;
  bulletRadius?: number;
  spreadFactor?: number;
  minSpread?: number;
  maxSpread?: number;
  minLight?: number;
  maxLight?: number;
  showColorWheel?: boolean;
  showDotPattern?: boolean;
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

half4 main(float2 position) {
  float2 localPosition = mod(position, float2(spacing, spacing)) - float2(spacing * 0.5);
  float distance = length(localPosition);
  float alpha = 1.0 - smoothstep(dotRadius - 0.6, dotRadius + 0.6, distance);
  return half4(0.48, 0.56, 0.64, alpha * 0.2);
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

export function ColorPicker({
  size = 280,
  padding = 20,
  bulletRadius = 24,
  spreadFactor = 0.4,
  minSpread = Math.PI / 1.5,
  maxSpread = Math.PI / 3,
  minLight = 15,
  maxLight = 90,
  showColorWheel = false,
  showDotPattern = false,
  numPoints = 1,
  emitInitialColorChange = true,
  initialPosition,
  onColorChange,
  onPositionChange,
}: ColorPickerProps) {
  const wheelRadius = size / 2 - padding;
  const [markerColors, setMarkerColors] = useState(() => {
    const angle = initialPosition?.angle ?? -Math.PI / 2;
    const radius = initialPosition?.radius ?? 0.7;
    const spread = (minSpread + (maxSpread - minSpread) * Math.pow(radius, 3)) * spreadFactor;
    const lightness = maxLight * radius;
    return [
      hslToHex(((angle + spread) * 180) / Math.PI, 100, lightness),
      hslToHex((angle * 180) / Math.PI, 100, lightness),
      hslToHex(((angle - spread) * 180) / Math.PI, 100, lightness),
    ];
  });
  const angle = useSharedValue(initialPosition?.angle ?? -Math.PI / 2);
  const radius = useSharedValue(wheelRadius * (initialPosition?.radius ?? 0.7));

  function updateMarkerColors(nextAngle: number, nextRadius: number) {
    const normalizedRadius = nextRadius / wheelRadius;
    const spread = (minSpread + (maxSpread - minSpread) * Math.pow(normalizedRadius, 3)) * spreadFactor;
    const lightness = maxLight * normalizedRadius;
    const colors = [
      hslToHex(((nextAngle + spread) * 180) / Math.PI, 100, lightness),
      hslToHex((nextAngle * 180) / Math.PI, 100, lightness),
      hslToHex(((nextAngle - spread) * 180) / Math.PI, 100, lightness),
    ];
    setMarkerColors(colors);
    if (emitInitialColorChange || onColorChange) {
      const points = numPoints <= 1 ? [colors[1]] : numPoints === 2 ? [colors[0], colors[1]] : colors;
      onColorChange?.(points);
    }
  }

  const updateMarkers = (x: number, y: number) => {
    'worklet';
    const offsetX = x - size / 2;
    const offsetY = y - size / 2;
    const nextRadius = Math.max(0, Math.min(wheelRadius, Math.sqrt(offsetX * offsetX + offsetY * offsetY)));
    let nextAngle = Math.atan2(offsetY, offsetX);
    if (nextAngle < 0) nextAngle += Math.PI * 2;
    // eslint-disable-next-line react-hooks/immutability
    angle.value = nextAngle;
    // eslint-disable-next-line react-hooks/immutability
    radius.value = nextRadius;
    runOnJS(updateMarkerColors)(nextAngle, nextRadius);
  };

  const dragGesture = Gesture.Pan()
    .minDistance(0)
    .onBegin((event) => {
      updateMarkers(event.x, event.y);
    })
    .onUpdate((event) => {
      updateMarkers(event.x, event.y);
    })
    .onEnd(() => {
      if (onPositionChange) {
        runOnJS(onPositionChange)({ angle: angle.value, radius: radius.value / wheelRadius });
      }
    });

  const centerX = size / 2;
  const centerY = size / 2;
  const markerSize = bulletRadius * 2;
  const firstMarkerStyle = useAnimatedStyle(() => {
    const normalizedRadius = radius.value / wheelRadius;
    const spread = (minSpread + (maxSpread - minSpread) * Math.pow(normalizedRadius, 3)) * spreadFactor;
    const markerAngle = angle.value + spread;
    return { left: centerX + Math.cos(markerAngle) * radius.value - markerSize * 0.3, top: centerY + Math.sin(markerAngle) * radius.value - markerSize * 0.3 };
  });
  const mainMarkerStyle = useAnimatedStyle(() => ({
    left: centerX + Math.cos(angle.value) * radius.value - bulletRadius,
    top: centerY + Math.sin(angle.value) * radius.value - bulletRadius,
  }));
  const lastMarkerStyle = useAnimatedStyle(() => {
    const normalizedRadius = radius.value / wheelRadius;
    const spread = (minSpread + (maxSpread - minSpread) * Math.pow(normalizedRadius, 3)) * spreadFactor;
    const markerAngle = angle.value - spread;
    return { left: centerX + Math.cos(markerAngle) * radius.value - markerSize * 0.3, top: centerY + Math.sin(markerAngle) * radius.value - markerSize * 0.3 };
  });

  return (
    <GestureDetector gesture={dragGesture}>
      <View accessibilityRole="adjustable" accessibilityLabel="Color picker" style={[styles.container, { width: size, height: size }]}>
        {showDotPattern && DOT_PATTERN_EFFECT ? (
          <Canvas pointerEvents="none" style={[StyleSheet.absoluteFill, styles.wheel]}>
            <Rect x={0} y={0} width={size} height={size}>
              <Shader source={DOT_PATTERN_EFFECT} uniforms={{ spacing: 10, dotRadius: 1 }} />
            </Rect>
          </Canvas>
        ) : null}
        {showColorWheel && COLOR_WHEEL_EFFECT ? (
          <Canvas pointerEvents="none" style={[StyleSheet.absoluteFill, styles.wheel]}>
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
            style={[styles.secondaryMarker, firstMarkerStyle, { width: markerSize * 0.6, height: markerSize * 0.6, backgroundColor: markerColors[0] }]}
          />
        ) : null}

        <Animated.View
          pointerEvents="none"
          style={[styles.primaryMarker, mainMarkerStyle, { width: markerSize, height: markerSize, backgroundColor: markerColors[1] }]}
        />

        {numPoints >= 3 ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.secondaryMarker, lastMarkerStyle, { width: markerSize * 0.6, height: markerSize * 0.6, backgroundColor: markerColors[2] }]}
          />
        ) : null}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  container: { alignSelf: 'center', position: 'relative', overflow: 'hidden', borderRadius: 18, backgroundColor: '#F0F4F8' },
  wheel: { borderRadius: 999 },
  primaryMarker: { position: 'absolute', borderRadius: 999, borderWidth: 3, borderColor: 'rgba(255,255,255,0.92)' },
  secondaryMarker: { position: 'absolute', borderRadius: 999, borderWidth: 2, borderColor: 'rgba(255,255,255,0.85)' },
});