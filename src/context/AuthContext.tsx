import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';

const PROFILE_STORAGE_KEY = '@matchstick_player_profile_v1';

export interface AvatarOption {
  id: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  bg: string;
  starCost?: number;
  desc?: string;
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: 'flame', label: 'Flame', icon: 'flame', bg: '#D93829' },
  { id: 'star', label: 'Star', icon: 'star', bg: '#E8A317' },
  { id: 'trophy', label: 'Champ', icon: 'trophy', bg: '#6A1B4D' },
  { id: 'rocket', label: 'Rocket', icon: 'rocket', bg: '#1E3A5F' },
  { id: 'flash', label: 'Spark', icon: 'flash', bg: '#B55400' },
  { id: 'bulb', label: 'Genius', icon: 'bulb', bg: '#2E7D32' },
  { id: 'diamond', label: 'Gem', icon: 'diamond', bg: '#0077B6' },
  { id: 'planet', label: 'Cosmos', icon: 'planet', bg: '#4A148C' },
];

export const SHOP_AVATARS: (AvatarOption & { starCost: number; desc: string })[] = [
  { id: 'shield', label: 'Guardian', icon: 'shield-checkmark', bg: '#1B5E20', starCost: 3000, desc: 'Emerald protector badge' },
  { id: 'bonfire', label: 'Dragon', icon: 'bonfire', bg: '#BF360C', starCost: 4500, desc: 'Blazing dragon flame crest' },
  { id: 'sparkles', label: 'Mystic', icon: 'sparkles', bg: '#7B1FA2', starCost: 5000, desc: 'Glowing arcane aura' },
  { id: 'skull', label: 'Phantom', icon: 'skull', bg: '#263238', starCost: 6000, desc: 'Dark obsidian skull crest' },
  { id: 'medal', label: 'Crown', icon: 'medal', bg: '#AD1457', starCost: 7000, desc: 'Champion gold medallion' },
  { id: 'prism', label: 'Prism', icon: 'prism', bg: '#00838F', starCost: 8000, desc: 'Crystal light refraction' },
  { id: 'eye', label: 'Cyber Eye', icon: 'eye', bg: '#283593', starCost: 9000, desc: 'All-seeing neon visor' },
  { id: 'controller', label: 'Pro Gamer', icon: 'game-controller', bg: '#C62828', starCost: 10000, desc: 'Arcade champion emblem' },
  { id: 'compass', label: 'Explorer', icon: 'compass', bg: '#00695C', starCost: 11000, desc: 'Master puzzle navigator' },
  { id: 'leaf', label: 'Emerald', icon: 'leaf', bg: '#2E7D32', starCost: 12500, desc: 'Mythic forest spirit' },
  { id: 'thunderstorm', label: 'Storm', icon: 'thunderstorm', bg: '#37474F', starCost: 14000, desc: 'Thunderbolt strike badge' },
  { id: 'ribbon', label: 'Royal', icon: 'ribbon', bg: '#B26A00', starCost: 15000, desc: 'Golden tournament crest' },
];

export function getAvatarOption(avatarId?: string): AvatarOption {
  return (
    AVATAR_OPTIONS.find((a) => a.id === avatarId) ??
    SHOP_AVATARS.find((a) => a.id === avatarId) ??
    AVATAR_OPTIONS[0]
  );
}

export interface PlayerProfile {
  name: string;
  avatarId?: string;
  savedStagesCount?: number;
  savedMaxLevel?: number;
}

interface AuthContextValue {
  user: PlayerProfile | null;
  isAuthLoading: boolean;
  saveProfile: (profile: PlayerProfile) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<PlayerProfile | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(PROFILE_STORAGE_KEY);
        if (raw && mounted) {
          const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
          if (parsed?.name) {
            setUser({
              name: String(parsed.name).trim(),
              avatarId: parsed.avatarId,
              savedStagesCount: parsed.savedStagesCount,
              savedMaxLevel: parsed.savedMaxLevel,
            });
          }
        }
      } catch (err) {
        console.warn('Failed to load player profile:', err);
      } finally {
        if (mounted) setIsAuthLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const saveProfile = useCallback(async (profile: PlayerProfile) => {
    const cleaned: PlayerProfile = {
      name: profile.name.trim(),
      avatarId: profile.avatarId || 'flame',
      savedStagesCount: profile.savedStagesCount,
      savedMaxLevel: profile.savedMaxLevel,
    };
    setUser(cleaned);
    try {
      await AsyncStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(cleaned));
    } catch (err) {
      console.warn('Failed to persist player profile:', err);
    }
  }, []);

  const signOut = useCallback(async () => {
    setUser(null);
    try {
      await AsyncStorage.removeItem(PROFILE_STORAGE_KEY);
    } catch (err) {
      console.warn('Failed to clear player profile:', err);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthLoading,
        saveProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
