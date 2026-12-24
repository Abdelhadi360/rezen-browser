import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurTargetView } from 'expo-blur';
import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import { useFocusEffect } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { type PopoverTriggerRef as HeroUIPopoverTriggerRef } from 'heroui-native';
import type { ComponentRef } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    BackHandler,
    Keyboard,
    Linking,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    useWindowDimensions,
    View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
    Easing,
    interpolate,
    runOnJS,
    useAnimatedStyle,
    useDerivedValue,
    useSharedValue,
    withSpring,
    withTiming
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';
import WebView, { type WebViewMessageEvent, type WebViewNavigation, type WebViewProps } from 'react-native-webview';

import { isSearchEngine, searchEngineUrl, type SearchEngine } from '../../constants/search-engines';
import { AppThemeTint, Colors, resolveAppThemeTint, tintThemeColor } from '../../constants/theme';
import { useSheetAppearance } from '../../hooks/sheet-appearance';
import { AppThemeGrain } from './app-theme-grain';
import { BrowserGlyph } from './browser-icons';
import { FontInfoSheet, type FontSelectionInfo } from './font-info-sheet';
import { NewTabBackground, preloadNewTabBackground } from './new-tab-background';
import { NewTabScreen } from './new-tab-screen';
import { NewTabSearchSheet } from './new-tab-search-sheet';
import { PageAddressBar } from './page-address-bar';
import type { WebsiteColorTarget } from './page-color-controls';
import { RecentTabsScreen } from './recent-tabs-screen';
import { searchProviderUrl, type SearchProvider, type SearchProviderId } from './search-provider-picker';
import type { BrowserTab } from './types';
import { LinkPreviewOverlay, SplitViewPane, WebContextMenu, type PreviewRect, type WebContextAction, type WebContextTarget } from './web-context-actions';

const STORAGE_KEY = 'thermal.browser.tabs.v1';
const SEARCH_HISTORY_KEY = 'thermal.browser.search-history.v1';
const ORB_POSITION_KEY = 'thermal.browser.orb-position.v1';
const SEARCH_ENGINE_KEY = 'thermal.browser.search-engine.v1';

function makeWebsiteColorScript(backgroundColor: string | null, textColor: string | null) {
  const background = JSON.stringify(backgroundColor ? safePageColor(backgroundColor) : null);
  const text = JSON.stringify(textColor ? safePageColor(textColor) : null);
  return `(function(){
    var styleId='thermal-website-color-overrides';
    var style=document.getElementById(styleId);
    if(!style){style=document.createElement('style');style.id=styleId;}
    var rules=[];
    if(${background}!==null)rules.push('html,body,body>div,body>main,body>[role="main"],#root,#app,main,article{background-color:'+${background}+'!important}');
    if(${text}!==null)rules.push('body,body *:not(svg):not(path):not(img):not(video):not(canvas),body *:not(svg):not(path):not(img):not(video):not(canvas)::before,body *:not(svg):not(path):not(img):not(video):not(canvas)::after{color:'+${text}+'!important}');
    style.textContent=rules.join('');
    function attachStyle(){
      if(!style.textContent){style.remove();return;}
      var parent=document.head||document.documentElement;
      if(parent&&style.parentNode!==parent)parent.appendChild(style);
    }
    attachStyle();
    if(!window.__thermalColorObserver){
      window.__thermalColorObserver=new MutationObserver(attachStyle);
      window.__thermalColorObserver.observe(document.documentElement,{childList:true,subtree:true});
    }
  })();true;`;
}

function makeFreezePageScript(tabId: string) {
  return `
  (function() {
    var state = window.__thermalPausedPageState || { media: [], animations: [], observer: null };
    state.media = [];
    state.animations = document.getAnimations().filter(function(animation) {
      return animation.playState === 'running';
    });
    state.originalMediaPlay = state.originalMediaPlay || HTMLMediaElement.prototype.play;
    function pauseMedia(media) {
      if (!media.paused && state.media.indexOf(media) === -1) state.media.push(media);
      media.pause();
    }
    document.querySelectorAll('audio, video').forEach(pauseMedia);
    state.animations.forEach(function(animation) { animation.pause(); });
    state.style = document.createElement('style');
    state.style.textContent = '*,*::before,*::after{animation-play-state:paused!important;transition:none!important;caret-color:transparent!important;scroll-behavior:auto!important}';
    (document.head || document.documentElement).appendChild(state.style);
    HTMLMediaElement.prototype.play = function() { return Promise.resolve(); };
    if (state.observer) state.observer.disconnect();
    state.observer = new MutationObserver(function(records) {
      records.forEach(function(record) {
        record.addedNodes.forEach(function(node) {
          if (node.nodeType !== 1) return;
          if (node.matches && node.matches('audio, video')) pauseMedia(node);
          if (node.querySelectorAll) node.querySelectorAll('audio, video').forEach(pauseMedia);
        });
      });
    });
    state.observer.observe(document.documentElement, { childList: true, subtree: true });
    window.__thermalPausedPageState = state;
    var root = document.scrollingElement || document.documentElement;
    window.ReactNativeWebView.postMessage('page-frozen:' + ${JSON.stringify(tabId)} + ':' + root.scrollTop);
  })();
  true;
`;
}

const resumePageScript = `
  (function() {
    var state = window.__thermalPausedPageState;
    if (!state) return;
    if (state.observer) state.observer.disconnect();
    if (state.originalMediaPlay) HTMLMediaElement.prototype.play = state.originalMediaPlay;
    if (state.style) state.style.remove();
    state.animations.forEach(function(animation) { animation.play(); });
    state.media.forEach(function(media) {
      if (!media.isConnected) return;
      var result = media.play();
      if (result && result.catch) result.catch(function() {});
    });
    delete window.__thermalPausedPageState;
  })();
  true;
`;

