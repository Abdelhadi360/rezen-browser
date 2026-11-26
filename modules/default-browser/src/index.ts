import { requireNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

type RezenDefaultBrowserModule = {
  isDefaultBrowser: () => Promise<boolean>;
  requestDefaultBrowser: () => Promise<boolean>;
};

const nativeModule = Platform.OS === 'android'
  ? requireNativeModule<RezenDefaultBrowserModule>('RezenDefaultBrowser')
  : null;

export function isDefaultBrowser() {
  return nativeModule?.isDefaultBrowser() ?? Promise.resolve(false);
}

export function requestDefaultBrowser() {
  return nativeModule?.requestDefaultBrowser() ?? Promise.resolve(false);
}
