import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PlayerProfile } from '../context/AuthContext';
import { ModeProgressData } from '../context/GameContext';
import { GameMode } from '../types/puzzle';

const PLAYER_ID_KEY = '@matchstick_firebase_player_id_v1';

export interface FirebaseModeStats {
  cleared: number;
  score: number;
  level: number;
}

export interface FirebaseLeaderboardEntry {
  id: string;
  name: string;
  avatarId: string;
  platform?: string;
  coins?: number;
  hintsRemaining?: number;
  totalPlaySeconds?: number;
  sessionsCount?: number;
  updatedAt: number;
  modes: Record<'all' | GameMode, FirebaseModeStats>;
}

export interface PlayerSyncMeta {
  coins?: number;
  hintsRemaining?: number;
  totalPlaySeconds?: number;
  sessionsCount?: number;
}

const DEFAULT_FIREBASE_DB_URL = 'https://matchstickmindpuzzle-3ff05-default-rtdb.firebaseio.com';

export function getFirebaseDbUrl(): string | null {
  const raw = process.env.EXPO_PUBLIC_FIREBASE_DB_URL?.trim() || DEFAULT_FIREBASE_DB_URL;
  if (!raw || !/^https:\/\/.+/i.test(raw)) return null;
  return raw.replace(/\/+$/, '');
}

export async function getOrCreatePlayerId(): Promise<string> {
  try {
    const existing = await AsyncStorage.getItem(PLAYER_ID_KEY);
    if (existing) return existing;
    const generated = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    await AsyncStorage.setItem(PLAYER_ID_KEY, generated);
    return generated;
  } catch {
    return `p_${Date.now().toString(36)}`;
  }
}

export function calcModeStats(modeData?: ModeProgressData): FirebaseModeStats {
  let cleared = 0;
  let score = 0;
  Object.values(modeData?.levelProgress ?? {}).forEach((lvl) => {
    const count = Object.keys(lvl.completedStages).length;
    cleared += count;
    score += count * 25 + (count >= 50 ? 250 : 0);
  });
  return { cleared, score, level: modeData?.unlockedLevel ?? 1 };
}

export function buildPlayerLeaderboardPayload(
  playerId: string,
  modes: Record<GameMode, ModeProgressData>,
  completedCount: number,
  user: PlayerProfile | null,
  meta?: PlayerSyncMeta
): FirebaseLeaderboardEntry {
  const modeKeys = Object.keys(modes) as GameMode[];
  const perMode = {} as Record<'all' | GameMode, FirebaseModeStats>;
  let totalCleared = 0;
  let totalScore = 0;
  let maxLevel = 1;

  for (const m of modeKeys) {
    const s = calcModeStats(modes[m]);
    perMode[m] = s;
    totalCleared += s.cleared;
    totalScore += s.score;
    if (s.level > maxLevel) maxLevel = s.level;
  }

  perMode.all = {
    cleared: Math.max(completedCount, totalCleared),
    score: totalScore,
    level: maxLevel,
  };

  return {
    id: playerId,
    name: user?.name?.trim() || 'Player',
    avatarId: user?.avatarId || 'flame',
    platform: Platform.OS,
    coins: meta?.coins ?? 0,
    hintsRemaining: meta?.hintsRemaining ?? 0,
    totalPlaySeconds: meta?.totalPlaySeconds ?? 0,
    sessionsCount: meta?.sessionsCount ?? 1,
    updatedAt: Date.now(),
    modes: perMode,
  };
}

export async function syncPlayerToFirebase(
  modes: Record<GameMode, ModeProgressData>,
  completedCount: number,
  user: PlayerProfile | null,
  meta?: PlayerSyncMeta
): Promise<string | null> {
  const dbUrl = getFirebaseDbUrl();
  if (!dbUrl) return null;
  try {
    const playerId = await getOrCreatePlayerId();
    const payload = buildPlayerLeaderboardPayload(playerId, modes, completedCount, user, meta);
    await fetch(`${dbUrl}/leaderboard/${encodeURIComponent(playerId)}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return playerId;
  } catch {
    return null;
  }
}

export async function fetchFirebaseLeaderboard(): Promise<FirebaseLeaderboardEntry[]> {
  const dbUrl = getFirebaseDbUrl();
  if (!dbUrl) return [];
  try {
    const res = await fetch(`${dbUrl}/leaderboard.json`);
    if (!res.ok) return [];
    const data = (await res.json()) as Record<string, FirebaseLeaderboardEntry> | null;
    if (!data || typeof data !== 'object') return [];
    return Object.values(data).filter(
      (entry): entry is FirebaseLeaderboardEntry =>
        Boolean(entry && typeof entry.id === 'string' && entry.modes)
    );
  } catch {
    return [];
  }
}
