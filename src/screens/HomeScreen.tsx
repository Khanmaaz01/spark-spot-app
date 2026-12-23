import React, { useEffect, useState, useMemo } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CompositeScreenProps } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Line, Path, Rect } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { AdBannerBar } from '../components/AdManager';
import { SpinWheelModal } from '../components/SpinWheelModal';
import { useGame } from '../context/GameContext';
import {
  STAGES_PER_LEVEL,
  TOTAL_LEVELS,
  ThemeColors,
} from '../theme';
import { GameMode, MainTabParamList, RootStackParamList } from '../types/puzzle';
import { playSoundEffect } from '../utils/soundEffects';
import { useResponsive } from '../utils/responsive';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Home'>,
  NativeStackScreenProps<RootStackParamList>
>;

interface ModeCardDef {
  mode: GameMode;
  title: string;
  tagline: string;
  tag: string;
  icon: keyof typeof Ionicons.glyphMap;
  accent: string;
  iconBg: string;
}

const MODE_CARDS: ModeCardDef[] = [
  { mode: 'matchstick', title: 'Spark Match', tagline: 'Rotate & ignite!', tag: 'CLASSIC', icon: 'flame', accent: '#E53935', iconBg: '#FFEBEE' },
  { mode: 'spark', title: 'Spark Focus', tagline: 'Track the Spark!', tag: 'IQ', icon: 'scan', accent: '#7C3AED', iconBg: '#F3E8FF' },
  { mode: 'fireleap', title: 'Spark Finder', tagline: 'Find the box!', tag: 'IQ', icon: 'eye', accent: '#D97706', iconBg: '#FEF3C7' },
  { mode: 'sparkjump', title: 'Spark Spotter', tagline: 'Spot odd Spark!', tag: 'BRAIN', icon: 'sparkles', accent: '#10B981', iconBg: '#D1FAE5' },
  { mode: 'sparkpattern', title: 'Spark Pattern', tagline: 'Remember order!', tag: 'MEMORY', icon: 'apps', accent: '#EC4899', iconBg: '#FCE7F3' },
  { mode: 'sparkreflex', title: 'Spark Reflex', tagline: 'Catch Sparks!', tag: 'SPEED', icon: 'flash', accent: '#0EA5E9', iconBg: '#E0F2FE' },
];

const MODE_NAMES: Record<GameMode, string> = {
  matchstick: 'SPARK MATCH',
  spark: 'SPARK FOCUS',
  fireleap: 'SPARK FINDER',
  sparkjump: 'SPARK SPOTTER',
  sparkpattern: 'SPARK PATTERN',
  sparkreflex: 'SPARK REFLEX',
};

