import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppLanguage, isValidLanguage } from '../i18n/translations';
import { getApiBaseUrl } from '../utils/apiConfig';
import { MatchstickThemeId } from '../utils/playBilling';
import {
  COMPLETED_TILE_PALETTE,
  DARK_COLORS,
  INITIAL_HINTS,
  LEVEL_COMPLETION_COINS,
  LEVEL_COMPLETION_HINTS,
  LIGHT_COLORS,
  MILESTONE_HINT_STAGES,
  STAGES_PER_LEVEL,
  TOTAL_LEVELS,
  ThemeColors,
} from '../theme';
import { GameMode } from '../types/puzzle';

const STORAGE_KEY = '@matchstick_puzzle_state_v3';
const INITIAL_COINS = 0;
const FIRST_CLEAR_COINS = 25;
const REPLAY_CLEAR_COINS = 5;
const DAILY_COOLDOWN_MS = 24 * 60 * 60 * 1000;
export const FREE_SPIN_COOLDOWN_MS = 12 * 60 * 60 * 1000;

export interface LevelProgressData {
  unlockedStage: number;
  completedStages: Record<number, string>;
  claimedMilestones: number[];
  levelBonusClaimed: boolean;
}

export interface ModeProgressData {
  unlockedLevel: number;
  currentLevel: number;
  levelProgress: Record<number, LevelProgressData>;
}

interface PersistedState {
  modes: Record<GameMode, ModeProgressData>;
  hintsRemaining: number;
  coins: number;
  hapticsEnabled: boolean;
  soundEnabled: boolean;
  musicEnabled: boolean;
  language: AppLanguage;
  lastDailyClaim: number | null;
  lastFreeSpinAt: number | null;
  totalPlaySeconds: number;
  sessionsCount: number;
  personalizedAds: boolean;
  diagnosticsEnabled: boolean;
  privacyConsentUpdatedAt: number | null;
  isAdFree: boolean;
  unlockedThemes: MatchstickThemeId[];
  activeThemeId: MatchstickThemeId;
  unlockedGameUpgrades: GameMode[];
  unlockedCosmetics: string[];
  equippedCosmetics: Record<string, string>;
  darkModeEnabled: boolean;
}

export interface CompleteStageResult {
  earnedCoins: number;
  bonusHints: number;
  levelJustCompleted: boolean;
}

export interface RemoteShopItem {
  id: string;
  category: string;
  title: string;
  desc: string;
  starCost: number;
  icon?: string;
  bg?: string;
  enabled: boolean;
  soldCount?: number;
  equippedCount?: number;
}

export interface RemoteAppConfig {
  adsEnabled: boolean;
  bannerAdsEnabled: boolean;
  interstitialEveryNStages: number;
  rewardedAdsEnabled: boolean;
  rewardedAdHints: number;
  rewardedAdCoins?: number;
  blockHoldEnabled?: boolean;
  blockFreeHolds?: number;
  blockAdHoldBonus?: number;
  admobAndroidBannerId?: string;
  admobIosBannerId?: string;
  admobInterstitialId?: string;
  admobRewardedId?: string;
  announcementText: string;
  maintenanceMode: boolean;
  shopCatalog?: RemoteShopItem[];
}

const DEFAULT_REMOTE_CONFIG: RemoteAppConfig = {
  adsEnabled: true,
  bannerAdsEnabled: true,
  interstitialEveryNStages: 3,
  rewardedAdsEnabled: true,
  rewardedAdHints: 1,
  rewardedAdCoins: 25,
  admobAndroidBannerId: 'ca-app-pub-3940256099942544/6300978111',
  admobIosBannerId: 'ca-app-pub-3940256099942544/2934735716',
  admobInterstitialId: 'ca-app-pub-3940256099942544/1033173712',
  admobRewardedId: 'ca-app-pub-3940256099942544/5224354917',
  blockHoldEnabled: true,
  blockFreeHolds: 2,
  blockAdHoldBonus: 1,
  announcementText: '',
  maintenanceMode: false,
};

