import { Image } from 'expo-image';
import { ArrowLeft, ArrowRight, Check, ChevronDown, Command, ExternalLink, Globe2, Layers2, Search, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import rezenDefault from '../../../assets/app-icons/rezen-default.png';
import rezenGrass from '../../../assets/app-icons/rezen-grass.png';
import rezenGreen from '../../../assets/app-icons/rezen-green.png';
import { isDefaultBrowser, requestDefaultBrowser } from '../../../modules/default-browser/src';
import { GrainOverlay } from './grain-overlay';

const PAGES = [
  {
    title: 'Search the whole web with @',
    description: 'Type @, choose a site, and search right from the address bar.',
    color: '#D96F7A',
    kind: 'search',
  },
  {
    title: 'Peek before you open',
    description: 'Long-press any link to preview it without leaving your page.',
    color: '#70C5D1',
    kind: 'preview',
  },
  {
    title: 'Two pages, one view',
    description: 'Put pages side by side and keep both in reach.',
    color: '#87B977',
    kind: 'split',
  },
  {
    title: 'Make Rezen your browser',
    description: 'Choose Rezen as your phone\'s default browser to open links here.',
    color: '#A17DA9',
    kind: 'default',
  },
] as const;

export function FeatureOnboarding({ onFinish, onBack }: { onFinish: () => void; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [isRequestingDefault, setIsRequestingDefault] = useState(false);
  const [defaultMessage, setDefaultMessage] = useState('');

  function handleMomentumEnd(event: NativeSyntheticEvent<NativeScrollEvent>) {
    setPageIndex(Math.max(0, Math.min(PAGES.length - 1, Math.round(event.nativeEvent.contentOffset.x / width))));
  }

  function moveTo(index: number) {
    scrollRef.current?.scrollTo({ x: width * index, animated: true });
    setPageIndex(index);
  }

  async function handleDefaultRequest() {
    if (Platform.OS !== 'android') {
      setDefaultMessage('On iPhone, choose Settings > Apps > Default Apps > Browser App to select Rezen.');
      return;
    }

    setIsRequestingDefault(true);
    setDefaultMessage('');
    try {
      if (await isDefaultBrowser()) {
        onFinish();
        return;
      }
      if (await requestDefaultBrowser()) {
        onFinish();
      } else {
        setDefaultMessage('No change made. You can set Rezen as default later in Android Settings.');
      }
    } catch {
      setDefaultMessage('Could not open the browser chooser. You can change this later in Android Settings.');
    } finally {
      setIsRequestingDefault(false);
    }
  }

  return (
    <View style={[styles.root, { width, height }]}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleMomentumEnd}
        scrollEventThrottle={16}
        style={StyleSheet.absoluteFill}>
        {PAGES.map((item, index) => (
          <View
            key={item.kind}
            style={[
              styles.page,
              { width, height, backgroundColor: item.color, paddingTop: insets.top + 44 },
            ]}>
            <GrainOverlay />
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.description}>{item.description}</Text>
            <FeatureArtwork kind={item.kind} width={width} />
            {index === 3 && defaultMessage ? (
              <Text accessibilityLiveRegion="polite" style={styles.defaultMessage}>{defaultMessage}</Text>
            ) : null}
          </View>
        ))}
      </ScrollView>

      <View pointerEvents="box-none" style={[styles.footerWrap, { paddingBottom: insets.bottom + 14 }]}>
        <Svg width="100%" height={25} viewBox="0 0 400 25" preserveAspectRatio="none" style={styles.wave}>
          <Path d="M0 13 C10 1 18 1 28 13 S46 25 56 13 S74 1 84 13 S102 25 112 13 S130 1 140 13 S158 25 168 13 S186 1 196 13 S214 25 224 13 S242 1 252 13 S270 25 280 13 S298 1 308 13 S326 25 336 13 S354 1 364 13 S382 25 400 12 L400 25 L0 25 Z" fill="#FFF0EB" />
        </Svg>
        <View style={styles.footer}>
          <View style={styles.footerTop}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={pageIndex === 0 ? 'Back to welcome' : 'Previous page'}
              onPress={() => pageIndex === 0 ? onBack() : moveTo(pageIndex - 1)}
              style={styles.backButton}>
              <ArrowLeft size={22} color="#26252B" strokeWidth={2} />
            </Pressable>
            <View style={styles.dots} accessibilityLabel={`Page ${pageIndex + 1} of ${PAGES.length}`}>
              {PAGES.map((item, index) => (
                <View key={item.kind} style={[styles.dot, index === pageIndex && styles.activeDot]} />
              ))}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={pageIndex === PAGES.length - 1 ? 'Set Rezen as default browser' : 'Next page'}
              disabled={isRequestingDefault}
              onPress={() => pageIndex === PAGES.length - 1 ? void handleDefaultRequest() : moveTo(pageIndex + 1)}
              style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed, isRequestingDefault && styles.disabled]}>
              {pageIndex === PAGES.length - 1
                ? <Globe2 size={20} color="#FFFFFF" />
                : <ArrowRight size={22} color="#FFFFFF" />}
              <Text style={styles.primaryLabel}>
                {isRequestingDefault ? 'Opening...' : pageIndex === PAGES.length - 1 ? 'Make default' : 'Next'}
              </Text>
            </Pressable>
          </View>
          {pageIndex === PAGES.length - 1 ? (
            <Pressable accessibilityRole="button" onPress={onFinish} style={styles.skipButton}>
              <Text style={styles.skipLabel}>{Platform.OS === 'ios' ? 'Continue to Settings later' : 'Not now'}</Text>
            </Pressable>
          ) : <View style={styles.footerSpacer} />}
        </View>
      </View>
    </View>
  );
}