const HeroModeArtwork: React.FC<{ mode: GameMode }> = ({ mode }) => {
  if (mode === 'fireleap') {
    return (
      <Svg width={74} height={64} viewBox="0 0 74 64">
        {/* 3D Matchstick Box */}
        <Rect x={10} y={14} width={36} height={42} rx={6} fill="#9A6B2F" stroke="#5C3A14" strokeWidth={1.6} />
        <Rect x={10} y={42} width={36} height={14} rx={4} fill="#B91C1C" stroke="#450A0A" strokeWidth={1.2} />
        <Circle cx={19} cy={49} r={1.4} fill="#FCA5A5" />
        <Circle cx={28} cy={49} r={1.4} fill="#FCA5A5" />
        <Circle cx={37} cy={49} r={1.4} fill="#FCA5A5" />
        <Rect x={12} y={8} width={32} height={36} rx={5} fill="#F5D08A" stroke="#8A5A1E" strokeWidth={1.5} />
        <Rect x={17} y={13} width={22} height={26} rx={4} fill="#FFFBEB" stroke="#D97706" strokeWidth={1.2} />
        <Path d="M28 17 C31 21, 34 23, 32 28 C31 31, 29.5 32, 28 32 C26.5 32, 25 31, 24 28 C22 23, 25 21, 28 17 Z" fill="#F97316" />
        {/* Spark Person peeking beside the Matchbox */}
        <Path d="M56 12 C60 17, 65 20, 63 26 C62 30, 59 32, 56 32 C53 32, 50 30, 49 26 C47 20, 52 17, 56 12 Z" fill="#FF4D00" />
        <Path d="M56 17 C58 20, 60 23, 59 27 C58 29, 57 30, 56 30 C55 30, 54 29, 53 27 C52 23, 54 20, 56 17 Z" fill="#FFE600" />
        <Ellipse cx={56} cy={32} rx={9} ry={8} fill="#E63928" stroke="#9E1B10" strokeWidth={1.5} />
        <Circle cx={52.5} cy={31.5} r={2} fill="#FFFFFF" />
        <Circle cx={59.5} cy={31.5} r={2} fill="#FFFFFF" />
        <Circle cx={52.8} cy={31.6} r={1} fill="#1E1B18" />
        <Circle cx={59.8} cy={31.6} r={1} fill="#1E1B18" />
        <Rect x={48} y={39} width={16} height={15} rx={7} fill="#E5B363" stroke="#9A6622" strokeWidth={1.4} />
        <Rect x={48} y={47} width={16} height={3.5} rx={1.5} fill="#D93829" />
        <Circle cx={56} cy={48.8} r={2} fill="#FFD600" />
      </Svg>
    );
  }
  if (mode === 'spark') {
    return (
      <Svg width={74} height={64} viewBox="0 0 74 64">
        {/* Left Golden-Orange Spark Person */}
        <Path d="M18 16 C21 20, 24 22, 23 27 C22 30, 20 31, 18 31 C16 31, 14 30, 13 27 C12 22, 15 20, 18 16 Z" fill="#F97316" />
        <Ellipse cx={18} cy={32} rx={7.5} ry={6.5} fill="#F59E0B" stroke="#B45309" strokeWidth={1.3} />
        <Circle cx={15.5} cy={31.5} r={1.6} fill="#FFFFFF" />
        <Circle cx={20.5} cy={31.5} r={1.6} fill="#FFFFFF" />
        <Rect x={11.5} y={38} width={13} height={12} rx={5.5} fill="#FDE68A" stroke="#D97706" strokeWidth={1.3} />

        {/* Right Golden-Orange Spark Person */}
        <Path d="M56 16 C59 20, 62 22, 61 27 C60 30, 58 31, 56 31 C54 31, 52 30, 51 27 C50 22, 53 20, 56 16 Z" fill="#F97316" />
        <Ellipse cx={56} cy={32} rx={7.5} ry={6.5} fill="#F59E0B" stroke="#B45309" strokeWidth={1.3} />
        <Circle cx={53.5} cy={31.5} r={1.6} fill="#FFFFFF" />
        <Circle cx={58.5} cy={31.5} r={1.6} fill="#FFFFFF" />
        <Rect x={49.5} y={38} width={13} height={12} rx={5.5} fill="#FDE68A" stroke="#D97706" strokeWidth={1.3} />

        {/* Center Red Target Spark Person */}
        <Path d="M37 8 C41 13, 45 16, 44 22 C43 26, 40 28, 37 28 C34 28, 31 26, 30 22 C29 16, 33 13, 37 8 Z" fill="#DC2626" />
        <Path d="M37 13 C39 16, 41 19, 40 23 C39.5 25, 38.2 26, 37 26 C35.8 26, 34.5 25, 34 23 C33 19, 35 16, 37 13 Z" fill="#FDE047" />
        <Ellipse cx={37} cy={29} rx={9} ry={8} fill="#EF4444" stroke="#991B1B" strokeWidth={1.5} />
        <Circle cx={33.8} cy={28.5} r={2} fill="#FFFFFF" />
        <Circle cx={40.2} cy={28.5} r={2} fill="#FFFFFF" />
        <Circle cx={34} cy={28.6} r={1} fill="#1E1B18" />
        <Circle cx={40.4} cy={28.6} r={1} fill="#1E1B18" />
        <Rect x={29} y={36.5} width={16} height={15} rx={7} fill="#FCA5A5" stroke="#B91C1C" strokeWidth={1.4} />
        <Rect x={29} y={44.5} width={16} height={3.5} rx={1.5} fill="#991B1B" />
        <Circle cx={37} cy={46.3} r={2} fill="#FACC15" />
      </Svg>
    );
  }
  if (mode === 'sparkjump') {
    return (
      <Svg width={74} height={64} viewBox="0 0 74 64">
        <Rect x={10} y={8} width={24} height={22} rx={6} fill="#FFF8EE" stroke="#E6D6C1" strokeWidth={1.5} />
        <Rect x={40} y={8} width={24} height={22} rx={6} fill="#FEF3C7" stroke="#F59E0B" strokeWidth={1.8} />
        <Rect x={10} y={34} width={24} height={22} rx={6} fill="#FFF8EE" stroke="#E6D6C1" strokeWidth={1.5} />
        <Rect x={40} y={34} width={24} height={22} rx={6} fill="#FFF8EE" stroke="#E6D6C1" strokeWidth={1.5} />
        <Circle cx={22} cy={19} r={5.5} fill="#E63928" />
        <Circle cx={22} cy={13} r={3} fill="#FFCA28" />
        <Circle cx={22} cy={45} r={5.5} fill="#E63928" />
        <Circle cx={22} cy={39} r={3} fill="#FFCA28" />
        <Circle cx={52} cy={45} r={5.5} fill="#E63928" />
        <Circle cx={52} cy={39} r={3} fill="#FFCA28" />
        {/* Tilted Spark Person target */}
        <Circle cx={54} cy={19} r={5.5} fill="#E63928" />
        <Circle cx={58} cy={14} r={3.2} fill="#10B981" />
      </Svg>
    );
  }
  if (mode === 'sparkpattern') {
    return (
      <Svg width={74} height={64} viewBox="0 0 74 64">
        <Rect x={10} y={8} width={24} height={22} rx={6} fill="#FFF8EE" stroke="#E6D6C1" strokeWidth={1.5} />
        <Rect x={40} y={8} width={24} height={22} rx={6} fill="#F59E0B" stroke="#B45309" strokeWidth={1.5} />
        <Rect x={10} y={34} width={24} height={22} rx={6} fill="#FEF3C7" stroke="#F59E0B" strokeWidth={1.5} />
        <Rect x={40} y={34} width={24} height={22} rx={6} fill="#FFF8EE" stroke="#E6D6C1" strokeWidth={1.5} />
        <Path d="M52 10 C55 13, 57 15, 56 18 C55 20, 53.5 21, 52 21 C50.5 21, 49 20, 48 18 C47 15, 49 13, 52 10 Z" fill="#FFF" />
        <Circle cx={52} cy={24} r={4.5} fill="#DC2626" />
      </Svg>
    );
  }
  if (mode === 'sparkreflex') {
    return (
      <Svg width={74} height={64} viewBox="0 0 74 64">
        <Rect x={8} y={34} width={30} height={22} rx={8} fill="#FFF3D6" stroke="#F59E0B" strokeWidth={1.6} />
        <Rect x={42} y={34} width={24} height={22} rx={8} fill="#DBEAFE" stroke="#3B82F6" strokeWidth={1.6} />
        <Circle cx={54} cy={45} r={6} fill="#3B82F6" />
        <Path d="M23 10 C27 15, 31 18, 30 23 C29 27, 26 29, 23 29 C20 29, 17 27, 16 23 C15 18, 19 15, 23 10 Z" fill="#FF4D00" />
        <Ellipse cx={23} cy={30} rx={8.5} ry={7.5} fill="#E63928" stroke="#9E1B10" strokeWidth={1.4} />
        <Circle cx={20} cy={29.5} r={1.8} fill="#FFF" />
        <Circle cx={26} cy={29.5} r={1.8} fill="#FFF" />
        <Rect x={16} y={37} width={14} height={11} rx={5} fill="#E5B363" stroke="#9A6622" strokeWidth={1.3} />
      </Svg>
    );
  }
  return (
    <Svg width={74} height={64} viewBox="0 0 74 64">
      <Line x1={18} y1={46} x2={37} y2={46} stroke="#C98E4B" strokeWidth={6} strokeLinecap="round" />
      <Line x1={37} y1={46} x2={37} y2={18} stroke="#C98E4B" strokeWidth={6} strokeLinecap="round" />
      <Line x1={37} y1={18} x2={56} y2={18} stroke="#FFB74D" strokeWidth={6} strokeLinecap="round" />
      <Circle cx={18} cy={46} r={9} fill="#E65100" />
      <Path d="M18 39 C21 42, 22 45, 20 48 C19 50, 17 50, 16 48 C14 45, 15 42, 18 39 Z" fill="#FFCA28" />
      <Circle cx={56} cy={18} r={9} fill="#43A047" stroke="#A5D6A7" strokeWidth={2} />
      <Circle cx={56} cy={18} r={3.5} fill="#FFFFFF" />
    </Svg>
  );
};