interface GameContextValue extends PersistedState {
  isLoaded: boolean;
  colors: ThemeColors;
  remoteConfig: RemoteAppConfig;
  unlockedLevel: number;
  currentLevel: number;
  completedCount: number;
  score: number;
  canClaimDaily: boolean;
  canFreeSpin: boolean;
  recordFreeSpin: () => void;
  getLevelStats: (level: number, mode?: GameMode) => {
    unlockedStage: number;
    completedStages: Record<number, string>;
    completedCount: number;
    isLevelCompleted: boolean;
  };
  getModeUnlockedLevel: (mode: GameMode) => number;
  setCurrentLevel: (level: number, mode?: GameMode) => void;
  completeStage: (level: number, stageId: number, mode?: GameMode) => CompleteStageResult;
  consumeHint: () => boolean;
  buyHintsWithCoins: (hintAmount: number, coinCost: number) => boolean;
  addCoins: (amount: number) => void;
  spendCoins: (cost: number) => boolean;
  grantReward: (coinsAmount: number, hintsAmount: number) => void;
  claimDailyReward: () => { claimed: boolean; hintsAdded: number; coinsAdded: number };
  toggleHaptics: () => void;
  toggleSound: () => void;
  toggleMusic: () => void;
  toggleDarkMode: () => void;
  setLanguage: (lang: AppLanguage) => void;
  setPersonalizedAds: (enabled: boolean) => void;
  setDiagnosticsEnabled: (enabled: boolean) => void;
  resetPrivacyChoices: () => void;
  unlockAdFree: () => void;
  unlockThemeWithStars: (themeId: MatchstickThemeId, starCost: number) => boolean;
  unlockThemesFromBilling: (themeIds: MatchstickThemeId[]) => void;
  selectMatchstickTheme: (themeId: MatchstickThemeId) => void;
  unlockGameUpgrades: (modes: GameMode[]) => void;
  unlockCosmetic: (cosmeticId: string) => void;
  equipCosmetic: (slotKey: string, cosmeticId: string) => void;
  unequipCosmetic: (slotKey: string) => void;
  resetProgress: () => Promise<void>;
}

const EMPTY_LEVEL: LevelProgressData = {
  unlockedStage: 1,
  completedStages: {},
  claimedMilestones: [],
  levelBonusClaimed: false,
};

const createEmptyMode = (): ModeProgressData => ({
  unlockedLevel: 1,
  currentLevel: 1,
  levelProgress: { 1: { ...EMPTY_LEVEL } },
});

const DEFAULT_STATE: PersistedState = {
  modes: {
    matchstick: createEmptyMode(),
    spark: createEmptyMode(),
    fireleap: createEmptyMode(),
    sparkjump: createEmptyMode(),
    sparkpattern: createEmptyMode(),
    sparkreflex: createEmptyMode(),
  },
  hintsRemaining: INITIAL_HINTS,
  coins: INITIAL_COINS,
  hapticsEnabled: true,
  soundEnabled: true,
  musicEnabled: true,
  language: 'en',
  lastDailyClaim: null,
  lastFreeSpinAt: null,
  totalPlaySeconds: 0,
  sessionsCount: 1,
  personalizedAds: false,
  diagnosticsEnabled: true,
  privacyConsentUpdatedAt: null,
  isAdFree: false,
  unlockedThemes: ['classic'],
  activeThemeId: 'classic',
  unlockedGameUpgrades: [],
  unlockedCosmetics: [],
  equippedCosmetics: {},
  darkModeEnabled: true,
};

