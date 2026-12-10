import { Canvas, Rect, Shader, Skia } from '@shopify/react-native-skia';
import { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

const APP_GRAIN_EFFECT = Skia.RuntimeEffect.Make(`
uniform float amount;
half4 main(float2 position) {
  float value = fract(sin(dot(floor(position), float2(12.9898, 78.233))) * 43758.5453);
  return half4(0.08, 0.06, 0.05, value * amount * 0.28);
}
`);

export const AppThemeGrain = memo(function AppThemeGrain({ amount, borderRadius = 0 }: { amount: number; borderRadius?: number }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  if (amount <= 0 || !APP_GRAIN_EFFECT) return null;

  return (
    <View
      pointerEvents="none"
      onLayout={({ nativeEvent }) => {
        const { width, height } = nativeEvent.layout;
        if (width !== size.width || height !== size.height) setSize({ width, height });
      }}
      style={[StyleSheet.absoluteFill, borderRadius > 0 && { borderRadius, overflow: 'hidden' }]}>
      <Canvas style={StyleSheet.absoluteFill}>
        <Rect x={0} y={0} width={size.width} height={size.height}>
          <Shader source={APP_GRAIN_EFFECT} uniforms={{ amount }} />
        </Rect>
      </Canvas>
    </View>
  );
});