export const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const { width, isCoverOrCompact, isTabletOrUnfolded, pagePadding } = useResponsive();
  const {
    modes,
    coins,
    hintsRemaining,
    completedCount,
    canFreeSpin,
    hapticsEnabled,
    soundEnabled,
    remoteConfig,
    getLevelStats,
  } = useGame();

  const [selectedMode, setSelectedMode] = useState<GameMode>('matchstick');
  const activeModeData = modes[selectedMode];
  const currentLevel = activeModeData.currentLevel;
  const currentStats = getLevelStats(currentLevel, selectedMode);

  const floatY = useSharedValue(0);
  const [spinVisible, setSpinVisible] = useState(false);

  useEffect(() => {
    floatY.value = withRepeat(
      withSequence(
        withTiming(-4, { duration: 1400 }),
        withTiming(0, { duration: 1400 })
      ),
      -1,
      true
    );
  }, [floatY]);

  const heroAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatY.value }],
  }));

  const handleContinue = () => {
    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    playSoundEffect('tap', soundEnabled);
    if (selectedMode === 'matchstick') {
      navigation.navigate('Gameplay', { level: currentLevel, stageId: currentStats.unlockedStage });
    } else if (selectedMode === 'spark') {
      navigation.navigate('SparkPuzzle', { level: currentLevel, stageId: currentStats.unlockedStage });
    } else if (selectedMode === 'fireleap') {
      navigation.navigate('FireLeapPuzzle', { level: currentLevel, stageId: currentStats.unlockedStage });
    } else if (selectedMode === 'sparkjump') {
      navigation.navigate('SparkJumpPuzzle', { level: currentLevel, stageId: currentStats.unlockedStage });
    } else if (selectedMode === 'sparkpattern') {
      navigation.navigate('SparkPatternPuzzle', { level: currentLevel, stageId: currentStats.unlockedStage });
    } else {
      navigation.navigate('SparkReflexPuzzle', { level: currentLevel, stageId: currentStats.unlockedStage });
    }
  };

  const handleOpenMode = (mode: GameMode) => {
    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    playSoundEffect('tap', soundEnabled);
    setSelectedMode(mode);
    navigation.navigate('StageSelect', {
      mode,
      level: Math.max(modes[mode].currentLevel, modes[mode].unlockedLevel),
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AnimatedBackground />

      {/* Top Bar with App Logo & 3D Wallet */}
      <View style={styles.topBar}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0, paddingRight: 8 }}>
          <Image
            source={require('../../assets/sparkSpot.png')}
            style={{ width: 38, height: 38, borderRadius: 11 }}
          />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.brandSub} numberOfLines={1}>
              SPARK SPOT STUDIO
            </Text>
            <Text style={styles.brandTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
              SPARK SPOT
            </Text>
          </View>
        </View>

        <View style={[styles.walletRow, { flexShrink: 0 }]}>
          <View style={[styles.walletPill, { borderBottomWidth: 3 }]}>
            <Ionicons name="star" size={14} color="#F59E0B" />
            <Text style={styles.walletText} numberOfLines={1}>{coins.toLocaleString()}</Text>
          </View>
          <View style={[styles.walletPill, { backgroundColor: _themeColors.hintYellow, borderColor: '#CA8A04', borderBottomWidth: 3 }]}>
            <Ionicons name="bulb" size={14} color="#2C241E" />
            <Text style={[styles.walletText, { color: '#2C241E' }]} numberOfLines={1}>{hintsRemaining}</Text>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.listContent,
          {
            paddingHorizontal: pagePadding,
            paddingBottom: 92,
            ...(isTabletOrUnfolded
              ? { maxWidth: 820, width: '100%', alignSelf: 'center' as const }
              : {}),
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Remote Admin Announcement Banner (if set in Admin Panel) */}
        {remoteConfig.announcementText ? (
          <View style={styles.announcementBanner}>
            <Ionicons name="megaphone" size={16} color={_themeColors.white} />
            <Text style={styles.announcementText}>{remoteConfig.announcementText}</Text>
          </View>
        ) : null}

        {/* Hero 3D Arcade Quick-Play Card */}
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: '#1A2030',
              borderRadius: 26,
              borderWidth: 2,
              borderBottomWidth: 8,
              borderColor: '#F59E0B',
              overflow: 'hidden',
            },
          ]}
        >
          {/* Glossy top sheen */}
          <View
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 4,
              backgroundColor: 'rgba(255,255,255,0.22)',
            }}
          />
          <View style={styles.heroTop}>
            <View style={styles.heroInfo}>
              <View style={{ alignSelf: 'flex-start', backgroundColor: '#EF4444', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, marginBottom: 6 }}>
                <Text style={{ fontSize: 10, fontWeight: '900', color: '#FFFFFF', letterSpacing: 0.9 }}>
                  QUICK PLAY
                </Text>
              </View>
              <Text style={[styles.heroLevelText, { color: '#FFFFFF' }]}>
                {MODE_NAMES[selectedMode]}
              </Text>
              <Text style={[styles.heroProgressText, { color: '#FDE047' }]}>
                Level {currentLevel} of {TOTAL_LEVELS} • Stage {currentStats.unlockedStage}
              </Text>
            </View>

            <Animated.View
              style={[
                styles.heroArt,
                heroAnimStyle,
                {
                  backgroundColor: 'rgba(255,255,255,0.08)',
                  borderRadius: 20,
                  padding: 8,
                  borderWidth: 1.5,
                  borderColor: 'rgba(255,255,255,0.14)',
                },
              ]}
            >
              <HeroModeArtwork mode={selectedMode} />
            </Animated.View>
          </View>

          <View style={[styles.progressTrack, { backgroundColor: 'rgba(255,255,255,0.14)' }]}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.max(6, Math.round(
                    (currentStats.completedCount / STAGES_PER_LEVEL) * 100
                  ))}%`,
                },
              ]}
            />
          </View>

          <View style={styles.heroActions}>
            <Pressable
              onPress={handleContinue}
              style={({ pressed }) => [
                styles.playBtn,
                {
                  backgroundColor: '#FACC15',
                  borderRadius: 16,
                  borderWidth: 1.5,
                  borderBottomWidth: 5,
                  borderColor: '#CA8A04',
                  borderBottomColor: '#A16207',
                },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="play-circle" size={22} color="#1E1B18" />
              <Text style={[styles.playBtnText, { color: '#1E1B18', fontSize: 15 }]}>
                PLAY STAGE {currentStats.unlockedStage}!
              </Text>
            </Pressable>

            <Pressable
              onPress={() => handleOpenMode(selectedMode)}
              style={({ pressed }) => [
                styles.stagesBtn,
                {
                  borderRadius: 16,
                  width: 52,
                  backgroundColor: 'rgba(255,255,255,0.12)',
                  borderColor: 'rgba(255,255,255,0.22)',
                  borderBottomColor: 'rgba(0,0,0,0.45)',
                },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="grid" size={20} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>

        {/* Brain Modes Arcade with Playful Kid-Friendly Cards */}
        <View style={styles.modesHeaderRow}>
          <Text style={styles.modesHeader}>PICK A GAME ({MODE_CARDS.length} FUN GAMES)</Text>
          <Text style={styles.totalClearedText}>★ {completedCount} Cleared</Text>
        </View>

        <View style={styles.modesGrid}>
          {MODE_CARDS.map((card) => {
            const mData = modes[card.mode];
            const lvlStats = getLevelStats(mData.currentLevel, card.mode);
            const pct = Math.round((lvlStats.completedCount / STAGES_PER_LEVEL) * 100);
            const isSelected = selectedMode === card.mode;

            return (
              <Pressable
                key={card.mode}
                onPress={() => handleOpenMode(card.mode)}
                style={({ pressed }) => [
                  styles.modeCard,
                  {
                    backgroundColor: _themeColors.cardBackground,
                    borderColor: card.accent,
                    borderWidth: 2,
                    borderBottomWidth: 8,
                    borderRadius: 24,
                    padding: 10,
                  },
                  isTabletOrUnfolded && { width: width >= 980 ? '18.8%' : '48.6%' },
                  isCoverOrCompact && { padding: 8 },
                  isSelected && { transform: [{ scale: 1.01 }] },
                  pressed && styles.pressed,
                ]}
              >
                {/* 3D Dark Arcade Stage Preview Window */}
                <View
                  style={{
                    width: '100%',
                    height: 82,
                    borderRadius: 17,
                    backgroundColor: '#161B26',
                    borderWidth: 1.5,
                    borderBottomWidth: 4,
                    borderColor: `${card.accent}88`,
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 8,
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  {/* Soft radial glow behind 3D artwork */}
                  <View
                    style={{
                      position: 'absolute',
                      width: 68,
                      height: 68,
                      borderRadius: 34,
                      backgroundColor: `${card.accent}2E`,
                    }}
                  />
                  <HeroModeArtwork mode={card.mode} />
                  <View
                    style={{
                      position: 'absolute',
                      top: 6,
                      left: 6,
                      backgroundColor: `${card.accent}33`,
                      borderWidth: 1,
                      borderColor: card.accent,
                      paddingHorizontal: 6,
                      paddingVertical: 1.5,
                      borderRadius: 7,
                    }}
                  >
                    <Text style={{ fontSize: 8.5, fontWeight: '900', color: '#FFFFFF', letterSpacing: 0.6 }}>
                      {card.tag}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.modeTagPill,
                      { backgroundColor: '#FACC15', position: 'absolute', top: 6, right: 6 },
                    ]}
                  >
                    <Text style={[styles.modeTagText, { color: '#1E1B18' }]}>
                      LV.{mData.currentLevel}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.modeTitle, { color: _themeColors.textPrimary, paddingHorizontal: 3 }]} numberOfLines={1} adjustsFontSizeToFit>
                  {card.title}
                </Text>
                <Text style={[styles.modeTagline, { color: _themeColors.textSecondary, paddingHorizontal: 3 }]} numberOfLines={1}>
                  {card.tagline}
                </Text>

                <View style={[styles.modeProgressTrack, { marginHorizontal: 3 }]}>
                  <View
                    style={[
                      styles.modeProgressFill,
                      { width: `${Math.max(4, pct)}%`, backgroundColor: card.accent },
                    ]}
                  />
                </View>

                <View style={[styles.modeBottomRow, { paddingHorizontal: 3 }]}>
                  <Text style={[styles.modeSub, { color: card.accent }]} numberOfLines={1}>
                    {lvlStats.completedCount}/{STAGES_PER_LEVEL}
                  </Text>
                  <View
                    style={[
                      styles.modePlayPill,
                      {
                        backgroundColor: card.accent,
                        borderBottomWidth: 3.5,
                        borderBottomColor: 'rgba(0,0,0,0.32)',
                      },
                    ]}
                  >
                    <Ionicons name="play" size={11} color="#FFFFFF" />
                    <Text style={styles.modePlayText}>PLAY!</Text>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* Spin & Win Banner */}
        <Pressable
          onPress={() => {
            if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            playSoundEffect('tap', soundEnabled);
            setSpinVisible(true);
          }}
          style={({ pressed }) => [styles.spinBanner, { borderRadius: 20, borderWidth: 2, borderBottomWidth: 5 }, pressed && styles.pressed]}
        >
          <View style={[styles.spinBannerLeft, { flex: 1 }]}>
            <View style={styles.spinIconCircle}>
              <Ionicons name="aperture" size={22} color={_themeColors.textPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.spinBannerTitle}>LUCKY SPIN WHEEL</Text>
              <Text style={styles.spinBannerSub} numberOfLines={2}>
                {canFreeSpin
                  ? 'Tap to spin & win free Stars and Hints!'
                  : 'Spin for bonus Stars & Hints!'}
              </Text>
            </View>
          </View>
          <View style={styles.spinCtaPill}>
            <Text style={styles.spinCtaText}>{canFreeSpin ? 'FREE!' : 'SPIN'}</Text>
          </View>
        </Pressable>
      </ScrollView>

      <AdBannerBar />

      <SpinWheelModal visible={spinVisible} onClose={() => setSpinVisible(false)} />
    </SafeAreaView>
  );
};

const makeStyles = (COLORS: ThemeColors) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.unlockedBorder,
  },
  brandSub: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textSecondary,
    letterSpacing: 1.8,
  },
  brandTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: COLORS.accentRed,
    letterSpacing: 1.2,
  },
  walletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  walletPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  walletText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  listContent: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 92,
  },
  announcementBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.accentRed,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 10,
  },
  announcementText: {
    flex: 1,
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
  sloganCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 9,
    paddingHorizontal: 14,
    marginBottom: 10,
    borderRadius: 10,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
  },
  sloganText: {
    fontSize: 13,
    fontWeight: '800',
    fontStyle: 'italic',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  syncedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: COLORS.tintGreen,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  syncedText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2E7D32',
  },
  savePromptBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.unlockedTile,
    borderWidth: 1.2,
    borderColor: COLORS.accentRed,
    borderRadius: 12,
    padding: 11,
    marginBottom: 12,
    gap: 10,
  },
  savePromptLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flex: 1,
  },
  savePromptTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  savePromptSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  savePromptBtn: {
    backgroundColor: COLORS.accentRed,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
  },
  savePromptBtnText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  heroCard: {
    backgroundColor: COLORS.unlockedTile,
    borderRadius: 22,
    padding: 18,
    borderWidth: 2,
    borderBottomWidth: 7,
    borderColor: COLORS.unlockedBorder,
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 6,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroInfo: {
    flex: 1,
  },
  greetingText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  heroLevelText: {
    fontSize: 25,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 1,
    marginTop: 2,
  },
  heroProgressText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.accentRed,
    marginTop: 2,
  },
  heroArt: {
    marginLeft: 10,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.ghostSlot,
    overflow: 'hidden',
    marginTop: 14,
    marginBottom: 16,
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.hintYellow,
    borderRadius: 4,
  },
  heroActions: {
    flexDirection: 'row',
    gap: 10,
  },
  playBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.hintYellow,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.hintYellowDark,
    borderBottomWidth: 5,
    borderBottomColor: COLORS.hintYellowDark,
    paddingVertical: 13,
    shadowColor: COLORS.hintYellowDark,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 4,
  },
  playBtnText: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 0.8,
  },
  stagesBtn: {
    width: 48,
    borderRadius: 14,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1.5,
    borderBottomWidth: 5,
    borderColor: COLORS.unlockedBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 2,
  },
  statBoxVal: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  statBoxLbl: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.textSecondary,
    letterSpacing: 0.5,
  },
  modesHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 10,
  },
  modesHeader: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textSecondary,
    letterSpacing: 0.9,
  },
  totalClearedText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  modesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  modeCard: {
    width: '48%',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 22,
    borderWidth: 2,
    borderBottomWidth: 7,
    borderColor: COLORS.unlockedBorder,
    padding: 13,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.14,
    shadowRadius: 7,
    elevation: 5,
  },
  modeTopStrip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
  },
  modeCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modeIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTagPill: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 7,
  },
  modeTagText: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  modeTitle: {
    fontSize: 14.5,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  modeTagline: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 2,
    marginBottom: 8,
  },
  modeBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    gap: 6,
  },
  modeSub: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.textSecondary,
  },
  modePlayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  modePlayText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: COLORS.white,
    letterSpacing: 0.5,
  },
  modeProgressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.ghostSlot,
    overflow: 'hidden',
  },
  modeProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  spinBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.unlockedTile,
    borderWidth: 1.5,
    borderColor: COLORS.hintYellow,
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
  },
  spinBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  spinIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.hintYellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinBannerTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.accentRed,
    letterSpacing: 0.8,
  },
  spinBannerSub: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  spinCtaPill: {
    backgroundColor: COLORS.accentRed,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  spinCtaText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  bonusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.tintRed,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 10,
  },
  bonusBannerText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textPrimary,
    lineHeight: 16,
  },
  achievementsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 8,
  },
  achCard: {
    flex: 1,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 4,
    opacity: 0.7,
  },
  achCardUnlocked: {
    backgroundColor: COLORS.unlockedTile,
    borderColor: COLORS.hintYellowDark,
    opacity: 1,
  },
  achLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  factCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.unlockedTile,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
  },
  factTitle: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.accentRed,
    letterSpacing: 0.8,
  },
  factBody: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: 2,
    lineHeight: 17,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
});
