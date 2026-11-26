import { Canvas, Rect, Shader, Skia } from '@shopify/react-native-skia';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

const grainEffect = Skia.RuntimeEffect.Make(`
half4 main(float2 position) {
  float value = fract(sin(dot(floor(position), float2(12.9898, 78.233))) * 43758.5453);
  return half4(0.08, 0.06, 0.05, value * 0.09);
}
`);

export function GrainOverlay() {
  const { width, height } = useWindowDimensions();
  if (!grainEffect) return null;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Canvas style={StyleSheet.absoluteFill}>
        <Rect x={0} y={0} width={width} height={height}>
          <Shader source={grainEffect} uniforms={{}} />
        </Rect>
      </Canvas>
    </View>
  );
}
