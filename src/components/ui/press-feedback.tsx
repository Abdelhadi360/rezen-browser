import type { ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

type PressFeedbackHandlers = {
  onPressIn: () => void;
  onPressOut: () => void;
};

type PressFeedbackProps = {
  children: (handlers: PressFeedbackHandlers) => ReactNode;
  borderRadius?: number;
  borderStyle?: StyleProp<ViewStyle>;
  scale?: number;
  style?: StyleProp<ViewStyle>;
};

export function PressFeedback({ children, borderRadius = 8, borderStyle, scale = 0.985, style }: PressFeedbackProps) {
  const progress = useSharedValue(0);
  const motionStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - (1 - scale) * progress.value }],
  }));
  const dimStyle = useAnimatedStyle(() => ({ opacity: 0.12 * progress.value }));
  const onPressIn = () => {
    // eslint-disable-next-line react-hooks/immutability
    progress.value = withTiming(1, { duration: 110, easing: Easing.out(Easing.cubic) });
  };
  const onPressOut = () => {
    // eslint-disable-next-line react-hooks/immutability
    progress.value = withTiming(0, { duration: 200, easing: Easing.out(Easing.cubic) });
  };

  return (
    <Animated.View style={[styles.container, { borderRadius }, borderStyle, style, motionStyle]}>
      {children({ onPressIn, onPressOut })}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dim, { borderRadius }, borderStyle, dimStyle]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { position: 'relative', overflow: 'hidden' },
  dim: { backgroundColor: '#000000' },
});
