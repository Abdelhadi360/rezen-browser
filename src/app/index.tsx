import { BrowserScreen } from '@/components/browser/browser-screen';
import { OnboardingScreen } from '@/components/onboarding/onboarding-screen';
import { ONBOARDING_COMPLETED_KEY } from '@/constants/onboarding';
import { Colors } from '@/constants/theme';
import { useSheetAppearance } from '@/hooks/sheet-appearance';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

export default function HomeScreen() {
  const { colorScheme } = useSheetAppearance();
  const colors = Colors[colorScheme];
  const [isReady, setIsReady] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(ONBOARDING_COMPLETED_KEY)
      .then((completed) => setNeedsOnboarding(completed !== 'true'))
      .catch(() => setNeedsOnboarding(true))
      .finally(() => setIsReady(true));
  }, []);

  if (!isReady) return <View style={[styles.loading, { backgroundColor: colors.background }]} />;
  if (needsOnboarding) return <OnboardingScreen onFinish={() => setNeedsOnboarding(false)} />;
  return <BrowserScreen />;
}

const styles = StyleSheet.create({ loading: { flex: 1, backgroundColor: '#FFFFFF' } });
