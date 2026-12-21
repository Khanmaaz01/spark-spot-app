import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { getFirebaseDbUrl, getOrCreatePlayerId } from './firebaseLeaderboard';

const REMINDERS_ENABLED_KEY = '@matchstick_reminders_enabled_v1';
const EAS_PROJECT_ID = 'a46f0f3c-b02f-4bda-b22a-cf9dc274ea2f';

interface RemoteReminderConfig {
  enabled: boolean;
  title: string;
  body: string;
  hour: number;
  minute: number;
}

const DEFAULT_REMINDER: RemoteReminderConfig = {
  enabled: true,
  title: '🔥 MatchStick Mind Puzzle',
  body: 'Your Daily Free Gift & 10 Brain Games are waiting! Keep your streak alive!',
  hour: 19,
  minute: 0,
};

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function getRemindersEnabled(): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(REMINDERS_ENABLED_KEY);
    return val !== 'false';
  } catch {
    return true;
  }
}

export async function setRemindersEnabledPref(enabled: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(REMINDERS_ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

async function fetchRemoteReminderConfig(): Promise<RemoteReminderConfig> {
  const dbUrl = getFirebaseDbUrl();
  if (!dbUrl) return DEFAULT_REMINDER;
  try {
    const res = await fetch(`${dbUrl}/notificationConfig.json`);
    if (!res.ok) return DEFAULT_REMINDER;
    const data = (await res.json()) as Partial<RemoteReminderConfig> | null;
    if (!data || typeof data !== 'object') return DEFAULT_REMINDER;
    return {
      enabled: data.enabled !== false,
      title: data.title || DEFAULT_REMINDER.title,
      body: data.body || DEFAULT_REMINDER.body,
      hour: typeof data.hour === 'number' && data.hour >= 0 && data.hour <= 23 ? data.hour : 19,
      minute:
        typeof data.minute === 'number' && data.minute >= 0 && data.minute <= 59
          ? data.minute
          : 0,
    };
  } catch {
    return DEFAULT_REMINDER;
  }
}

async function syncPushTokenToFirebase(): Promise<void> {
  const dbUrl = getFirebaseDbUrl();
  if (!dbUrl || Platform.OS === 'web') return;
  try {
    const tokenRes = await Notifications.getExpoPushTokenAsync({
      projectId: EAS_PROJECT_ID,
    });
    const token = tokenRes?.data;
    if (!token) return;
    const playerId = await getOrCreatePlayerId();
    await fetch(`${dbUrl}/pushTokens/${encodeURIComponent(playerId)}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId,
        token,
        platform: Platform.OS,
        updatedAt: Date.now(),
      }),
    });
  } catch {
    // Expo Go / emulator without FCM may skip push token registration
  }
}

export async function setupReminderNotifications(forceEnabled?: boolean): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const enabled = forceEnabled !== undefined ? forceEnabled : await getRemindersEnabled();
    if (!enabled) {
      await Notifications.cancelAllScheduledNotificationsAsync();
      return false;
    }

    const existing = await Notifications.getPermissionsAsync();
    let finalStatus = existing.status;
    if (finalStatus !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      finalStatus = requested.status;
    }
    if (finalStatus !== 'granted') {
      return false;
    }

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('daily-reminders', {
        name: 'Daily Puzzle Reminders',
        importance: 3 as Notifications.AndroidImportance,
        vibrationPattern: [0, 200, 150, 200],
        lightColor: '#D93829',
      });
    }

    // Register Expo/FCM push token to Firebase Realtime Database for remote push campaigns
    void syncPushTokenToFirebase();

    const cfg = await fetchRemoteReminderConfig();
    await Notifications.cancelAllScheduledNotificationsAsync();

    if (!cfg.enabled) return false;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: cfg.title,
        body: cfg.body,
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: cfg.hour,
        minute: cfg.minute,
      },
    });

    return true;
  } catch {
    return false;
  }
}

export async function toggleReminderNotifications(nextEnabled: boolean): Promise<boolean> {
  await setRemindersEnabledPref(nextEnabled);
  if (!nextEnabled) {
    if (Platform.OS !== 'web') {
      await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
    }
    return false;
  }
  return setupReminderNotifications(true);
}