function FeatureArtwork({ kind, width }: { kind: typeof PAGES[number]['kind']; width: number }) {
  const cardWidth = Math.min(width - 48, 390);

  if (kind === 'search') {
    return (
      <View style={[styles.artwork, { width: cardWidth }]}>
        <View style={styles.searchBar}>
          <Search size={20} color="#5B5B61" />
          <Text style={styles.searchText}><Text style={styles.atSymbol}>@</Text>wiki</Text>
          <X size={17} color="#A2A1A7" />
        </View>
        <Text style={styles.mockCaption}>SEARCH WITH</Text>
        <View style={styles.providerRow}>
          <View style={styles.providerPill}><Globe2 size={16} color="#315DE8" /><Text style={styles.providerName}>Google</Text></View>
          <View style={styles.providerPill}><Search size={16} color="#6A4BC8" /><Text style={styles.providerName}>Wikipedia</Text></View>
          <View style={styles.providerPill}><Command size={16} color="#168A73" /><Text style={styles.providerName}>ChatGPT</Text></View>
        </View>
        <View style={styles.queryRow}><Text style={styles.queryText}>best places to wander</Text><ArrowRight size={19} color="#76747D" /></View>
      </View>
    );
  }

  if (kind === 'preview') {
    return (
      <View style={[styles.previewArtwork, { width: cardWidth }]}>
        <View style={styles.previewPage}>
          <View style={styles.siteHeader}><Text style={styles.siteName}>Out West</Text><Text style={styles.siteNav}>THINGS TO DO     EAT & DRINK</Text></View>
          <View style={styles.rule} />
          <Text style={styles.category}>OUTDOORS</Text>
          <Text style={styles.articleTitle}>A Guide to LA's Best Hiking Trails</Text>
          <Text style={styles.articleDate}>JULY 17, 2025</Text>
          <Image source={rezenGrass} style={styles.articleImage} contentFit="cover" />
        </View>
        <View style={styles.previewToast}>
          <Image source={rezenDefault} style={styles.smallAppIcon} contentFit="cover" />
          <View style={styles.previewToastCopy}><Text style={styles.previewEyebrow}>LINK PREVIEW</Text><Text style={styles.previewDomain}>outwest.com</Text></View>
          <ExternalLink size={19} color="#34323A" />
        </View>
      </View>
    );
  }

  if (kind === 'split') {
    return (
      <View style={[styles.splitArtwork, { width: cardWidth }]}>
        <View style={styles.splitPane}>
          <View style={styles.fakeBrowserBar}><View style={styles.browserDot} /><View style={styles.fakeAddress} /><ChevronDown size={14} color="#8E9195" /></View>
          <Image source={rezenGrass} style={styles.splitImage} contentFit="cover" />
          <Text style={styles.splitPaneTitle}>Trail guide</Text>
          <View style={styles.fakeLineWide} /><View style={styles.fakeLineNarrow} />
        </View>
        <View style={styles.splitGrip}><Layers2 size={19} color="#5C6067" /></View>
        <View style={styles.splitPane}>
          <View style={styles.fakeBrowserBar}><View style={[styles.browserDot, styles.browserDotBlue]} /><View style={styles.fakeAddress} /><ChevronDown size={14} color="#8E9195" /></View>
          <Image source={rezenGreen} style={styles.splitImage} contentFit="cover" />
          <Text style={styles.splitPaneTitle}>Saved places</Text>
          <View style={styles.fakeLineWide} /><View style={styles.fakeLineNarrow} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.defaultArtwork, { width: cardWidth }]}>
      <Image source={rezenDefault} style={styles.defaultIcon} contentFit="cover" />
      <Text style={styles.defaultAppName}>Rezen</Text>
      <Text style={styles.defaultSubhead}>BROWSER APP</Text>
      <View style={styles.defaultChoice}>
        <View style={styles.radioOuter}><View style={styles.radioInner} /></View>
        <Text style={styles.defaultChoiceText}>Use Rezen for links</Text>
        <Check size={18} color="#315DE8" />
      </View>
      <View style={styles.systemPrompt}>
        <Text style={styles.systemPromptTitle}>Set as your browser?</Text>
        <View style={styles.systemPromptRow}><Text style={styles.systemPromptCancel}>Cancel</Text><Text style={styles.systemPromptConfirm}>Set default</Text></View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden', backgroundColor: '#FFF0EB' },
  page: { flex: 1, alignItems: 'center', paddingHorizontal: 24, overflow: 'hidden' },
  title: { zIndex: 1, width: '100%', maxWidth: 430, color: '#FFFCF8', fontSize: 36, lineHeight: 43, fontWeight: '800', textAlign: 'center' },
  description: { zIndex: 1, maxWidth: 350, marginTop: 15, color: 'rgba(255,252,248,0.9)', fontSize: 17, lineHeight: 25, textAlign: 'center' },
  artwork: { zIndex: 1, marginTop: 48, padding: 21, gap: 18, borderRadius: 28, backgroundColor: '#FFFDF9' },
  searchBar: { height: 58, flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 17, borderRadius: 18, backgroundColor: '#F1F1F2' },
  searchText: { flex: 1, color: '#26252B', fontSize: 21 },
  atSymbol: { color: '#315DE8', fontWeight: '700' },
  mockCaption: { color: '#94939A', fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
  providerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  providerPill: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 11, borderRadius: 20, backgroundColor: '#F7F6F4' },
  providerName: { color: '#303038', fontSize: 13, fontWeight: '600' },
  queryRow: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E1E0DE' },
  queryText: { color: '#74737A', fontSize: 15 },
  previewArtwork: { zIndex: 1, marginTop: 28 },
  previewPage: { overflow: 'hidden', padding: 19, paddingBottom: 17, borderRadius: 25, backgroundColor: '#FFFFFF' },
  siteHeader: { alignItems: 'center', gap: 6, paddingTop: 7, paddingBottom: 12 },
  siteName: { color: '#141414', fontSize: 28, fontWeight: '900' },
  siteNav: { color: '#27272A', fontSize: 9, fontWeight: '800' },
  rule: { height: StyleSheet.hairlineWidth, marginBottom: 14, backgroundColor: '#C8C8C8' },
  category: { color: '#9B9AA0', fontSize: 11, fontWeight: '700' },
  articleTitle: { marginTop: 7, color: '#111111', fontSize: 24, lineHeight: 29, fontWeight: '800' },
  articleDate: { marginTop: 11, color: '#8B8A8D', fontSize: 10, letterSpacing: 1 },
  articleImage: { width: '100%', height: 104, marginTop: 14, borderRadius: 13 },
  previewToast: { position: 'absolute', right: 12, bottom: 17, left: 12, minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: '#FFFFFF', shadowColor: '#25232A', shadowOpacity: 0.14, shadowRadius: 14, elevation: 5 },
  smallAppIcon: { width: 35, height: 35, borderRadius: 9 },
  previewToastCopy: { flex: 1, gap: 3 },
  previewEyebrow: { color: '#9A98A0', fontSize: 9, fontWeight: '700' },
  previewDomain: { color: '#26252B', fontSize: 14, fontWeight: '600' },
  splitArtwork: { zIndex: 1, marginTop: 38, gap: 7, padding: 14, borderRadius: 26, backgroundColor: '#FDFCF9' },
  splitPane: { overflow: 'hidden', padding: 11, borderRadius: 17, backgroundColor: '#FFFFFF' },
  fakeBrowserBar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 9 },
  browserDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#D96F7A' },
  browserDotBlue: { backgroundColor: '#5271DE' },
  fakeAddress: { flex: 1, height: 17, borderRadius: 8, backgroundColor: '#F0F0F1' },
  splitImage: { width: '100%', height: 88, borderRadius: 11 },
  splitPaneTitle: { marginTop: 7, color: '#29282D', fontSize: 13, fontWeight: '700' },
  fakeLineWide: { width: '80%', height: 5, marginTop: 7, borderRadius: 3, backgroundColor: '#E8E7E5' },
  fakeLineNarrow: { width: '54%', height: 5, marginTop: 5, borderRadius: 3, backgroundColor: '#F0EFED' },
  splitGrip: { position: 'absolute', zIndex: 2, top: '47%', left: '42%', width: 56, height: 35, alignItems: 'center', justifyContent: 'center', borderRadius: 18, borderWidth: 2, borderColor: '#FDFCF9', backgroundColor: '#E9EAEB' },
  defaultArtwork: { zIndex: 1, alignItems: 'center', marginTop: 39, padding: 22, borderRadius: 28, backgroundColor: '#FFFFFF' },
  defaultIcon: { width: 90, height: 90, borderRadius: 22 },
  defaultAppName: { marginTop: 12, color: '#202026', fontSize: 24, fontWeight: '800' },
  defaultSubhead: { marginTop: 3, color: '#96949B', fontSize: 10, fontWeight: '700', letterSpacing: 1.2 },
  defaultChoice: { width: '100%', minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 11, marginTop: 23, paddingHorizontal: 13, borderRadius: 14, backgroundColor: '#F5F5F6' },
  radioOuter: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 2, borderColor: '#315DE8' },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#315DE8' },
  defaultChoiceText: { flex: 1, color: '#3A3940', fontSize: 14, fontWeight: '600' },
  systemPrompt: { width: '100%', marginTop: 12, padding: 15, borderRadius: 16, backgroundColor: '#F0EFF2' },
  systemPromptTitle: { color: '#303038', fontSize: 13, fontWeight: '700' },
  systemPromptRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 22, marginTop: 12 },
  systemPromptCancel: { color: '#73717A', fontSize: 12, fontWeight: '600' },
  systemPromptConfirm: { color: '#315DE8', fontSize: 12, fontWeight: '700' },
  defaultMessage: { zIndex: 1, maxWidth: 370, marginTop: 15, color: '#FFFCF8', fontSize: 13, lineHeight: 19, textAlign: 'center' },
  footerWrap: { position: 'absolute', right: 0, bottom: 0, left: 0 },
  wave: { position: 'absolute', top: -24, left: 0 },
  footer: { minHeight: 159, justifyContent: 'space-between', paddingHorizontal: 28, paddingTop: 28, backgroundColor: '#FFF0EB' },
  footerTop: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#E6D7D5' },
  activeDot: { backgroundColor: '#D96F7A' },
  primaryButton: { minWidth: 132, height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16, borderRadius: 28, backgroundColor: '#1551F5' },
  primaryLabel: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  pressed: { opacity: 0.78 },
  disabled: { opacity: 0.6 },
  skipButton: { alignSelf: 'center', paddingHorizontal: 18, paddingVertical: 8 },
  skipLabel: { color: '#6E6870', fontSize: 13, fontWeight: '600' },
  footerSpacer: { height: 38 },
});
