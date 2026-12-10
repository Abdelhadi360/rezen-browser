import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurTargetView, BlurView } from 'expo-blur';
import { router } from 'expo-router';
import { Button, Label, Radio, RadioGroup, Switch } from 'heroui-native';
import { ArrowRight, BookOpen, ChevronLeft, MessageCircle } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import appConfig from '../../app.json';
import { Colors, resolveAppThemeTint, tintThemeColor } from '../constants/theme';
import { useSheetAppearance, type SheetAppearance } from '../hooks/sheet-appearance';

const SEARCH_ENGINE_KEY = 'thermal.browser.search-engine.v1';
const REPOSITORY_URL = 'https://github.com/Abdelhadi360/rezen-browser';
const SEARCH_ENGINES = ['Google', 'DuckDuckGo', 'Bing'] as const;
type SearchEngine = (typeof SEARCH_ENGINES)[number];

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { appearance, setAppearance, themeMode, setThemeMode, colorScheme, statusBarVisible, setStatusBarVisible, appThemeColor } = useSheetAppearance();
  const baseColors = Colors[colorScheme];
  const appTint = resolveAppThemeTint(appThemeColor, colorScheme);
  const colors = {
    ...baseColors,
    backgroundElement: tintThemeColor(baseColors.backgroundElement, appTint, 0.34),
    surface: tintThemeColor(baseColors.surface, appTint, 0.3),
    surfaceElevated: tintThemeColor(baseColors.surfaceElevated, appTint, 0.32),
  };
  const [searchEngine, setSearchEngine] = useState<SearchEngine>('Google');
  const blurTargetRef = useRef<ComponentRef<typeof View> | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(SEARCH_ENGINE_KEY).then((saved) => {
      if (SEARCH_ENGINES.includes(saved as SearchEngine)) setSearchEngine(saved as SearchEngine);
    }).catch(() => undefined);
  }, []);

  function chooseSearchEngine(engine: SearchEngine) {
    setSearchEngine(engine);
    AsyncStorage.setItem(SEARCH_ENGINE_KEY, engine).catch(() => undefined);
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <BlurTargetView ref={blurTargetRef} style={styles.scrollTarget}>
        <ScrollView
          style={styles.sectionsScroll}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.sections, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Search</Text>
            <Text style={[styles.description, { color: colors.textSecondary }]}>Choose where searches from the address field go.</Text>
            <RadioGroup
              value={searchEngine}
              onValueChange={(engine) => {
                if (SEARCH_ENGINES.includes(engine as SearchEngine)) chooseSearchEngine(engine as SearchEngine);
              }}
              style={[styles.options, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {SEARCH_ENGINES.map((engine) => {
                const selected = searchEngine === engine;
                return (
                  <RadioGroup.Item
                    key={engine}
                    value={engine}
                    style={[styles.option, { borderBottomColor: colors.border }, selected && { backgroundColor: colors.backgroundElement }]}>
                    <Label>{engine}</Label>
                    <Radio />
                  </RadioGroup.Item>
                );
              })}
            </RadioGroup>
          </View>

          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Panels</Text>
            <Text style={[styles.description, { color: colors.textSecondary }]}>Choose the background used by sheets and popovers.</Text>
            <RadioGroup
              value={appearance}
              onValueChange={(value) => {
                if (value === 'normal' || value === 'blur') setAppearance(value as SheetAppearance);
              }}
              style={[styles.options, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {(['normal', 'blur'] as const).map((option, index) => (
                <RadioGroup.Item
                  key={option}
                  value={option}
                  style={[styles.option, { borderBottomColor: colors.border }, index === 1 && styles.lastOption, appearance === option && { backgroundColor: colors.backgroundElement }]}>
                  <Label>{option === 'normal' ? 'Normal' : 'Blur (Experimental)'}</Label>
                  <Radio />
                </RadioGroup.Item>
              ))}
            </RadioGroup>
          </View>

          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Appearance</Text>
            <Text style={[styles.description, { color: colors.textSecondary }]}>Choose how Rezen looks.</Text>
            <RadioGroup
              value={themeMode}
              onValueChange={(value) => {
                if (value === 'system' || value === 'light' || value === 'dark') setThemeMode(value);
              }}
              style={[styles.options, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {(['system', 'light', 'dark'] as const).map((mode, index) => (
                <RadioGroup.Item
                  key={mode}
                  value={mode}
                  style={[styles.option, { borderBottomColor: colors.border }, index === 2 && styles.lastOption, themeMode === mode && { backgroundColor: colors.backgroundElement }]}>
                  <Label>{mode[0].toUpperCase() + mode.slice(1)}</Label>
                  <Radio />
                </RadioGroup.Item>
              ))}
            </RadioGroup>
            <View style={styles.statusBarOption}>
              <Text style={[styles.statusBarLabel, { color: colors.text }]}>Show status bar</Text>
              <Switch
                isSelected={statusBarVisible}
                onSelectedChange={setStatusBarVisible}
                accessibilityLabel="Show status bar across the app"
              />
            </View>
          </View>

          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Getting started</Text>
            <Button
              variant="secondary"
              onPress={() => router.push('/onboarding' as never)}
              style={styles.gradientButton}>
              <Button.Label style={{ color: colors.text }}>Show onboarding</Button.Label>
              <ArrowRight size={17} color={colors.textSecondary} strokeWidth={2} />
            </Button>
          </View>

          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>About</Text>
            <View style={[styles.aboutPanel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.versionRow}>
                <Text style={[styles.aboutLabel, { color: colors.text }]}>Rezen Browser</Text>
                <Text style={[styles.versionText, { color: colors.textSecondary }]}>Version {appConfig.expo.version}</Text>
              </View>
              <Button
                variant="ghost"
                size="md"
                onPress={() => { void Linking.openURL(`${REPOSITORY_URL}/blob/main/README.md`); }}
                style={[styles.aboutButton, { borderTopColor: colors.border }]}>
                <BookOpen size={17} color={colors.textSecondary} />
                <Button.Label style={{ color: colors.text }}>About Rezen</Button.Label>
                <ArrowRight size={16} color={colors.textSecondary} />
              </Button>
              <Button
                variant="ghost"
                size="md"
                onPress={() => { void Linking.openURL(`${REPOSITORY_URL}/issues/new`); }}
                style={[styles.aboutButton, { borderTopColor: colors.border }]}>
                <MessageCircle size={17} color={colors.textSecondary} />
                <Button.Label style={{ color: colors.text }}>Send feedback</Button.Label>
                <ArrowRight size={16} color={colors.textSecondary} />
              </Button>
            </View>
          </View>
        </ScrollView>
      </BlurTargetView>

      {appearance === 'blur' ? (
        <BlurView
          blurTarget={Platform.OS === 'android' ? blurTargetRef : undefined}
          blurMethod={Platform.OS === 'android' ? 'dimezisBlurViewSdk31Plus' : undefined}
          intensity={72}
          tint={colorScheme === 'dark' ? 'dark' : 'light'}
          pointerEvents="none"
          style={[styles.headerBlur, { height: insets.top + 60 }]}
        />
      ) : null}

      <View style={[styles.header, { height: insets.top + 60, paddingTop: insets.top + 8, backgroundColor: appearance === 'normal' ? colors.background : 'transparent' }]}>
        <Button variant="ghost" size="sm" isIconOnly accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}>
          <ChevronLeft size={19} color={colors.textSecondary} strokeWidth={2} />
        </Button>
        <Text style={[styles.title, { color: colors.text }]}>Settings</Text>
        <View style={styles.headerBalance} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 22 },
  scrollTarget: { flex: 1 },
  header: { position: 'absolute', top: 0, left: -22, right: -22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22 },
  headerBlur: { position: 'absolute', top: 0, left: -22, right: -22 },
  backButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  headerBalance: { width: 42 },
  sectionsScroll: { flex: 1 },
  sections: { paddingBottom: 20 },
  title: { fontSize: 18, fontWeight: '700' },
  section: { marginTop: 31 },
  sectionTitle: { fontSize: 13, fontWeight: '700' },
  description: { marginTop: 5, marginBottom: 13, fontSize: 12, lineHeight: 18 },
  options: { overflow: 'hidden', flexDirection: 'column', gap: 0, borderRadius: 17, borderWidth: 1 },
  option: { height: 53, minHeight: 53, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  lastOption: { borderBottomWidth: 0 },
  statusBarOption: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, marginTop: 8 },
  statusBarLabel: { fontSize: 14, fontWeight: '500' },
  gradientButton: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, borderRadius: 10 },
  aboutPanel: { overflow: 'hidden', borderRadius: 17, borderWidth: 1 },
  versionRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16 },
  aboutLabel: { fontSize: 14, fontWeight: '600' },
  versionText: { fontSize: 12, fontVariant: ['tabular-nums'] },
  aboutButton: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 11, paddingHorizontal: 16, borderTopWidth: StyleSheet.hairlineWidth },
});