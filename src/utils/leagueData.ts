import { Ionicons } from '@expo/vector-icons';
import { PlayerProfile } from '../context/AuthContext';
import { ModeProgressData } from '../context/GameContext';
import { COLORS } from '../theme';
import { GameMode } from '../types/puzzle';
import { FirebaseLeaderboardEntry } from './firebaseLeaderboard';

export type LeagueFilter = 'all' | GameMode;

export interface LeaguePlayer {
  id: string;
  name: string;
  avatarId: string;
  cleared: number;
  score: number;
  level: number;
  isCurrentUser?: boolean;
}

export const MODE_FILTERS: {
  key: LeagueFilter;
  label: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  accent: string;
}[] = [
  { key: 'all', label: 'ALL MODES', subtitle: 'Combined 10-Game Cup', icon: 'trophy', accent: COLORS.accentRed },
  { key: 'matchstick', label: 'MATCHSTICK', subtitle: 'Classic Stick Puzzles', icon: 'flame', accent: '#D93829' },
  { key: 'block', label: 'BLOCK 8×8', subtitle: 'Grid Line Clear', icon: 'apps', accent: '#2E7D32' },
  { key: 'spark', label: 'SPARK FOCUS', subtitle: 'Attention Track IQ', icon: 'scan', accent: '#7C3AED' },
  { key: 'fireleap', label: 'SPARK FINDER', subtitle: 'Matchbox Shuffle IQ', icon: 'eye', accent: '#D97706' },
  { key: 'crush', label: 'COLOR FLOW', subtitle: 'Connect Matching Dots', icon: 'git-commit', accent: '#E11D48' },
  { key: 'math', label: 'COLOR SORT', subtitle: 'Water Tube Logic', icon: 'color-filter', accent: '#1E3A5F' },
  { key: 'word', label: 'WORD SCRAMBLE', subtitle: 'Swipe & Find Words', icon: 'text', accent: '#B55400' },
  { key: 'jigsaw', label: 'JIGSAW', subtitle: 'Picture Piece Builder', icon: 'extension-puzzle', accent: '#0077B6' },
  { key: 'memory', label: 'MEMORY MATCH', subtitle: 'Card Flip Pairs', icon: 'albums', accent: '#0077B6' },
  { key: 'riddle', label: 'RIDDLE QUEST', subtitle: 'Brain Teasers', icon: 'help-buoy', accent: '#6A1B4D' },
];

export const MODE_RIVALS: Record<LeagueFilter, Omit<LeaguePlayer, 'isCurrentUser'>[]> = {
  all: [],
  matchstick: [],
  math: [],
  riddle: [],
  block: [],
  memory: [],
  word: [],
  crush: [],
  jigsaw: [],
  spark: [],
  fireleap: [],
};

export function getTierInfo(cleared: number): { name: string; color: string; nextTarget: number } {
  if (cleared >= 40) return { name: 'MASTER', color: '#1E3A5F', nextTarget: 50 };
  if (cleared >= 25) return { name: 'DIAMOND', color: '#6A1B4D', nextTarget: 40 };
  if (cleared >= 12) return { name: 'GOLD', color: '#D4A359', nextTarget: 25 };
  if (cleared >= 5) return { name: 'SILVER', color: '#7A7A7A', nextTarget: 12 };
  return { name: 'BRONZE', color: '#9E2A2B', nextTarget: 5 };
}

export function getSeasonTimeLeft(): string {
  const now = new Date();
  const daysUntilSunday = (7 - now.getDay()) % 7 || 7;
  const hoursLeft = 23 - now.getHours();
  return `${daysUntilSunday}d ${hoursLeft}h left`;
}

function getModeClearedAndPoints(modeData?: ModeProgressData) {
  let cleared = 0;
  let points = 0;
  Object.values(modeData?.levelProgress ?? {}).forEach((lvl) => {
    const count = Object.keys(lvl.completedStages).length;
    cleared += count;
    points += count * 25 + (count >= 50 ? 250 : 0);
  });
  return { cleared, points, unlockedLevel: modeData?.unlockedLevel ?? 1 };
}

export function computeModeLeagueSummary(
  filter: LeagueFilter,
  modes: Record<GameMode, ModeProgressData>,
  completedCount: number,
  _score: number,
  user: PlayerProfile | null,
  remoteEntries: FirebaseLeaderboardEntry[] = [],
  currentPlayerId: string | null = null
) {
  let userCleared = 0;
  let userScore = 0;
  let userLevel = 1;

  if (filter === 'all') {
    const allStats = (Object.keys(modes) as GameMode[]).map((m) =>
      getModeClearedAndPoints(modes[m])
    );
    const totalClearedAll = allStats.reduce((acc, s) => acc + s.cleared, 0);
    userCleared = Math.max(completedCount, totalClearedAll);
    userScore = allStats.reduce((acc, s) => acc + s.points, 0);
    userLevel = Math.max(1, ...allStats.map((s) => s.unlockedLevel));
  } else {
    const stats = getModeClearedAndPoints(modes[filter]);
    userCleared = stats.cleared;
    userScore = stats.points;
    userLevel = stats.unlockedLevel;
  }

  const tier = getTierInfo(userCleared);
  const me: LeaguePlayer = {
    id: currentPlayerId || 'current_user',
    name: user?.name ?? 'You (Guest)',
    avatarId: user?.avatarId ?? 'flame',
    cleared: userCleared,
    score: userScore,
    level: userLevel,
    isCurrentUser: true,
  };
  const remotePlayers: LeaguePlayer[] = remoteEntries
    .filter((e) => e.id !== currentPlayerId)
    .map((e) => {
      const m = e.modes?.[filter] ?? { cleared: 0, score: 0, level: 1 };
      return {
        id: e.id,
        name: e.name || 'Player',
        avatarId: e.avatarId || 'flame',
        cleared: m.cleared ?? 0,
        score: m.score ?? 0,
        level: m.level ?? 1,
        isCurrentUser: false,
      };
    });

  const standings: LeaguePlayer[] = [...remotePlayers, me].sort(
    (a, b) => b.score - a.score || b.cleared - a.cleared
  );
  const myRank = standings.findIndex((p) => p.isCurrentUser) + 1;
  return { userCleared, userScore, userLevel, tier, standings, myRank };
}