const GameContext = createContext<GameContextValue | undefined>(undefined);

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(DEFAULT_STATE);
  const stateRef = useRef(state);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [remoteConfig, setRemoteConfig] = useState<RemoteAppConfig>(DEFAULT_REMOTE_CONFIG);

  useEffect(() => {
    const apiBase = getApiBaseUrl();
    if (!apiBase) return;
    let active = true;
    let iv: ReturnType<typeof setInterval> | null = null;

    const loadRemoteConfig = () => {
      fetch(`${apiBase}/app-config`)
        .then((r) => r.json())
        .then((d: { ok?: boolean; config?: Partial<RemoteAppConfig> }) => {
          if (active && d.ok && d.config) {
            setRemoteConfig({
              ...DEFAULT_REMOTE_CONFIG,
              ...d.config,
              admobAndroidBannerId:
                d.config.admobAndroidBannerId || DEFAULT_REMOTE_CONFIG.admobAndroidBannerId,
              admobIosBannerId:
                d.config.admobIosBannerId || DEFAULT_REMOTE_CONFIG.admobIosBannerId,
              admobInterstitialId:
                d.config.admobInterstitialId || DEFAULT_REMOTE_CONFIG.admobInterstitialId,
              admobRewardedId:
                d.config.admobRewardedId || DEFAULT_REMOTE_CONFIG.admobRewardedId,
            });
          }
        })
        .catch(() => {
          // Stop aggressive polling when local/offline server is unreachable to avoid console spam
          if (iv) {
            clearInterval(iv);
            iv = null;
          }
        });
    };

    loadRemoteConfig();
    const pollMs = __DEV__ ? 5000 : 60000;
    iv = setInterval(loadRemoteConfig, pollMs);
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') loadRemoteConfig();
    });

    return () => {
      active = false;
      if (iv) clearInterval(iv);
      sub.remove();
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw && mounted) {
          const parsed = JSON.parse(raw) as Partial<PersistedState>;
          setState({
            modes: {
              matchstick: parsed.modes?.matchstick ?? createEmptyMode(),
              spark: (parsed.modes as Partial<Record<GameMode, ModeProgressData>>)?.spark ?? createEmptyMode(),
              fireleap: (parsed.modes as Partial<Record<GameMode, ModeProgressData>>)?.fireleap ?? createEmptyMode(),
              sparkjump: (parsed.modes as Partial<Record<GameMode, ModeProgressData>>)?.sparkjump ?? createEmptyMode(),
              sparkpattern: (parsed.modes as Partial<Record<GameMode, ModeProgressData>>)?.sparkpattern ?? createEmptyMode(),
              sparkreflex: (parsed.modes as Partial<Record<GameMode, ModeProgressData>>)?.sparkreflex ?? createEmptyMode(),
            },
            hintsRemaining:
              typeof parsed.hintsRemaining === 'number' ? parsed.hintsRemaining : INITIAL_HINTS,
            coins: typeof parsed.coins === 'number' ? parsed.coins : INITIAL_COINS,
            hapticsEnabled:
              typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : true,
            soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
            musicEnabled: typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : true,
            language: isValidLanguage(parsed.language) ? parsed.language : 'en',
            lastDailyClaim:
              typeof parsed.lastDailyClaim === 'number' ? parsed.lastDailyClaim : null,
            lastFreeSpinAt:
              typeof parsed.lastFreeSpinAt === 'number' ? parsed.lastFreeSpinAt : null,
            totalPlaySeconds:
              typeof parsed.totalPlaySeconds === 'number' ? parsed.totalPlaySeconds : 0,
            sessionsCount:
              typeof parsed.sessionsCount === 'number' ? parsed.sessionsCount + 1 : 1,
            personalizedAds:
              typeof parsed.personalizedAds === 'boolean' ? parsed.personalizedAds : false,
            diagnosticsEnabled:
              typeof parsed.diagnosticsEnabled === 'boolean' ? parsed.diagnosticsEnabled : true,
            privacyConsentUpdatedAt:
              typeof parsed.privacyConsentUpdatedAt === 'number'
                ? parsed.privacyConsentUpdatedAt
                : null,
            isAdFree: typeof parsed.isAdFree === 'boolean' ? parsed.isAdFree : false,
            unlockedThemes: Array.isArray(parsed.unlockedThemes) && parsed.unlockedThemes.length > 0
              ? parsed.unlockedThemes
              : ['classic'],
            activeThemeId: parsed.activeThemeId ?? 'classic',
            unlockedGameUpgrades: Array.isArray(parsed.unlockedGameUpgrades)
              ? parsed.unlockedGameUpgrades
              : [],
            unlockedCosmetics: Array.isArray(parsed.unlockedCosmetics)
              ? parsed.unlockedCosmetics
              : [],
            equippedCosmetics:
              parsed.equippedCosmetics && typeof parsed.equippedCosmetics === 'object'
                ? parsed.equippedCosmetics
                : {},
            darkModeEnabled:
              typeof parsed.darkModeEnabled === 'boolean' ? parsed.darkModeEnabled : true,
          });
        }
      } catch (err) {
        console.warn('Failed to load game state:', err);
      } finally {
        if (mounted) setIsLoaded(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const persistQueueRef = useRef<Promise<void>>(Promise.resolve());
  const sessionPlaySecondsRef = useRef(0);

  const persist = useCallback((next: PersistedState) => {
    const withPlaytime: PersistedState =
      sessionPlaySecondsRef.current > 0
        ? { ...next, totalPlaySeconds: next.totalPlaySeconds + sessionPlaySecondsRef.current }
        : next;
    sessionPlaySecondsRef.current = 0;
    const payload = JSON.stringify(withPlaytime);
    persistQueueRef.current = persistQueueRef.current
      .then(() => AsyncStorage.setItem(STORAGE_KEY, payload))
      .catch((err) => {
        console.warn('Failed to persist game state:', err);
      });
  }, []);

  // Track active playtime in a ref (avoiding 10s global re-renders) and flush on background
  useEffect(() => {
    if (!isLoaded) return;
    const id = setInterval(() => {
      sessionPlaySecondsRef.current += 10;
    }, 10000);
    const sub = AppState.addEventListener('change', (nextState) => {
      if ((nextState === 'background' || nextState === 'inactive') && sessionPlaySecondsRef.current > 0) {
        const added = sessionPlaySecondsRef.current;
        sessionPlaySecondsRef.current = 0;
        setState((prev) => {
          const next = { ...prev, totalPlaySeconds: prev.totalPlaySeconds + added };
          persist(next);
          return next;
        });
      }
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [isLoaded, persist]);

  const getLevelStats = useCallback(
    (level: number, mode: GameMode = 'matchstick') => {
      const modeData = state.modes[mode] ?? createEmptyMode();
      const data = modeData.levelProgress[level] ?? EMPTY_LEVEL;
      const count = Object.keys(data.completedStages).length;
      return {
        unlockedStage: data.unlockedStage,
        completedStages: data.completedStages,
        completedCount: count,
        isLevelCompleted: count >= STAGES_PER_LEVEL,
      };
    },
    [state.modes]
  );

  const getModeUnlockedLevel = useCallback(
    (mode: GameMode) => state.modes[mode]?.unlockedLevel ?? 1,
    [state.modes]
  );

  const setCurrentLevel = useCallback(
    (level: number, mode: GameMode = 'matchstick') => {
      setState((prev) => {
        const modeData = prev.modes[mode] ?? createEmptyMode();
        const next: PersistedState = {
          ...prev,
          modes: {
            ...prev.modes,
            [mode]: {
              ...modeData,
              currentLevel: Math.max(1, Math.min(TOTAL_LEVELS, level)),
            },
          },
        };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const completeStage = useCallback(
    (level: number, stageId: number, mode: GameMode = 'matchstick'): CompleteStageResult => {
      const prev = stateRef.current;
      const modeData = prev.modes[mode] ?? createEmptyMode();
      const lvl = modeData.levelProgress[level] ?? { ...EMPTY_LEVEL };
      const existingColor = lvl.completedStages[stageId];
      const isFirstClear = !existingColor;
      const colorIndex = (stageId - 1) % COMPLETED_TILE_PALETTE.length;
      const assignedColor = existingColor ?? COMPLETED_TILE_PALETTE[colorIndex];

      const nextCompletedStages = {
        ...lvl.completedStages,
        [stageId]: assignedColor,
      };
      const nextCompletedCount = Object.keys(nextCompletedStages).length;

      const isMilestone = (MILESTONE_HINT_STAGES as readonly number[]).includes(stageId);
      const alreadyClaimed = lvl.claimedMilestones.includes(stageId);
      const milestoneHint = isMilestone && !alreadyClaimed ? 1 : 0;

      const levelJustCompleted =
        nextCompletedCount >= STAGES_PER_LEVEL && !lvl.levelBonusClaimed;
      const levelCoins = levelJustCompleted ? LEVEL_COMPLETION_COINS : 0;
      const levelHints = levelJustCompleted ? LEVEL_COMPLETION_HINTS : 0;
      const earnedCoins = (isFirstClear ? FIRST_CLEAR_COINS : REPLAY_CLEAR_COINS) + levelCoins;
      const bonusHints = milestoneHint + levelHints;

      const nextUnlockedLevel = levelJustCompleted
        ? Math.min(TOTAL_LEVELS, Math.max(modeData.unlockedLevel, level + 1))
        : modeData.unlockedLevel;

      const nextLevelProgress: Record<number, LevelProgressData> = {
        ...modeData.levelProgress,
        [level]: {
          unlockedStage: Math.min(
            STAGES_PER_LEVEL,
            Math.max(lvl.unlockedStage, stageId + 1)
          ),
          completedStages: nextCompletedStages,
          claimedMilestones:
            milestoneHint > 0 ? [...lvl.claimedMilestones, stageId] : lvl.claimedMilestones,
          levelBonusClaimed: lvl.levelBonusClaimed || levelJustCompleted,
        },
      };

      if (levelJustCompleted && level + 1 <= TOTAL_LEVELS && !nextLevelProgress[level + 1]) {
        nextLevelProgress[level + 1] = { ...EMPTY_LEVEL };
      }

      const next: PersistedState = {
        ...prev,
        modes: {
          ...prev.modes,
          [mode]: {
            ...modeData,
            currentLevel: levelJustCompleted
              ? nextUnlockedLevel
              : Math.max(modeData.currentLevel, level),
            unlockedLevel: nextUnlockedLevel,
            levelProgress: nextLevelProgress,
          },
        },
        hintsRemaining: prev.hintsRemaining + bonusHints,
        coins: prev.coins + earnedCoins,
      };
      stateRef.current = next;
      setState(next);
      persist(next);

      return { earnedCoins, bonusHints, levelJustCompleted };
    },
    [persist]
  );

  const consumeHint = useCallback((): boolean => {
    const prev = stateRef.current;
    if (prev.hintsRemaining <= 0) return false;
    const next: PersistedState = {
      ...prev,
      hintsRemaining: prev.hintsRemaining - 1,
    };
    stateRef.current = next;
    setState(next);
    persist(next);
    return true;
  }, [persist]);

  const buyHintsWithCoins = useCallback(
    (hintAmount: number, coinCost: number): boolean => {
      const prev = stateRef.current;
      if (prev.coins < coinCost) return false;
      const next: PersistedState = {
        ...prev,
        coins: prev.coins - coinCost,
        hintsRemaining: prev.hintsRemaining + hintAmount,
      };
      stateRef.current = next;
      setState(next);
      persist(next);
      return true;
    },
    [persist]
  );

  const addCoins = useCallback(
    (amount: number) => {
      const prev = stateRef.current;
      const next: PersistedState = {
        ...prev,
        coins: Math.max(0, prev.coins + amount),
      };
      stateRef.current = next;
      setState(next);
      persist(next);
    },
    [persist]
  );

  const spendCoins = useCallback(
    (cost: number): boolean => {
      const prev = stateRef.current;
      if (cost <= 0 || prev.coins < cost) return false;
      const next: PersistedState = {
        ...prev,
        coins: prev.coins - cost,
      };
      stateRef.current = next;
      setState(next);
      persist(next);
      return true;
    },
    [persist]
  );

  const grantReward = useCallback(
    (coinsAmount: number, hintsAmount: number) => {
      const prev = stateRef.current;
      const next: PersistedState = {
        ...prev,
        coins: prev.coins + Math.max(0, coinsAmount),
        hintsRemaining: prev.hintsRemaining + Math.max(0, hintsAmount),
      };
      stateRef.current = next;
      setState(next);
      persist(next);
    },
    [persist]
  );

  const canClaimDaily =
    state.lastDailyClaim === null || nowMs - state.lastDailyClaim >= DAILY_COOLDOWN_MS;

  const canFreeSpin =
    state.lastFreeSpinAt === null || nowMs - state.lastFreeSpinAt >= FREE_SPIN_COOLDOWN_MS;

  const recordFreeSpin = useCallback(() => {
    const timestamp = Date.now();
    setState((prev) => {
      const next: PersistedState = { ...prev, lastFreeSpinAt: timestamp };
      persist(next);
      return next;
    });
    setNowMs(timestamp);
  }, [persist]);

  const claimDailyReward = useCallback(() => {
    const hintsAdded = 1;
    const coinsAdded = 30;
    const timestamp = Date.now();
    let claimed = false;
    setState((prev) => {
      const eligible =
        prev.lastDailyClaim === null || timestamp - prev.lastDailyClaim >= DAILY_COOLDOWN_MS;
      if (!eligible) return prev;
      claimed = true;
      const next: PersistedState = {
        ...prev,
        hintsRemaining: prev.hintsRemaining + hintsAdded,
        coins: prev.coins + coinsAdded,
        lastDailyClaim: timestamp,
      };
      persist(next);
      return next;
    });
    if (claimed) setNowMs(timestamp);
    return { claimed, hintsAdded, coinsAdded };
  }, [persist]);

  const toggleHaptics = useCallback(() => {
    setState((prev) => {
      const next = { ...prev, hapticsEnabled: !prev.hapticsEnabled };
      persist(next);
      return next;
    });
  }, [persist]);

  const toggleSound = useCallback(() => {
    setState((prev) => {
      const next = { ...prev, soundEnabled: !prev.soundEnabled };
      persist(next);
      return next;
    });
  }, [persist]);

  const toggleMusic = useCallback(() => {
    setState((prev) => {
      const next = { ...prev, musicEnabled: !prev.musicEnabled };
      persist(next);
      return next;
    });
  }, [persist]);

  const toggleDarkMode = useCallback(() => {
    setState((prev) => {
      const next = { ...prev, darkModeEnabled: !prev.darkModeEnabled };
      persist(next);
      return next;
    });
  }, [persist]);

  const setLanguage = useCallback(
    (language: AppLanguage) => {
      setState((prev) => {
        const next = { ...prev, language };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const setPersonalizedAds = useCallback(
    (personalizedAds: boolean) => {
      setState((prev) => {
        const next = {
          ...prev,
          personalizedAds,
          privacyConsentUpdatedAt: Date.now(),
        };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const setDiagnosticsEnabled = useCallback(
    (diagnosticsEnabled: boolean) => {
      setState((prev) => {
        const next = {
          ...prev,
          diagnosticsEnabled,
          privacyConsentUpdatedAt: Date.now(),
        };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const resetPrivacyChoices = useCallback(() => {
    setState((prev) => {
      const next = {
        ...prev,
        personalizedAds: false,
        diagnosticsEnabled: false,
        privacyConsentUpdatedAt: Date.now(),
      };
      persist(next);
      return next;
    });
  }, [persist]);

  const unlockAdFree = useCallback(() => {
    setState((prev) => {
      const next = { ...prev, isAdFree: true };
      persist(next);
      return next;
    });
  }, [persist]);

  const unlockThemeWithStars = useCallback(
    (themeId: MatchstickThemeId, starCost: number): boolean => {
      const curr = stateRef.current;
      if (curr.unlockedThemes.includes(themeId)) {
        setState((prev) => {
          const next = { ...prev, activeThemeId: themeId };
          persist(next);
          return next;
        });
        return true;
      }
      if (curr.coins < starCost) return false;
      setState((prev) => {
        const next: PersistedState = {
          ...prev,
          coins: prev.coins - starCost,
          unlockedThemes: [...prev.unlockedThemes, themeId],
          activeThemeId: themeId,
        };
        persist(next);
        return next;
      });
      return true;
    },
    [persist]
  );

  const unlockThemesFromBilling = useCallback(
    (themeIds: MatchstickThemeId[]) => {
      setState((prev) => {
        const merged = Array.from(new Set<MatchstickThemeId>([...prev.unlockedThemes, ...themeIds]));
        const next: PersistedState = {
          ...prev,
          unlockedThemes: merged,
          activeThemeId: themeIds[0] ?? prev.activeThemeId,
        };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const selectMatchstickTheme = useCallback(
    (themeId: MatchstickThemeId) => {
      setState((prev) => {
        if (!prev.unlockedThemes.includes(themeId)) return prev;
        const next = { ...prev, activeThemeId: themeId };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const unlockGameUpgrades = useCallback(
    (modesToUnlock: GameMode[]) => {
      setState((prev) => {
        const merged = Array.from(new Set<GameMode>([...prev.unlockedGameUpgrades, ...modesToUnlock]));
        const next: PersistedState = { ...prev, unlockedGameUpgrades: merged };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const unlockCosmetic = useCallback(
    (cosmeticId: string) => {
      setState((prev) => {
        if (prev.unlockedCosmetics.includes(cosmeticId)) return prev;
        const next: PersistedState = {
          ...prev,
          unlockedCosmetics: [...prev.unlockedCosmetics, cosmeticId],
        };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const equipCosmetic = useCallback(
    (slotKey: string, cosmeticId: string) => {
      setState((prev) => {
        const unlocked = prev.unlockedCosmetics.includes(cosmeticId)
          ? prev.unlockedCosmetics
          : [...prev.unlockedCosmetics, cosmeticId];
        const next: PersistedState = {
          ...prev,
          unlockedCosmetics: unlocked,
          equippedCosmetics: { ...prev.equippedCosmetics, [slotKey]: cosmeticId },
        };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const unequipCosmetic = useCallback(
    (slotKey: string) => {
      setState((prev) => {
        if (!(slotKey in prev.equippedCosmetics)) return prev;
        const nextEquipped = { ...prev.equippedCosmetics };
        delete nextEquipped[slotKey];
        const next: PersistedState = {
          ...prev,
          equippedCosmetics: nextEquipped,
        };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const resetProgress = useCallback(async () => {
    setState(DEFAULT_STATE);
    await AsyncStorage.removeItem(STORAGE_KEY);
  }, []);

  const completedCount = useMemo(
    () =>
      Object.values(state.modes).reduce(
        (modeSum, modeData) =>
          modeSum +
          Object.values(modeData.levelProgress).reduce(
            (sum, lvl) => sum + Object.keys(lvl.completedStages).length,
            0
          ),
        0
      ),
    [state.modes]
  );

  const score = completedCount * 100 + state.coins;

  return (
    <GameContext.Provider
      value={{
        ...state,
        isLoaded,
        colors: state.darkModeEnabled ? DARK_COLORS : LIGHT_COLORS,
        remoteConfig,
        unlockedLevel: state.modes.matchstick.unlockedLevel,
        currentLevel: state.modes.matchstick.currentLevel,
        completedCount,
        score,
        canClaimDaily,
        canFreeSpin,
        recordFreeSpin,
        getLevelStats,
        getModeUnlockedLevel,
        setCurrentLevel,
        completeStage,
        consumeHint,
        buyHintsWithCoins,
        addCoins,
        spendCoins,
        grantReward,
        claimDailyReward,
        toggleHaptics,
        toggleSound,
        toggleMusic,
        toggleDarkMode,
        setLanguage,
        setPersonalizedAds,
        setDiagnosticsEnabled,
        resetPrivacyChoices,
        unlockAdFree,
        unlockThemeWithStars,
        unlockThemesFromBilling,
        selectMatchstickTheme,
        unlockGameUpgrades,
        unlockCosmetic,
        equipCosmetic,
        unequipCosmetic,
        resetProgress,
      }}
    >
      {children}
    </GameContext.Provider>
  );
};

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return ctx;
}