const scrollScript = `
  (function() {
    var settleTimer;
    var isScrolling = false;
    var lastColors = '';
    var pinchStartDistance = 0;
    var recentPinchProgress = 0;
    function resolveColor(value) {
      var probe = document.createElement('span');
      probe.style.color = value || '';
      if (!probe.style.color) return '';
      (document.body || document.documentElement).appendChild(probe);
      var color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    }
    function usableBackground(element) {
      if (!element) return '';
      var style = getComputedStyle(element);
      var color = style.backgroundColor;
      if (color && color !== 'transparent' && color !== 'rgba(0, 0, 0, 0)') return color;
      var parent = element.parentElement;
      while (parent && parent !== document.documentElement) {
        color = getComputedStyle(parent).backgroundColor;
        if (color && color !== 'transparent' && color !== 'rgba(0, 0, 0, 0)') return color;
        parent = parent.parentElement;
      }
      return '';
    }
    function tint(color) {
      var match = color.match(/[\\d.]+/g);
      if (!match || match.length < 3) return 'rgb(248, 249, 250)';
      return 'rgb(' + match.slice(0, 3).map(function(channel) { return Math.round(Number(channel) * 0.12 + 255 * 0.88); }).join(', ') + ')';
    }
    function pageColor() {
      var theme = document.querySelector('meta[name="theme-color"]');
      var themeColor = resolveColor(theme && theme.content ? theme.content.trim() : '') || '#ffffff';
      var candidates = document.querySelectorAll('[class*="hero" i], [id*="hero" i], [class*="banner" i], [id*="banner" i], main section, [role="main"] section, main, [role="main"]');
      var surfaceColor = '';
      for (var index = 0; index < candidates.length; index += 1) {
        surfaceColor = usableBackground(candidates[index]);
        if (surfaceColor) break;
      }
      if (!surfaceColor) surfaceColor = usableBackground(document.body) || usableBackground(document.documentElement);
      surfaceColor = resolveColor(surfaceColor) || tint(themeColor);
      var colors = JSON.stringify({ type: 'page-colors', themeColor: themeColor, surfaceColor: surfaceColor });
      if (colors !== lastColors) {
        lastColors = colors;
        window.ReactNativeWebView.postMessage(colors);
      }
    }
    window.addEventListener('scroll', function() {
      if (!isScrolling) {
        isScrolling = true;
        window.ReactNativeWebView.postMessage('scrolling');
      }
      clearTimeout(settleTimer);
      settleTimer = setTimeout(function() {
        isScrolling = false;
        window.ReactNativeWebView.postMessage('scroll-idle');
      }, 640);
    }, { passive: true });
    window.__thermalResetScrollState = function() { isScrolling = false; };
    document.addEventListener('touchstart', function(event) {
      if (event.touches.length === 2) {
        var firstTouch = event.touches[0];
        var secondTouch = event.touches[1];
        var deltaX = secondTouch.clientX - firstTouch.clientX;
        var deltaY = secondTouch.clientY - firstTouch.clientY;
        pinchStartDistance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
        recentPinchProgress = 0;
        return;
      }
      if (event.touches.length > 2) return;
    }, { passive: true });
    document.addEventListener('touchmove', function(event) {
      if (event.touches.length >= 2 && pinchStartDistance > 0) {
        var firstTouch = event.touches[0];
        var secondTouch = event.touches[1];
        var deltaX = secondTouch.clientX - firstTouch.clientX;
        var deltaY = secondTouch.clientY - firstTouch.clientY;
        var distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
        if (distance < pinchStartDistance) {
          recentPinchProgress = Math.max(0, Math.min(1, (pinchStartDistance - distance) / (pinchStartDistance * 0.55)));
          window.ReactNativeWebView.postMessage('recent-pinch-progress:' + recentPinchProgress);
        }
        return;
      }
    }, { passive: true });
    var contextTimer = null;
    var contextStart = null;
    var contextTriggered = false;
    var suppressClickUntil = 0;
    function findContextTarget(event) {
      var node = event.target && event.target.nodeType === 1 ? event.target : event.target.parentElement;
      if (!node || !node.closest) return null;
      var image = node.closest('img');
      var anchor = node.closest('a');
      if (!image && !anchor) return null;
      return { node: node, image: image, anchor: anchor };
    }
    function sendContextTarget(event, target) {
      contextTriggered = true;
      suppressClickUntil = Date.now() + 900;
      window.__thermalContextTarget = target.node;
      window.__thermalRemoveContextTarget = function() {
        if (window.__thermalContextTarget && window.__thermalContextTarget.isConnected) window.__thermalContextTarget.remove();
        window.__thermalContextTarget = null;
      };
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'context-target',
        linkUrl: target.anchor ? target.anchor.href : null,
        imageUrl: target.image ? target.image.currentSrc || target.image.src : null,
        label: target.image ? target.image.alt : (target.anchor.innerText || target.anchor.getAttribute('aria-label') || ''),
        x: event.clientX,
        y: event.clientY
      }));
    }
    function clearContextTimer() {
      if (contextTimer) clearTimeout(contextTimer);
      contextTimer = null;
      contextStart = null;
    }
    document.addEventListener('touchstart', function(event) {
      if (event.touches.length !== 1) return clearContextTimer();
      var target = findContextTarget(event);
      if (!target) return;
      contextTriggered = false;
      contextStart = { x: event.touches[0].clientX, y: event.touches[0].clientY, target: target };
      contextTimer = setTimeout(function() {
        if (contextStart) sendContextTarget({ clientX: contextStart.x, clientY: contextStart.y }, contextStart.target);
      }, 450);
    }, { passive: true, capture: true });
    document.addEventListener('touchmove', function(event) {
      if (!contextStart || !event.touches.length) return;
      var dx = event.touches[0].clientX - contextStart.x;
      var dy = event.touches[0].clientY - contextStart.y;
      if (Math.sqrt(dx * dx + dy * dy) > 12) clearContextTimer();
    }, { passive: true, capture: true });
    document.addEventListener('touchend', function() {
      clearContextTimer();
      if (contextTriggered) setTimeout(function() { contextTriggered = false; }, 900);
    }, { passive: true, capture: true });
    document.addEventListener('touchcancel', clearContextTimer, { passive: true, capture: true });
    document.addEventListener('contextmenu', function(event) {
      var selection = window.getSelection();
      if (selection && !selection.isCollapsed) return;
      var target = findContextTarget(event);
      if (!target) return;
      event.preventDefault();
      if (!contextTriggered) sendContextTarget(event, target);
    }, true);
    var selectionTimer = null;
    function sendSelectionFont() {
      var selection = window.getSelection();
      if (!selection || selection.isCollapsed || !selection.rangeCount) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'selection-font', font: null }));
        return;
      }
      var range = selection.getRangeAt(0);
      var node = range.commonAncestorContainer;
      var element = node.nodeType === 1 ? node : node.parentElement;
      if (!element) return;
      var computed = getComputedStyle(element);
      var family = computed.fontFamily.split(',')[0].trim().replace(/^['"]|['"]$/g, '');
      var variants = [];
      if (document.fonts && document.fonts.forEach) {
        document.fonts.forEach(function(face) {
          var faceFamily = face.family.replace(/^['"]|['"]$/g, '');
          if (faceFamily.toLowerCase() !== family.toLowerCase()) return;
          var weights = face.weight.split(/\s+/);
          var start = Number(weights[0]);
          var end = Number(weights[1]);
          if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
            for (var weight = start; weight <= end; weight += 100) variants.push({ weight: String(weight), style: face.style });
          } else {
            variants.push({ weight: face.weight, style: face.style });
          }
        });
      }
      variants.push({ weight: computed.fontWeight, style: computed.fontStyle });
      var uniqueVariants = variants.filter(function(variant, index, list) {
        return list.findIndex(function(candidate) {
          return candidate.weight === variant.weight && candidate.style === variant.style;
        }) === index;
      });
      var rect = range.getBoundingClientRect();
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'selection-font',
        font: {
          family: family,
          weight: computed.fontWeight,
          style: computed.fontStyle,
          text: selection.toString().slice(0, 180),
          variants: uniqueVariants
        },
        x: rect.left,
        y: rect.bottom
      }));
    }
    document.addEventListener('selectionchange', function() {
      clearTimeout(selectionTimer);
      selectionTimer = setTimeout(sendSelectionFont, 90);
    });
    document.addEventListener('click', function(event) {
      if (Date.now() >= suppressClickUntil) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      suppressClickUntil = 0;
    }, true);
    document.addEventListener('touchend', function(event) {
      if (pinchStartDistance > 0 && event.touches.length < 2) {
        window.ReactNativeWebView.postMessage('recent-pinch-end:' + recentPinchProgress);
      }
      if (event.touches.length < 2) {
        pinchStartDistance = 0;
        recentPinchProgress = 0;
      }
    }, { passive: true });
    document.addEventListener('touchcancel', function() {
      pinchStartDistance = 0;
      recentPinchProgress = 0;
    }, { passive: true });
    pageColor();
    var colorTimer = null;
    function schedulePageColor() {
      if (colorTimer) clearTimeout(colorTimer);
      colorTimer = setTimeout(function() {
        colorTimer = null;
        pageColor();
      }, 250);
    }
    var observer = new MutationObserver(schedulePageColor);
    observer.observe(document.head || document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['content'] });
    observer.observe(document.body || document.documentElement, { subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
  })();
  true;
`;

function safePageColor(value: string) {
  const color = value.trim();
  if (/^#[\da-f]{3,4}(?:[\da-f]{3,4})?$/i.test(color)) return color;
  if (/^rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+(?:\s*,\s*[\d.]+)?\s*\)$/i.test(color)) return color;
  return '#FFFFFF';
}

function contrastingText(color: string) {
  const values = color.match(/[\d.]+/g);
  let channels: number[];
  if (color.startsWith('#')) {
    let hex = color.slice(1);
    if (hex.length === 3 || hex.length === 4) hex = hex.slice(0, 3).split('').map((part) => part + part).join('');
    channels = [0, 2, 4].map((index) => parseInt(hex.slice(index, index + 2), 16));
  } else {
    channels = values?.slice(0, 3).map(Number) ?? [255, 255, 255];
  }
  const luminance = channels.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return luminance[0] * 0.2126 + luminance[1] * 0.7152 + luminance[2] * 0.0722 > 0.42 ? '#24282C' : '#FFFFFF';
}

function makeTab(url: string | null = null): BrowserTab {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: url ? getDomain(url) : 'New tab',
    url,
  };
}

