import { NativeModules, Platform } from 'react-native';

function getDevLanHostname(): string | null {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.hostname) {
    return window.location.hostname;
  }
  const scriptURL: string | undefined = NativeModules?.SourceCode?.scriptURL;
  if (scriptURL) {
    const match = scriptURL.match(/^https?:\/\/([^/:]+)(?::\d+)?/i);
    if (match?.[1]) {
      return match[1];
    }
  }
  return null;
}

/**
 * Returns the backend API base URL.
 * In production builds (!__DEV__), localhost URLs are disabled so the app
 * never attempts cleartext local connections on Play Store user devices.
 */
const DEFAULT_LIVE_API_URL = 'https://matchstick-puzzle-app.onrender.com';

export function getApiBaseUrl(): string | null {
  const envUrl =
    process.env.EXPO_PUBLIC_API_URL?.trim() || process.env.EXPO_PUBLIC_OTP_API_URL?.trim();
  if (envUrl) {
    const isLocalHttp = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(envUrl);
    if (!isLocalHttp) {
      return envUrl.replace(/\/$/, '');
    }
    if (__DEV__) {
      const lanHost = getDevLanHostname();
      if (lanHost && lanHost !== 'localhost' && lanHost !== '127.0.0.1') {
        return `http://${lanHost}:3001`;
      }
      return envUrl.replace(/\/$/, '');
    }
    return DEFAULT_LIVE_API_URL;
  }

  if (__DEV__) {
    const lanHost = getDevLanHostname();
    if (lanHost) {
      return `http://${lanHost}:3001`;
    }
    return 'http://localhost:3001';
  }

  return DEFAULT_LIVE_API_URL;
}
