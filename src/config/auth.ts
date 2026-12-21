/**
 * Google OAuth Client IDs for expo-auth-session.
 * Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID (and iOS/Android IDs) in .env to enable live Google OAuth.
 * When not configured, the app uses a Demo Google Sign-In flow so you can test the full UI immediately.
 */
export const GOOGLE_AUTH_CONFIG = {
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '',
  androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ?? '',
};

export const isGoogleOAuthConfigured = Boolean(
  GOOGLE_AUTH_CONFIG.webClientId ||
    GOOGLE_AUTH_CONFIG.iosClientId ||
    GOOGLE_AUTH_CONFIG.androidClientId
);