function getDomain(url: string) {
  return url.replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[/?#]/)[0] || 'New tab';
}

function resolveAddress(input: string, searchEngine: SearchEngine) {
  const value = input.trim();
  if (!value) return null;
  if (/^(https?:\/\/|about:)/i.test(value)) return value;
  if (/^(localhost|\d{1,3}(\.\d{1,3}){3})(:\d+)?([/?#].*)?$/i.test(value)) {
    return `http://${value}`;
  }
  if (/^[^\s.]+\.[^\s]+$/.test(value)) return `https://${value}`;
  return searchEngineUrl(value, searchEngine);
}

export function BrowserScreen() {
  const insets = useSafeAreaInsets();
  const { colorScheme, appThemeColor, appGrainAmount } = useSheetAppearance();
  const colors = Colors[colorScheme];
  const appTint = resolveAppThemeTint(appThemeColor, colorScheme);
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const blurTargetRef = useRef<ComponentRef<typeof View>>(null);
  const webViewRef = useRef<WebView<WebViewProps>>(null);
  const webViewCaptureRef = useRef<ComponentRef<typeof Animated.View>>(null);
  const handledExternalUrls = useRef(new Set<string>());
  const [tabs, setTabs] = useState<BrowserTab[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [searchEngine, setSearchEngine] = useState<SearchEngine>('Google');
  const [selectedProvider, setSelectedProvider] = useState<SearchProviderId | null>(null);
  const [isProviderPopoverOpen, setIsProviderPopoverOpen] = useState(false);
  const [providerQuery, setProviderQuery] = useState('');
  const homeAddressInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const dockAddressInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const recentAddressInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const homeProviderTriggerRef = useRef<HeroUIPopoverTriggerRef>(null);
  const dockProviderTriggerRef = useRef<HeroUIPopoverTriggerRef>(null);
  const recentProviderTriggerRef = useRef<HeroUIPopoverTriggerRef>(null);
  const providerAnchorRef = useRef<'home' | 'dock' | 'recent'>('home');
  const [activeColorTarget, setActiveColorTarget] = useState<WebsiteColorTarget>('background');
  const [addressDraft, setAddressDraft] = useState('');
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [isTabOverviewOpen, setIsTabOverviewOpen] = useState(false);
  const [homeControlsEntryKey, setHomeControlsEntryKey] = useState(0);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [isRecentSearchOpen, setIsRecentSearchOpen] = useState(false);
  const [isRecentTransitioning, setIsRecentTransitioning] = useState(false);
  const [isPreviewTransitioning, setIsPreviewTransitioning] = useState(false);
  const [transitionPreview, setTransitionPreview] = useState<string | null>(null);
  const [isOverflowOpen, setIsOverflowOpen] = useState(false);
  const [pageZoom, setPageZoom] = useState(1);
  const [isDesktopSite, setIsDesktopSite] = useState(false);
  const pageLoadingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [contextTarget, setContextTarget] = useState<WebContextTarget | null>(null);
  const [fontSelection, setFontSelection] = useState<{ font: FontSelectionInfo; x: number; y: number } | null>(null);
  const [isFontInfoOpen, setIsFontInfoOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewAnchor, setPreviewAnchor] = useState<{ x: number; y: number } | null>(null);
  const [previewSourceRect, setPreviewSourceRect] = useState<PreviewRect | null>(null);
  const [splitUrl, setSplitUrl] = useState<string | null>(null);
  const [secondPaneAtTop, setSecondPaneAtTop] = useState(false);
  const [pageBarColor, setPageBarColor] = useState('#F3F4F5');
  const [pageSurfaceColor, setPageSurfaceColor] = useState('#FFFFFF');
  const [keyboardTop, setKeyboardTop] = useState(0);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [isDockCollapsed, setIsDockCollapsed] = useState(false);
  const [isDockOrb, setIsDockOrb] = useState(false);
  const [isPageScrolling, setIsPageScrolling] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const freezeAcknowledgement = useRef<(() => void) | null>(null);
  const isOpeningOverview = useRef(false);
  const [pillSize, setPillSize] = useState({ width: Math.min(screenWidth - 24, 420), height: 58 });
  const dockX = useSharedValue(Math.max(12, (screenWidth - Math.min(screenWidth - 24, 420)) / 2));
  const dockY = useSharedValue(screenHeight - insets.bottom - 78);
  const orbX = useSharedValue(screenWidth - 46);
  const orbY = useSharedValue(screenHeight - 46);
  const dragStartX = useSharedValue(0);
  const dragStartY = useSharedValue(0);
  const keyboardTopValue = useSharedValue(0);
  const isDockDragging = useSharedValue(false);
  const pageScale = useSharedValue(1);
  const splitProgress = useSharedValue(0);
  const splitSize = useSharedValue(0.48);
  const captureSequence = useRef(0);
  const pageLoadAcknowledgement = useRef<(() => void) | null>(null);
  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? null;
  const hasPage = Boolean(activeTab?.url);
  const isCompactAddress = isDockCollapsed && !isDockOrb;
  const compactDockWidth = Math.min(screenWidth - 24, Math.max(112, getDomain(activeTab?.url ?? '').length * 7.2 + 56));
  const dockMorph = useDerivedValue(() => withTiming(isDockOrb ? 2 : isCompactAddress ? 1 : 0, { duration: 360, easing: Easing.out(Easing.cubic) }), [isDockOrb, isCompactAddress]);
  const lightChromeOuter = tintThemeColor(Colors.light.surface, appTint, AppThemeTint.surface);
  const lightChromeInner = tintThemeColor(Colors.light.backgroundElement, appTint, AppThemeTint.surface);
  const chromePageBarColor = colorScheme === 'light'
    ? lightChromeInner
    : appThemeColor
      ? tintThemeColor(Colors[colorScheme].surface, appTint, AppThemeTint.surface)
      : safePageColor(pageSurfaceColor ?? '#FFFFFF');
  const pageBarTextColor = contrastingText(chromePageBarColor);
  const toolbarBackgroundColor = colorScheme === 'light'
    ? lightChromeOuter
    : tintThemeColor(activeTab?.toolbarBackgroundColor ?? pageSurfaceColor, appTint, AppThemeTint.surface);
  const toolbarTextColor = colorScheme === 'light' ? contrastingText(toolbarBackgroundColor) : activeTab?.toolbarTextColor ?? pageBarTextColor;
  const recentCardScale = Math.max(0.64, Math.min(0.76, (screenHeight - insets.top - insets.bottom - 150) / screenHeight)) * 0.9;
  const tabCardWidth = screenWidth * recentCardScale;
  const tabCardHeight = screenHeight * recentCardScale;
  const recentTabs = activeTab
    ? [activeTab, ...tabs.filter((tab) => tab.id !== activeTab.id)]
    : tabs;
  const dockScale = useDerivedValue(() => withTiming(isDockDragging.value ? 1.015 : 1, { duration: 160, easing: Easing.out(Easing.cubic) }), [isDockDragging]);
  const dockOpacity = useDerivedValue(() => {
    const shouldShow = chromeVisible && !isTabOverviewOpen && !(isDockOrb && isPageScrolling);
    return withTiming(shouldShow ? 1 : 0, { duration: shouldShow ? 170 : 120, easing: Easing.out(Easing.cubic) });
  }, [chromeVisible, isTabOverviewOpen, isDockOrb, isPageScrolling]);

  function handleAddressChange(value: string, anchor: 'home' | 'dock' | 'recent') {
    setAddressDraft(value);
    providerAnchorRef.current = anchor;
    if (value.startsWith('@')) {
      if (selectedProvider) setSelectedProvider(null);
      setProviderQuery(value.slice(1).split(/\s/, 1)[0] ?? '');
      setIsProviderPopoverOpen(true);
      (anchor === 'home' ? homeProviderTriggerRef : anchor === 'recent' ? recentProviderTriggerRef : dockProviderTriggerRef).current?.open();
      return;
    }
    if (isProviderPopoverOpen) {
      setIsProviderPopoverOpen(false);
      homeProviderTriggerRef.current?.close();
      dockProviderTriggerRef.current?.close();
      recentProviderTriggerRef.current?.close();
    }
  }

  function chooseSearchProvider(provider: SearchProvider) {
    const textAfterProvider = addressDraft.startsWith('@')
      ? addressDraft.slice(1).replace(/^\S+\s?/, '')
      : addressDraft;
    setSelectedProvider(provider.id);
    setAddressDraft(textAfterProvider);
    setProviderQuery('');
    setIsProviderPopoverOpen(false);
    homeProviderTriggerRef.current?.close();
    dockProviderTriggerRef.current?.close();
    recentProviderTriggerRef.current?.close();
    setTimeout(() => {
      (providerAnchorRef.current === 'home' ? homeAddressInputRef : providerAnchorRef.current === 'recent' ? recentAddressInputRef : dockAddressInputRef).current?.focus();
    }, 40);
  }

  function cancelProviderSearch() {
    setAddressDraft((current) => current.startsWith('@') ? current.slice(1) : current);
    setSelectedProvider(null);
    setProviderQuery('');
    setIsProviderPopoverOpen(false);
    homeProviderTriggerRef.current?.close();
    dockProviderTriggerRef.current?.close();
    recentProviderTriggerRef.current?.close();
    setTimeout(() => {
      (providerAnchorRef.current === 'home' ? homeAddressInputRef : providerAnchorRef.current === 'recent' ? recentAddressInputRef : dockAddressInputRef).current?.focus();
    }, 40);
  }

  useEffect(() => {
    AsyncStorage.getItem(ORB_POSITION_KEY).then((savedPosition) => {
      if (!savedPosition) return;
      const position = JSON.parse(savedPosition) as { x?: number; y?: number };
      if (typeof position.x === 'number' && typeof position.y === 'number') {
        orbX.value = Math.max(0, Math.min(screenWidth - 46, position.x));
        orbY.value = Math.max(0, Math.min(screenHeight - 46, position.y));
      }
    }).catch(() => undefined);
  }, [orbX, orbY, screenHeight, screenWidth]);

  useEffect(() => {
    dockX.value = Math.max(12, Math.min(dockX.value, screenWidth - pillSize.width - 12));
    const topY = insets.top + 8;
    const bottomY = keyboardTop > 0
      ? keyboardTop - pillSize.height - 8
      : screenHeight - insets.bottom - pillSize.height - 8;
    const clampedY = Math.max(topY, Math.min(dockY.value, bottomY));
    dockY.value = clampedY - topY < bottomY - clampedY ? topY : bottomY;
  }, [screenHeight, screenWidth, insets.bottom, insets.top, keyboardTop, pillSize.height, pillSize.width, dockX, dockY]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSubscription = Keyboard.addListener(showEvent, (event) => {
      const top = event.endCoordinates.screenY;
      setKeyboardTop(top);
      keyboardTopValue.value = top;
      const bottomY = top - pillSize.height - 8;
      if (dockY.value > bottomY) dockY.value = withSpring(bottomY, { damping: 22, stiffness: 180 });
    });
    const hideSubscription = Keyboard.addListener(hideEvent, () => {
      setKeyboardTop(0);
      keyboardTopValue.value = 0;
      const bottomY = screenHeight - insets.bottom - pillSize.height - 8;
      if (dockY.value > screenHeight / 2) dockY.value = withSpring(bottomY, { damping: 22, stiffness: 180 });
    });
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, [insets.bottom, keyboardTopValue, pillSize.height, screenHeight, dockY]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([AsyncStorage.getItem(STORAGE_KEY), preloadNewTabBackground(), AsyncStorage.getItem(SEARCH_HISTORY_KEY)])
      .then(([savedTabs, , savedHistory]) => {
        if (cancelled) return;
        if (savedTabs) {
          const parsed = JSON.parse(savedTabs) as { tabs?: BrowserTab[]; activeTabId?: string | null };
          if (Array.isArray(parsed.tabs)) setTabs(parsed.tabs);
          if (parsed.activeTabId) setActiveTabId(parsed.activeTabId);
        }
        if (savedHistory) {
          const parsedHistory = JSON.parse(savedHistory) as unknown;
          if (Array.isArray(parsedHistory)) {
            setSearchHistory(parsedHistory.filter((url): url is string => typeof url === 'string' && /^https?:\/\//i.test(url)).slice(0, 100));
          }
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setIsReady(true);
      });
    return () => { cancelled = true; };
  }, []);

  useFocusEffect(useCallback(() => {
    let active = true;
    AsyncStorage.getItem(SEARCH_ENGINE_KEY)
      .then((saved) => {
        if (active && saved && isSearchEngine(saved)) setSearchEngine(saved);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []));

  useEffect(() => {
    if (!isReady) return;
    const timer = setTimeout(() => {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ tabs, activeTabId })).catch(() => undefined);
    }, 500);
    return () => clearTimeout(timer);
  }, [activeTabId, isReady, tabs]);

  useEffect(() => {
    if (!isReady) return;
    const timer = setTimeout(() => {
      AsyncStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(searchHistory)).catch(() => undefined);
    }, 350);
    return () => clearTimeout(timer);
  }, [isReady, searchHistory]);

  useEffect(() => {
    if (!isReady) return;

    const openExternalUrl = (url: string | null) => {
      if (!url || !/^https?:\/\//i.test(url) || handledExternalUrls.current.has(url)) return;
      handledExternalUrls.current.add(url);
      const tab = makeTab(url);
      setTabs((current) => [...current, tab]);
      setActiveTabId(tab.id);
      setIsTabOverviewOpen(false);
      setIsEditingAddress(false);
      setChromeVisible(true);
    };

    const subscription = Linking.addEventListener('url', ({ url }) => openExternalUrl(url));
    void Linking.getInitialURL().then(openExternalUrl).catch(() => undefined);

    return () => subscription.remove();
  }, [isReady]);

  useEffect(() => {
    if (!activeTab) {
      setCanGoBack(false);
      setCanGoForward(false);
      setAddressDraft('');
      return;
    }
    setAddressDraft(activeTab.url ?? '');
    setPageBarColor(safePageColor(activeTab.pageColor ?? '#F3F4F5'));
    setPageSurfaceColor(safePageColor(activeTab.pageSurfaceColor ?? '#FFFFFF'));
    setCanGoBack(false);
    setCanGoForward(false);
    setChromeVisible(true);
  }, [activeTabId]);

  useEffect(() => {
    if (!isTabOverviewOpen) pageScale.value = withTiming(1, { duration: 280, easing: Easing.out(Easing.cubic) });
  }, [activeTabId, isTabOverviewOpen, pageScale]);

  function openTab(url: string | null) {
    const tab = makeTab(url);
    setTabs((current) => [...current, tab]);
    setActiveTabId(tab.id);
    setIsTabOverviewOpen(false);
    setIsEditingAddress(false);
    setChromeVisible(true);
    Keyboard.dismiss();
  }

  function freezeCurrentTab(tabId: string) {
    return new Promise<void>((resolve) => {
      const finish = () => {
        clearTimeout(timeout);
        if (freezeAcknowledgement.current === finish) freezeAcknowledgement.current = null;
        resolve();
      };
      const timeout = setTimeout(finish, 160);
      freezeAcknowledgement.current = finish;
      webViewRef.current?.injectJavaScript(makeFreezePageScript(tabId));
    });
  }

  async function captureCurrentTab(tabId = activeTabId, initialDelay = 180): Promise<string | null> {
    if (!tabId || !webViewCaptureRef.current) return null;
    const sequence = ++captureSequence.current;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => setTimeout(resolve, initialDelay + attempt * 180));
      });
      const captureView = webViewCaptureRef.current;
      if (!captureView || sequence !== captureSequence.current) return null;
      try {
        const captureUri = await captureRef(captureView, {
          format: 'jpg',
          quality: 0.92,
          result: 'tmpfile',
        });
        const temporaryFile = new File(captureUri);
        if (sequence !== captureSequence.current || tabId !== activeTabId) {
          temporaryFile.delete();
          return null;
        }
        const previousThumbnail = tabs.find((tab) => tab.id === tabId)?.thumbnail;
        const thumbnailFile = new File(Paths.document, `rezen-tab-${tabId}-${Date.now()}-${sequence}.jpg`);
        await temporaryFile.copy(thumbnailFile, { overwrite: true });
        temporaryFile.delete();
        const thumbnail = thumbnailFile.uri;
        setTabs((current) => current.map((tab) => tab.id === tabId ? { ...tab, thumbnail } : tab));
        if (previousThumbnail?.startsWith('file://')) {
          const previousFile = new File(previousThumbnail);
          setTimeout(() => {
            try {
              previousFile.delete();
            } catch {
              return;
            }
          }, 3000);
        }
        return thumbnail;
      } catch {
        if (attempt === 2) return null;
      }
    }
    return null;
  }

  function finishTabSelection(tabId: string) {
    webViewRef.current?.injectJavaScript(resumePageScript);
    homeAddressInputRef.current?.blur();
    dockAddressInputRef.current?.blur();
    Keyboard.dismiss();
    setIsEditingAddress(false);
    setActiveTabId(tabId);
    setIsTabOverviewOpen(false);
    setChromeVisible(true);
  }

  function closeRecentTabs() {
    webViewRef.current?.injectJavaScript(resumePageScript);
    setIsPreviewTransitioning(false);
    setTransitionPreview(null);
    isOpeningOverview.current = false;
    setIsTabOverviewOpen(false);
    setIsRecentTransitioning(false);
    setChromeVisible(true);
  }

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (contextTarget) {
        setContextTarget(null);
        return true;
      }
      if (isFontInfoOpen) {
        setIsFontInfoOpen(false);
        return true;
      }
      if (isOverflowOpen) {
        setIsOverflowOpen(false);
        return true;
      }
      if (isProviderPopoverOpen) {
        setIsProviderPopoverOpen(false);
        return true;
      }
      if (previewUrl) {
        setPreviewUrl(null);
        setPreviewAnchor(null);
        setPreviewSourceRect(null);
        return true;
      }
      if (isTabOverviewOpen) {
        webViewRef.current?.injectJavaScript(resumePageScript);
        setIsPreviewTransitioning(false);
        setTransitionPreview(null);
        isOpeningOverview.current = false;
        setIsTabOverviewOpen(false);
        setIsRecentTransitioning(false);
        setChromeVisible(true);
        return true;
      }
      if (isEditingAddress) {
        Keyboard.dismiss();
        setIsEditingAddress(false);
        return true;
      }
      if (canGoBack) {
        webViewRef.current?.goBack();
        return true;
      }
      return false;
    });

    return () => subscription.remove();
  }, [canGoBack, contextTarget, isEditingAddress, isFontInfoOpen, isOverflowOpen, isProviderPopoverOpen, isTabOverviewOpen, previewUrl]);

  async function minimizePageToRecentTabs(duration = 260) {
    if (isOpeningOverview.current || isTabOverviewOpen) return;
    isOpeningOverview.current = true;
    const tabId = activeTabId;
    if (!tabId || !activeTab?.url) {
      setIsRecentTransitioning(false);
      setIsTabOverviewOpen(true);
      isOpeningOverview.current = false;
      return;
    }
    await freezeCurrentTab(tabId);
    await captureCurrentTab(tabId, 0);
    Keyboard.dismiss();
    homeAddressInputRef.current?.blur();
    dockAddressInputRef.current?.blur();
    setChromeVisible(false);
    setIsPreviewTransitioning(false);
    setTransitionPreview(null);
    setIsRecentTransitioning(true);
    setIsTabOverviewOpen(true);
    isOpeningOverview.current = false;
    pageScale.value = withTiming(recentCardScale, { duration, easing: Easing.out(Easing.cubic) }, (finished) => {
      if (finished) runOnJS(setIsRecentTransitioning)(false);
    });
  }

  async function returnHome() {
    setActiveTabId(null);
    setChromeVisible(true);
    Keyboard.dismiss();
  }

  function selectRecentTab(tab: BrowserTab) {
    finishTabSelection(tab.id);
  }

  function submitRecentSearch(value: string) {
    closeRecentTabs();
    void submitAddress(value, true);
  }

  function closeRecentTab(tabId: string) {
    const remainingTabs = tabs.filter((tab) => tab.id !== tabId);
    setTabs(remainingTabs);
    if (remainingTabs.length === 0) {
      setActiveTabId(null);
      setHomeControlsEntryKey((key) => key + 1);
      setIsTabOverviewOpen(false);
      setIsRecentTransitioning(false);
      setChromeVisible(true);
      return;
    }
    if (tabId === activeTabId) setActiveTabId(remainingTabs[0]?.id ?? null);
  }

  async function openSelectionInAssistant(assistant: 'chatgpt' | 'perplexity', selectedText?: string) {
    const text = selectedText ?? fontSelection?.font.text ?? '';
    if (!text) return;
    const query = encodeURIComponent(text);
    const url = assistant === 'chatgpt'
      ? `https://chatgpt.com/?q=${query}`
      : `https://www.perplexity.ai/search?q=${query}`;
    try {
      await Linking.openURL(url);
    } catch {
      return;
    }
  }

  function openFontInfo() {
    setIsFontInfoOpen(true);
    webViewRef.current?.injectJavaScript('(function(){var selection=window.getSelection();if(selection)selection.removeAllRanges();})();true;');
  }

  function handleFontInfoOpenChange(isOpen: boolean) {
    setIsFontInfoOpen(isOpen);
    if (!isOpen) setFontSelection(null);
  }

  async function translateSelectedText(selectedText: string) {
    if (!selectedText) return;
    try {
      await IntentLauncher.startActivityAsync('android.intent.action.TRANSLATE', {
        extra: { 'android.intent.extra.TEXT': selectedText },
      });
    } catch {
      const url = `https://translate.google.com/?text=${encodeURIComponent(selectedText)}&op=translate`;
      await Linking.openURL(url).catch(() => undefined);
    }
  }

  function openSelectedTextAssistant(assistant: 'chatgpt' | 'claude' | 'perplexity', selectedText: string) {
    if (assistant === 'claude') {
      const url = `https://claude.ai/new?q=${encodeURIComponent(selectedText)}`;
      void Linking.openURL(url).catch(() => undefined);
      return;
    }
    void openSelectionInAssistant(assistant, selectedText);
  }

  function selectAllPageText() {
    webViewRef.current?.injectJavaScript(`(function(){var selection=window.getSelection();if(selection){selection.removeAllRanges();selection.selectAllChildren(document.body);}})();true;`);
  }

  async function submitAddress(value = addressDraft, openInNewTab = false) {
    const url = selectedProvider
      ? searchProviderUrl(value, selectedProvider)
      : resolveAddress(value, searchEngine);
    if (!url) return;
    if (activeTab && !openInNewTab) {
      await captureCurrentTab(activeTab.id);
      setTabs((current) => current.map((tab) => tab.id === activeTab.id
        ? { ...tab, title: getDomain(url), url, scrollY: 0 }
        : tab));
    } else {
      openTab(url);
    }
    setAddressDraft(url);
    setSelectedProvider(null);
    setIsEditingAddress(false);
    Keyboard.dismiss();
  }

  function setWebsiteColor(key: 'websiteBackgroundColor' | 'websiteTextColor', color: string | null) {
    if (!activeTab) return;
    const updatedTab = { ...activeTab, [key]: color ? safePageColor(color) : undefined };
    setTabs((current) => current.map((tab) => tab.id === activeTab.id ? updatedTab : tab));
    webViewRef.current?.injectJavaScript(makeWebsiteColorScript(
      updatedTab.websiteBackgroundColor ?? null,
      updatedTab.websiteTextColor ?? null,
    ));
  }

  function handleNavigationChange(state: WebViewNavigation) {
    setIsLoading(Boolean(state.loading));
    setCanGoBack((current) => current === state.canGoBack ? current : state.canGoBack);
    setCanGoForward((current) => current === state.canGoForward ? current : state.canGoForward);
    if (state.url && state.url !== 'about:blank' && activeTab) {
      if (/^https?:\/\//i.test(state.url)) {
        setSearchHistory((current) => current[0] === state.url
          ? current
          : [state.url, ...current.filter((url) => url !== state.url)].slice(0, 100));
      }
      const nextTitle = state.title || getDomain(state.url);
      setAddressDraft((current) => current === state.url ? current : state.url);
      setTabs((current) => current.map((tab) => {
        if (tab.id !== activeTab.id) return tab;
        if (tab.url === state.url && tab.title === nextTitle) return tab;
        return { ...tab, url: state.url, title: nextTitle, scrollY: tab.url === state.url ? tab.scrollY : 0 };
      }));
    }
  }

  function openSplitView(url: string) {
    setSecondPaneAtTop(false);
    splitSize.value = 0.48;
    setSplitUrl(url);
    splitProgress.value = withTiming(1, { duration: 280 });
  }

  function closeSplitView() {
    splitProgress.value = withTiming(0, { duration: 240 }, (finished) => {
      if (finished) runOnJS(setSplitUrl)(null);
    });
  }

  function toggleSplitOrderAndOpen() {
    setSecondPaneAtTop((current) => !current);
    splitProgress.value = withTiming(1, { duration: 220 });
  }

  function swapSplitOrder() {
    splitProgress.value = withTiming(0, { duration: 150 }, (finished) => {
      if (!finished) return;
      runOnJS(toggleSplitOrderAndOpen)();
    });
  }

  function handleWebMessage(event: WebViewMessageEvent) {
    const message = event.nativeEvent.data ?? '';
    if (message.startsWith('page-frozen:')) {
      const [tabId, scrollYValue] = message.slice('page-frozen:'.length).split(':');
      const scrollY = Number(scrollYValue);
      if (tabId && Number.isFinite(scrollY)) {
        setTabs((current) => current.map((tab) => tab.id === tabId ? { ...tab, scrollY } : tab));
      }
      freezeAcknowledgement.current?.();
      return;
    }
    if (message.startsWith('recent-pinch-progress:')) {
      const progress = Math.max(0, Math.min(1, Number(message.slice('recent-pinch-progress:'.length))));
      if (Number.isFinite(progress)) pageScale.value = 1 - (1 - recentCardScale) * progress;
      return;
    }
    if (message.startsWith('recent-pinch-end:')) {
      const progress = Number(message.slice('recent-pinch-end:'.length));
      if (Number.isFinite(progress)) {
        if (progress >= 0.42) void minimizePageToRecentTabs(120);
        else pageScale.value = withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic) });
      }
      return;
    }
    if (message.startsWith('{')) {
      try {
        const payload = JSON.parse(message) as {
          type?: string;
          themeColor?: string;
          surfaceColor?: string;
          linkUrl?: string | null;
          imageUrl?: string | null;
          label?: string;
          x?: number;
          y?: number;
          font?: FontSelectionInfo | null;
        };
        if (payload.type === 'context-target') {
          setContextTarget({
            linkUrl: payload.linkUrl ?? null,
            imageUrl: payload.imageUrl ?? null,
            label: payload.label ?? '',
            x: payload.x ?? screenWidth / 2,
            y: payload.y ?? screenHeight / 2,
          });
          return;
        }
        if (payload.type === 'selection-font') {
          if (payload.font) {
            setFontSelection({
              font: payload.font,
              x: payload.x ?? screenWidth / 2,
              y: payload.y ?? screenHeight / 2,
            });
          } else if (!isFontInfoOpen) {
            setFontSelection(null);
          }
          return;
        }
        if (payload.type === 'page-colors') {
          const color = safePageColor(payload.themeColor ?? '#FFFFFF');
          const surfaceColor = safePageColor(payload.surfaceColor ?? '#FFFFFF');
          setPageBarColor(color);
          setPageSurfaceColor(surfaceColor);
          if (activeTab) {
            setTabs((current) => current.map((tab) => tab.id === activeTab.id ? { ...tab, pageColor: color, pageSurfaceColor: surfaceColor } : tab));
          }
        }
      } catch {
        return;
      }
      return;
    }
    if (message === 'scrolling') {
      setIsDockCollapsed(true);
      setIsPageScrolling(true);
    }
    if (message === 'scroll-idle') {
      setIsPageScrolling(false);
      if (!isTabOverviewOpen && !isOpeningOverview.current && activeTabId) void captureCurrentTab(activeTabId);
    }
  }

  async function handleContextAction(action: WebContextAction, menuRect: PreviewRect | null) {
    const target = contextTarget;
    if (!target) return;
    const targetUrl = target.linkUrl ?? target.imageUrl;
    setContextTarget(null);
    if (action === 'open' && targetUrl) {
      openTab(targetUrl);
      return;
    }
    if (action === 'background' && targetUrl) {
      setTabs((current) => [...current, makeTab(targetUrl)]);
      return;
    }
    if (action === 'preview' && targetUrl) {
      setPreviewUrl(targetUrl);
      setPreviewAnchor({ x: target.x, y: target.y });
      setPreviewSourceRect(menuRect);
      return;
    }
    if (action === 'split' && targetUrl) {
      openSplitView(targetUrl);
      return;
    }
    if (action === 'copy' && targetUrl) {
      await Clipboard.setStringAsync(targetUrl);
      return;
    }
    if (action === 'remove') {
      webViewRef.current?.injectJavaScript('window.__thermalRemoveContextTarget&&window.__thermalRemoveContextTarget();true;');
      return;
    }
    if (action === 'download' && target.imageUrl) {
      const extension = target.imageUrl.match(/\.([a-z\d]{2,5})(?:[?#]|$)/i)?.[1]?.toLowerCase() ?? 'jpg';
      const safeExtension = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'svg'].includes(extension) ? extension : 'jpg';
      const destination = new File(Paths.document, `thermal-image-${Date.now()}.${safeExtension}`);
      try {
        const task = File.createDownloadTask(target.imageUrl, destination);
        const downloadedFile = await task.downloadAsync();
        if (downloadedFile && await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(downloadedFile.uri, { dialogTitle: 'Save or share image', mimeType: downloadedFile.type || `image/${safeExtension}` });
        }
      } catch {
        return;
      }
    }
  }

  const pageMotion = useAnimatedStyle(() => {
    const cardProgress = Math.max(0, Math.min(1, (1 - pageScale.value) / (1 - recentCardScale)));
    return {
      transform: [{ scale: pageScale.value }],
      borderRadius: cardProgress * 24,
      borderWidth: cardProgress,
      borderColor: '#FFFFFF',
      overflow: 'hidden',
    };
  });
  const splitMainMotion = useAnimatedStyle(() => {
    const paneOffset = (screenHeight * splitSize.value + 12) * splitProgress.value;
    return secondPaneAtTop
      ? { top: paneOffset, bottom: 0 }
      : { top: 0, bottom: paneOffset };
  }, [screenHeight, secondPaneAtTop]);
  const dockGesture = Gesture.Pan()
    .minDistance(8)
    .onStart(() => {
      isDockDragging.value = true;
      dragStartX.value = dockX.value;
      dragStartY.value = dockY.value;
    })
    .onUpdate((event) => {
      dockX.value = Math.max(12, Math.min(screenWidth - pillSize.width - 12, dragStartX.value + event.translationX));
      const bottomY = keyboardTopValue.value > 0
        ? keyboardTopValue.value - pillSize.height - 8
        : screenHeight - insets.bottom - pillSize.height - 8;
      dockY.value = Math.max(insets.top + 8, Math.min(bottomY, dragStartY.value + event.translationY));
    })
    .onEnd((event) => {
      const maxX = screenWidth - pillSize.width - 12;
      const topY = insets.top + 8;
      const bottomY = keyboardTopValue.value > 0
        ? keyboardTopValue.value - pillSize.height - 8
        : screenHeight - insets.bottom - pillSize.height - 8;
      const projectedY = Math.max(topY, Math.min(bottomY, dockY.value + event.velocityY * 0.18));
      const targetY = projectedY - topY < bottomY - projectedY ? topY : bottomY;
      const settle = { duration: 320, easing: Easing.out(Easing.cubic) };
      dockX.value = withTiming(dockX.value < maxX / 2 ? 12 : maxX, settle);
      dockY.value = withTiming(targetY, settle);
      isDockDragging.value = false;
    });
  const dockMotion = useAnimatedStyle(() => {
    const leftDistance = orbX.value;
    const rightDistance = screenWidth - 46 - orbX.value;
    const topDistance = orbY.value;
    const bottomDistance = screenHeight - 46 - orbY.value;
    const nearestDistance = Math.min(leftDistance, rightDistance, topDistance, bottomDistance);
    const atLeft = nearestDistance === leftDistance;
    const atRight = nearestDistance === rightDistance;
    const atTop = nearestDistance === topDistance;
    const atBottom = nearestDistance === bottomDistance;
    const cornerRadius = (flattened: boolean) => interpolate(dockMorph.value, [0, 1, 2], [32, 26, flattened ? 0 : 23]);
    return {
    left: interpolate(dockMorph.value, [0, 1, 2], [dockX.value, dockX.value + (Math.min(screenWidth - 24, 420) - compactDockWidth) / 2, orbX.value]),
    top: interpolate(dockMorph.value, [0, 1, 2], [dockY.value, dockY.value + 4, orbY.value]),
    width: interpolate(dockMorph.value, [0, 1, 2], [Math.min(screenWidth - 24, 420), compactDockWidth, 46]),
    height: interpolate(dockMorph.value, [0, 1, 2], [60, 52, 46]),
    minHeight: interpolate(dockMorph.value, [0, 1, 2], [60, 52, 46]),
    paddingHorizontal: interpolate(dockMorph.value, [0, 1, 2], [8, 0, 0]),
    gap: interpolate(dockMorph.value, [0, 1, 2], [2, 0, 0]),
    transform: [{ scale: dockScale.value }],
    opacity: dockOpacity.value,
    borderRadius: interpolate(dockMorph.value, [0, 1, 2], [32, 26, 23]),
    borderTopLeftRadius: cornerRadius(atLeft || atTop),
    borderTopRightRadius: cornerRadius(atRight || atTop),
    borderBottomLeftRadius: cornerRadius(atLeft || atBottom),
    borderBottomRightRadius: cornerRadius(atRight || atBottom),
    };
  }, [compactDockWidth, screenHeight, screenWidth, chromeVisible, isTabOverviewOpen]);
  const safeAreaScript = `(function(){var inset=${Platform.OS === 'android' ? insets.top : 0};function apply(){if(!document.body)return false;var body=document.body;var current=parseFloat(window.getComputedStyle(body).paddingTop)||0;body.style.paddingTop=Math.max(current,inset)+'px';document.documentElement.style.setProperty('--thermal-safe-area-top',inset+'px');return true;}if(!apply()){var timer=setInterval(function(){if(apply())clearInterval(timer);},250);setTimeout(function(){clearInterval(timer);},3000);}})();true;`;

  return (
    <BlurTargetView ref={blurTargetRef} style={[styles.root, { backgroundColor: colors.background }, isTabOverviewOpen && styles.recentsCanvas]}>
      {hasPage ? <NewTabBackground backgroundOnly motionStyle={undefined} blurTargetRef={blurTargetRef}>{null}</NewTabBackground> : null}
      {hasPage && activeTab?.url ? (
        <Animated.View style={[styles.webViewTrack, splitMainMotion]}>
          <Animated.View
            ref={webViewCaptureRef}
            collapsable={false}
            pointerEvents={isTabOverviewOpen ? 'none' : 'auto'}
            style={[styles.webViewFrame, !isPreviewTransitioning && pageMotion, isTabOverviewOpen && !isRecentTransitioning && styles.hiddenWebViewFrame, isPreviewTransitioning && styles.previewWebViewHidden]}>
            <WebView<WebViewProps>
              key={activeTab.id}
              ref={webViewRef}
              source={{ uri: activeTab.url }}
              style={styles.webView}
              onNavigationStateChange={handleNavigationChange}
              onLoadStart={() => {
                setIsLoading(true);
                setChromeVisible(true);
                setIsDockCollapsed(false);
                setIsDockOrb(false);
                setIsPageScrolling(false);
                if (pageLoadingTimeout.current) clearTimeout(pageLoadingTimeout.current);
                pageLoadingTimeout.current = setTimeout(() => setIsLoading(false), 25000);
              }}
              onLoadEnd={() => {
                if (pageLoadingTimeout.current) clearTimeout(pageLoadingTimeout.current);
                setIsLoading(false);
                pageLoadAcknowledgement.current?.();
                webViewRef.current?.injectJavaScript(makeWebsiteColorScript(
                  activeTab.websiteBackgroundColor ?? null,
                  activeTab.websiteTextColor ?? null,
                ));
                const scrollY = Math.max(0, activeTab.scrollY ?? 0);
                if (scrollY > 0) {
                  webViewRef.current?.injectJavaScript(`(function(){var target=${scrollY};var attempts=0;var timer=null;var cancelled=false;var root=document.scrollingElement||document.documentElement;function cancel(){cancelled=true;if(timer)clearTimeout(timer);window.removeEventListener('touchstart',cancel,true);window.removeEventListener('wheel',cancel,true);}function restore(){if(cancelled)return;root.scrollTop=target;window.scrollTo(0,target);attempts+=1;if(root.scrollTop>=target||attempts>=12)cancel();else timer=setTimeout(restore,150);}window.addEventListener('touchstart',cancel,true);window.addEventListener('wheel',cancel,true);requestAnimationFrame(function(){requestAnimationFrame(restore);});})();true;`);
                }
                setTimeout(() => void captureCurrentTab(activeTab.id), 700);
              }}
              onError={() => {
                if (pageLoadingTimeout.current) clearTimeout(pageLoadingTimeout.current);
                setIsLoading(false);
                pageLoadAcknowledgement.current?.();
              }}
              onMessage={handleWebMessage}
              injectedJavaScriptBeforeContentLoaded={safeAreaScript}
              menuItems={Platform.OS === 'android' ? [
                { key: 'select-all', label: 'Select All' },
                { key: 'copy', label: 'Copy' },
                { key: 'translate', label: 'Translate' },
                { key: 'about-font', label: 'About Font' },
                { key: 'chatgpt', label: 'ChatGPT' },
                { key: 'claude', label: 'Claude' },
                { key: 'perplexity', label: 'Perplexity' },
              ] : undefined}
              onCustomMenuSelection={({ nativeEvent }) => {
                if (nativeEvent.key === 'select-all') {
                  selectAllPageText();
                } else if (nativeEvent.key === 'copy') {
                  void Clipboard.setStringAsync(nativeEvent.selectedText);
                } else if (nativeEvent.key === 'translate') {
                  void translateSelectedText(nativeEvent.selectedText);
                } else if (nativeEvent.key === 'chatgpt' || nativeEvent.key === 'claude' || nativeEvent.key === 'perplexity') {
                  openSelectedTextAssistant(nativeEvent.key, nativeEvent.selectedText);
                } else if (nativeEvent.key === 'about-font') {
                  setFontSelection((current) => current
                    ? { ...current, font: { ...current.font, text: nativeEvent.selectedText } }
                    : {
                        font: { family: 'Unknown', weight: '400', style: 'normal', text: nativeEvent.selectedText, variants: [] },
                        x: screenWidth / 2,
                        y: screenHeight / 2,
                      });
                  openFontInfo();
                }
              }}
              userAgent={isDesktopSite ? 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36' : undefined}
              injectedJavaScript={scrollScript + `;(function(){document.documentElement.style.zoom=${JSON.stringify(String(pageZoom))};})();true;`}
              javaScriptEnabled
              domStorageEnabled
              allowsBackForwardNavigationGestures
              bounces={false}
              overScrollMode="never"
              setSupportMultipleWindows={false}
              sharedCookiesEnabled
              originWhitelist={['http://*', 'https://*', 'about:*']}
            />
          </Animated.View>
          {isPreviewTransitioning && transitionPreview ? (
            <Animated.Image
              source={{ uri: transitionPreview }}
              resizeMode="cover"
              pointerEvents="none"
              style={[styles.webViewFrame, pageMotion, styles.transitionPreview]}
            />
          ) : null}
        </Animated.View>
      ) : (
          <View collapsable={false} style={styles.newTabGestureHost}>
            <NewTabScreen
              blurTargetRef={blurTargetRef}
              bottomBarEntryKey={homeControlsEntryKey}
              searchHistory={searchHistory}
              onSelectHistory={(url) => { void submitAddress(url); }}
              onDeleteHistory={(url) => setSearchHistory((current) => current.filter((entry) => entry !== url))}
              addressDraft={addressDraft}
              onAddressChange={(value) => handleAddressChange(value, 'home')}
              onSubmit={(value) => { void submitAddress(value); }}
              onFocus={() => setIsEditingAddress(true)}
              onBlur={() => setIsEditingAddress(false)}
              addressInputRef={homeAddressInputRef}
              providerId={selectedProvider}
              providerPopoverOpen={isProviderPopoverOpen && providerAnchorRef.current === 'home'}
              onProviderPopoverChange={setIsProviderPopoverOpen}
              providerTriggerRef={homeProviderTriggerRef}
              providerQuery={providerQuery}
              onChooseProvider={chooseSearchProvider}
              onCancelProviderSearch={cancelProviderSearch}
            />
          </View>
      )}

      {hasPage && !splitUrl && (
        <Animated.View
          onLayout={({ nativeEvent }) => {
            if (!isCompactAddress && !isDockOrb) setPillSize(nativeEvent.layout);
          }}
          pointerEvents={chromeVisible && !isTabOverviewOpen && !(isDockOrb && isPageScrolling) ? 'auto' : 'none'}
          style={[styles.dockPill, { backgroundColor: toolbarBackgroundColor }, dockMotion]}>
          <AppThemeGrain amount={appGrainAmount} borderRadius={isDockOrb ? 28 : isCompactAddress ? 26 : 32} />
          {!isCompactAddress && !isDockOrb ? (
            <GestureDetector gesture={dockGesture}>
              <View style={styles.pillGrip}>
                <BrowserGlyph name="grip" size={18} color={toolbarTextColor} />
              </View>
            </GestureDetector>
          ) : null}
            {activeTab ? (
              <PageAddressBar
                tab={activeTab}
                isCompact={isCompactAddress}
                isOrb={isDockOrb}
                orbX={orbX}
                orbY={orbY}
                screenWidth={screenWidth}
                screenHeight={screenHeight}
                onOrbPositionChange={(x, y) => {
                  void AsyncStorage.setItem(ORB_POSITION_KEY, JSON.stringify({ x, y }));
                }}
                addressValue={addressDraft}
                isEditing={isEditingAddress}
                isLoading={isLoading}
                toolbarTextColor={toolbarTextColor}
                pageBarColor={chromePageBarColor}
                canGoBack={canGoBack}
                canGoForward={canGoForward}
                blurTargetRef={blurTargetRef}
                overflowOpen={isOverflowOpen}
                colorTarget={activeColorTarget}
                colorValue={activeColorTarget === 'background'
                  ? activeTab.websiteBackgroundColor ?? activeTab.pageSurfaceColor ?? '#FFFFFF'
                  : activeTab.websiteTextColor ?? pageBarTextColor}
                addressInputRef={dockAddressInputRef}
                onAddressChange={(value) => handleAddressChange(value, 'dock')}
                onFocus={() => setIsEditingAddress(true)}
                onBlur={() => setIsEditingAddress(false)}
                pageZoom={pageZoom}
                isDesktopSite={isDesktopSite}
                onZoomChange={(zoom) => {
                  setPageZoom(zoom);
                  webViewRef.current?.injectJavaScript(`;(function(){document.documentElement.style.zoom=${JSON.stringify(String(zoom))};})();true;`);
                }}
                onDesktopChange={(desktop) => {
                  setIsDesktopSite(desktop);
                  setTimeout(() => webViewRef.current?.reload(), 60);
                }}
                recentTabs={recentTabs.slice(0, 2)}
                onOpenRecentTabs={() => void minimizePageToRecentTabs()}
                onSubmit={(value) => { void submitAddress(value); }}
                onOverflowChange={setIsOverflowOpen}
                onGoBack={() => { setIsOverflowOpen(false); webViewRef.current?.goBack(); }}
                onGoForward={() => { setIsOverflowOpen(false); webViewRef.current?.goForward(); }}
                onRefresh={() => { setIsOverflowOpen(false); webViewRef.current?.reload(); }}
                onColorTargetChange={setActiveColorTarget}
                onColorChange={(color) => setWebsiteColor(activeColorTarget === 'background' ? 'websiteBackgroundColor' : 'websiteTextColor', color)}
                onColorReset={() => setWebsiteColor(activeColorTarget === 'background' ? 'websiteBackgroundColor' : 'websiteTextColor', null)}
                onCollapse={() => setIsDockOrb(true)}
                onExpand={() => {
                  setIsDockOrb(false);
                  setIsDockCollapsed(false);
                  webViewRef.current?.injectJavaScript('window.__thermalResetScrollState&&window.__thermalResetScrollState();true;');
                }}
              />
            ) : null}
        </Animated.View>
      )}

      {isTabOverviewOpen && (
        <RecentTabsScreen
          tabs={tabs}
          recentTabs={recentTabs}
          screenWidth={screenWidth}
          cardWidth={tabCardWidth}
          cardHeight={tabCardHeight}
          transitioning={isRecentTransitioning}
          bottomInset={insets.bottom}
          onSelect={selectRecentTab}
          onOpenSearch={() => {
            providerAnchorRef.current = 'recent';
            setAddressDraft('');
            setIsRecentSearchOpen(true);
          }}
          onCloseTab={closeRecentTab}
        />
      )}
      <NewTabSearchSheet
        isOpen={isRecentSearchOpen}
        onOpenChange={setIsRecentSearchOpen}
        blurTargetRef={blurTargetRef}
        addressDraft={addressDraft}
        onAddressChange={(value) => handleAddressChange(value, 'recent')}
        onSubmit={submitRecentSearch}
        onFocus={() => {
          providerAnchorRef.current = 'recent';
          setIsEditingAddress(true);
        }}
        onBlur={() => setIsEditingAddress(false)}
        addressInputRef={recentAddressInputRef}
        providerId={selectedProvider}
        providerPopoverOpen={isProviderPopoverOpen && providerAnchorRef.current === 'recent'}
        onProviderPopoverChange={setIsProviderPopoverOpen}
        providerTriggerRef={recentProviderTriggerRef}
        providerQuery={providerQuery}
        onChooseProvider={chooseSearchProvider}
        onCancelProviderSearch={cancelProviderSearch}
      />
      {contextTarget ? (
        <WebContextMenu
          target={contextTarget}
          blurTargetRef={blurTargetRef}
          onAction={(action, menuRect) => { void handleContextAction(action, menuRect); }}
          onDismiss={() => setContextTarget(null)}
        />
      ) : null}
      {Platform.OS !== 'android' && fontSelection && !isFontInfoOpen ? (
        <View
          style={[styles.fontActions, {
            left: Math.max(12, Math.min(fontSelection.x, screenWidth - 300)),
            top: Math.max(insets.top + 8, Math.min(fontSelection.y + 8, screenHeight - 58)),
          }]}
        >
          <Pressable accessibilityRole="button" accessibilityLabel="Ask ChatGPT about selected text" onPress={() => { void openSelectionInAssistant('chatgpt'); }} style={styles.fontAction}>
            <Text style={styles.fontActionText}>ChatGPT</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Search selected text with Perplexity" onPress={() => { void openSelectionInAssistant('perplexity'); }} style={styles.fontAction}>
            <Text style={styles.fontActionText}>Perplexity</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="About selected font" onPress={openFontInfo} style={styles.fontAction}>
            <Text style={styles.fontActionText}>About font</Text>
          </Pressable>
        </View>
      ) : null}
      <FontInfoSheet
        font={fontSelection?.font ?? null}
        isOpen={isFontInfoOpen}
        blurTargetRef={blurTargetRef}
        onOpenChange={handleFontInfoOpenChange}
      />
      <LinkPreviewOverlay
        uri={previewUrl}
        anchor={previewAnchor}
        sourceRect={previewSourceRect}
        onClose={() => { setPreviewUrl(null); setPreviewAnchor(null); setPreviewSourceRect(null); }}
      />
      {splitUrl ? (
        <SplitViewPane
          uri={splitUrl}
          blurTargetRef={blurTargetRef}
          progress={splitProgress}
          size={splitSize}
          secondAtTop={secondPaneAtTop}
          onSwapOrder={swapSplitOrder}
          onClose={closeSplitView}
        />
      ) : null}
    </BlurTargetView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  recentsCanvas: { backgroundColor: 'transparent' },
  webViewTrack: { ...StyleSheet.absoluteFill, backgroundColor: 'transparent' },
  webViewFrame: { ...StyleSheet.absoluteFill, backgroundColor: '#FFFFFF' },
  hiddenWebViewFrame: { opacity: 0 },
  previewWebViewHidden: { opacity: 0 },
  transitionPreview: { zIndex: 2, borderRadius: 24, overflow: 'hidden' },
  webView: { ...StyleSheet.absoluteFill, backgroundColor: '#FFFFFF' },
  pressed: { opacity: 0.68 },
  newTabGestureHost: { flex: 1 },
  dockPill: { position: 'absolute', minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 8, borderRadius: 32, backgroundColor: '#FFFFFF', borderWidth: 0, shadowColor: '#101820', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.16, shadowRadius: 18, elevation: 20, zIndex: 20 },
  pillGrip: { width: 29, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: 'transparent' },
  pillTabs: { width: 46, height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: 23 },
  pillTabCount: { color: '#444A4F', fontSize: 11, fontWeight: '700' },
  fontActions: { position: 'absolute', zIndex: 60, flexDirection: 'row', gap: 5, padding: 5, borderRadius: 23, backgroundColor: '#252A2E', elevation: 8, shadowColor: '#000000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.22, shadowRadius: 7 },
  fontAction: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 11, borderRadius: 19, backgroundColor: '#3A4147' },
  fontActionText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
});