import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurTargetView } from 'expo-blur';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Button, Label, RadioGroup, Switch } from 'heroui-native';
import { BookOpen, Check, ChevronLeft, Globe2, MessageCircle, RotateCcw } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import appConfig from '../../app.json';
import { isDefaultBrowser, requestDefaultBrowser } from '../../modules/default-browser/src';
import { AppThemeGrain } from '../components/browser/app-theme-grain';
import { PressFeedback } from '../components/ui/press-feedback';
import { isSearchEngine, SEARCH_ENGINES, type SearchEngine } from '../constants/search-engines';
import { AppThemeTint, Colors, resolveAppThemeTint, tintThemeColor } from '../constants/theme';
import { useSheetAppearance, type SheetAppearance } from '../hooks/sheet-appearance';

const SEARCH_ENGINE_KEY = 'thermal.browser.search-engine.v1';
const REPOSITORY_URL = 'https://github.com/Abdelhadi360/rezen-browser';
export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { appearance, setAppearance, themeMode, setThemeMode, colorScheme, statusBarVisible, setStatusBarVisible, appThemeColor, appGrainAmount } = useSheetAppearance();
  const baseColors = Colors[colorScheme];
  const appTint = resolveAppThemeTint(appThemeColor, colorScheme);
  const colors = {
    ...baseColors,
    background: tintThemeColor(baseColors.background, appTint, 0.14),
    headerBackground: tintThemeColor(baseColors.surfaceElevated, appTint, 0.24),
    backgroundElement: tintThemeColor(baseColors.backgroundElement, appTint, AppThemeTint.selected),
    surface: appTint
      ? tintThemeColor(baseColors.surface, appTint, 0.3)
      : baseColors.surfaceElevated,
    selectedSurface: appTint
      ? tintThemeColor(tintThemeColor(baseColors.surface, appTint, 0.3), '#000000', colorScheme === 'light' ? 0.15 : AppThemeTint.selected)
      : baseColors.backgroundElement,
    surfaceElevated: tintThemeColor(baseColors.surfaceElevated, appTint, AppThemeTint.surface),
  };
  const [searchEngine, setSearchEngine] = useState<SearchEngine>('Google');
  const [isRequestingDefault, setIsRequestingDefault] = useState(false);
  const [defaultBrowserMessage, setDefaultBrowserMessage] = useState('');
  const aboutRowCount = defaultBrowserMessage ? 6 : 5;
  const blurTargetRef = useRef<ComponentRef<typeof View> | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(SEARCH_ENGINE_KEY).then((saved) => {
      if (saved && isSearchEngine(saved)) setSearchEngine(saved);
    }).catch(() => undefined);
  }, []);

  function chooseSearchEngine(engine: SearchEngine) {
    setSearchEngine(engine);
    AsyncStorage.setItem(SEARCH_ENGINE_KEY, engine).catch(() => undefined);
  }

  async function setDefaultBrowser() {
    if (Platform.OS !== 'android') {
      setDefaultBrowserMessage('On iPhone, choose Settings > Apps > Default Apps > Browser App to select Rezen.');
      return;
    }

    setIsRequestingDefault(true);
    setDefaultBrowserMessage('');
    try {
      if (await isDefaultBrowser()) {
        setDefaultBrowserMessage('Rezen is already your default browser.');
      } else if (await requestDefaultBrowser()) {
        setDefaultBrowserMessage('Rezen is now your default browser.');
      } else {
        setDefaultBrowserMessage('No change made. You can choose Rezen in Android Settings.');
      }
    } catch {
      setDefaultBrowserMessage('Could not open the browser chooser. Try again in Android Settings.');
    } finally {
      setIsRequestingDefault(false);
    }
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppThemeGrain amount={appGrainAmount} />
      <BlurTargetView ref={blurTargetRef} style={styles.scrollTarget}>
        <ScrollView
          style={styles.sectionsScroll}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.sections, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, styles.vollkorn, { color: colors.text }]}>Search</Text>
            <RadioGroup
              value={searchEngine}
              onValueChange={(engine) => {
                if (isSearchEngine(engine)) chooseSearchEngine(engine);
              }}
              style={styles.options}>
              {SEARCH_ENGINES.map((engine, index) => {
                const selected = searchEngine === engine.name;
                return (
                  <PressFeedback key={engine.name} borderStyle={rowCorners(index, SEARCH_ENGINES.length)}>
                    {({ onPressIn, onPressOut }) => <RadioGroup.Item
                    value={engine.name}
                    onPressIn={onPressIn}
                    onPressOut={onPressOut}
                    style={[styles.option, rowCorners(index, SEARCH_ENGINES.length), { backgroundColor: selected ? colors.selectedSurface : colors.surface }]}>
                    <View style={styles.searchEngineOption}>
                      <View style={[styles.searchEngineIconTile, { backgroundColor: engine.iconBackground }]}>
                        <Image
                          source={{ uri: `https://www.google.com/s2/favicons?domain=${engine.domain}&sz=64` }}
                          style={styles.searchEngineIcon}
                          contentFit="contain"
                          cachePolicy="disk"
                          accessibilityLabel={`${engine.name} icon`}
                        />
                      </View>
                      <Label>{engine.name}</Label>
                    </View>
                    </RadioGroup.Item>}
                  </PressFeedback>
                );
              })}
            </RadioGroup>
          </View>

          <View style={styles.section}>
            <Text style={[styles.sectionTitle, styles.vollkorn, { color: colors.text }]}>Panels</Text>
            <RadioGroup
              value={appearance}
              onValueChange={(value) => {
                if (value === 'normal' || value === 'blur') setAppearance(value as SheetAppearance);
              }}
              style={styles.options}>
              {(['normal', 'blur'] as const).map((option, index) => (
                <PressFeedback key={option} borderStyle={rowCorners(index, 2)}>
                  {({ onPressIn, onPressOut }) => <RadioGroup.Item
                    value={option}
                    onPressIn={onPressIn}
                    onPressOut={onPressOut}
                    style={[styles.option, rowCorners(index, 2), { backgroundColor: appearance === option ? colors.selectedSurface : colors.surface }]}>
                    <Label>{option === 'normal' ? 'Normal' : 'Blur (Experimental)'}</Label>
                  </RadioGroup.Item>}
                </PressFeedback>
              ))}
            </RadioGroup>
          </View>

          <View style={styles.section}>
            <Text style={[styles.sectionTitle, styles.vollkorn, { color: colors.text }]}>Appearance</Text>
            <View style={styles.options}>
              <RadioGroup
                value={themeMode}
                onValueChange={(value) => {
                  if (value === 'system' || value === 'light' || value === 'dark') setThemeMode(value);
                }}
                style={styles.optionGroup}>
                {(['system', 'light', 'dark'] as const).map((mode, index) => (
                  <PressFeedback key={mode} borderStyle={rowCorners(index, 4)}>
                    {({ onPressIn, onPressOut }) => <RadioGroup.Item
                      value={mode}
                      onPressIn={onPressIn}
                      onPressOut={onPressOut}
                      style={[styles.option, rowCorners(index, 4), { backgroundColor: themeMode === mode ? colors.selectedSurface : colors.surface }]}>
                      <Label>{mode[0].toUpperCase() + mode.slice(1)}</Label>
                    </RadioGroup.Item>}
                  </PressFeedback>
                ))}
              </RadioGroup>
              <View style={[styles.statusBarOption, rowCorners(3, 4), { backgroundColor: colors.surface }]}>
                <Text style={[styles.statusBarLabel, { color: colors.text }]}>Show status bar</Text>
                <Switch
                  isSelected={statusBarVisible}
                  onSelectedChange={setStatusBarVisible}
                  accessibilityLabel="Show status bar across the app"
                />
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={[styles.sectionTitle, styles.vollkorn, { color: colors.text }]}>About</Text>
            <View style={styles.options}>
              <View style={[styles.versionRow, rowCorners(0, aboutRowCount), { backgroundColor: colors.surface }]}>
                <Text style={[styles.aboutLabel, { color: colors.text }]}>Rezen Browser</Text>
                <Text style={[styles.versionText, { color: colors.textSecondary }]}>Version {appConfig.expo.version}</Text>
              </View>
              <PressFeedback borderStyle={rowCorners(1, aboutRowCount)}>
                {({ onPressIn, onPressOut }) => <Pressable
                  accessibilityRole="button"
                  onPressIn={onPressIn}
                  onPressOut={onPressOut}
                  onPress={() => router.push('/onboarding' as never)}
                  style={[styles.aboutButton, rowCorners(1, aboutRowCount), { backgroundColor: colors.surface }]}>
                  <RotateCcw size={17} color={colors.textSecondary} />
                  <Text style={[styles.aboutActionLabel, { color: colors.text }]}>Show onboarding</Text>
                </Pressable>}
              </PressFeedback>
              <PressFeedback borderStyle={rowCorners(2, aboutRowCount)}>
                {({ onPressIn, onPressOut }) => <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: isRequestingDefault }}
                  disabled={isRequestingDefault}
                  onPressIn={onPressIn}
                  onPressOut={onPressOut}
                  onPress={() => { void setDefaultBrowser(); }}
                  style={[styles.aboutButton, rowCorners(2, aboutRowCount), { backgroundColor: colors.surface }]}>
                  {defaultBrowserMessage.startsWith('Rezen is now') || defaultBrowserMessage.startsWith('Rezen is already')
                    ? <Check size={17} color={colors.textSecondary} />
                    : <Globe2 size={17} color={colors.textSecondary} />}
                  <Text style={[styles.aboutActionLabel, { color: colors.text }]}>{isRequestingDefault ? 'Opening browser chooser...' : 'Set Rezen as default browser'}</Text>
                </Pressable>}
              </PressFeedback>
              {defaultBrowserMessage ? <Text accessibilityLiveRegion="polite" style={[styles.aboutMessage, rowCorners(3, aboutRowCount), { color: colors.textSecondary, backgroundColor: colors.surface }]}>{defaultBrowserMessage}</Text> : null}
              <PressFeedback borderStyle={rowCorners(defaultBrowserMessage ? 4 : 3, aboutRowCount)}>
                {({ onPressIn, onPressOut }) => <Pressable
                  accessibilityRole="button"
                  onPressIn={onPressIn}
                  onPressOut={onPressOut}
                  onPress={() => { void Linking.openURL(`${REPOSITORY_URL}/blob/main/README.md`); }}
                  style={[styles.aboutButton, rowCorners(defaultBrowserMessage ? 4 : 3, aboutRowCount), { backgroundColor: colors.surface }]}>
                  <BookOpen size={17} color={colors.textSecondary} />
                  <Text style={[styles.aboutActionLabel, { color: colors.text }]}>About Rezen</Text>
                </Pressable>}
              </PressFeedback>
              <PressFeedback borderStyle={rowCorners(aboutRowCount - 1, aboutRowCount)}>
                {({ onPressIn, onPressOut }) => <Pressable
                  accessibilityRole="button"
                  onPressIn={onPressIn}
                  onPressOut={onPressOut}
                  onPress={() => { void Linking.openURL(`${REPOSITORY_URL}/issues/new`); }}
                  style={[styles.aboutButton, rowCorners(aboutRowCount - 1, aboutRowCount), { backgroundColor: colors.surface }]}>
                  <MessageCircle size={17} color={colors.textSecondary} />
                  <Text style={[styles.aboutActionLabel, { color: colors.text }]}>Send feedback</Text>
                </Pressable>}
              </PressFeedback>
            </View>
          </View>
        </ScrollView>
      </BlurTargetView>

      <View style={[styles.header, { height: insets.top + 60, paddingTop: insets.top + 8, backgroundColor: colors.headerBackground }]}>
        <Button variant="ghost" size="sm" isIconOnly accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}>
          <ChevronLeft size={19} color={colors.textSecondary} strokeWidth={2} />
        </Button>
        <Text style={[styles.title, styles.vollkorn, { color: colors.text }]}>Settings</Text>
        <View style={styles.headerBalance} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 22 },
  scrollTarget: { flex: 1 },
  header: { position: 'absolute', top: 0, left: -22, right: -22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22 },
  backButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  headerBalance: { width: 42 },
  sectionsScroll: { flex: 1 },
  sections: { paddingBottom: 20 },
  title: { fontSize: 18, fontWeight: '700' },
  section: { marginTop: 28 },
  sectionTitle: { marginBottom: 12, fontSize: 18, fontWeight: '700' },
  vollkorn: { fontFamily: 'Vollkorn' },
  options: { flexDirection: 'column', gap: 4 },
  optionGroup: { flexDirection: 'column', gap: 4 },
  option: { height: 53, minHeight: 53, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, borderRadius: 8 },
  searchEngineOption: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  searchEngineIconTile: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  searchEngineIcon: { width: 20, height: 20, borderRadius: 5 },
  statusBarOption: { height: 53, minHeight: 53, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, borderRadius: 8 },
  statusBarLabel: { fontSize: 14, fontWeight: '500' },
  versionRow: { height: 53, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, borderRadius: 8 },
  aboutLabel: { fontSize: 14, fontWeight: '600' },
  versionText: { fontSize: 12, fontVariant: ['tabular-nums'] },
  aboutButton: { height: 53, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 11, paddingHorizontal: 16, borderRadius: 8 },
  aboutActionLabel: { flexShrink: 1, fontSize: 14, fontWeight: '500' },
  aboutMessage: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, fontSize: 12, lineHeight: 18 },
});

function rowCorners(index: number, count: number) {
  const isFirst = index === 0;
  const isLast = index === count - 1;
  return {
    borderTopLeftRadius: isFirst ? 17 : 8,
    borderTopRightRadius: isFirst ? 17 : 8,
    borderBottomLeftRadius: isLast ? 17 : 8,
    borderBottomRightRadius: isLast ? 17 : 8,
  };
}