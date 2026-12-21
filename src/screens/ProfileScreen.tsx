import React, { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { AVATAR_OPTIONS, getAvatarOption, useAuth } from '../context/AuthContext';
import { useGame } from '../context/GameContext';
import { ThemeColors } from '../theme';
import { MainTabParamList, RootStackParamList } from '../types/puzzle';
import { useResponsive } from '../utils/responsive';

type ProfileNavProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Profile'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export const ProfileScreen: React.FC<Partial<NativeStackScreenProps<RootStackParamList, 'Profile'>>> = () => {
  const navigation = useNavigation<ProfileNavProp>();
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const insets = useSafeAreaInsets();
  const { isCoverOrCompact, pagePadding } = useResponsive();
  const { user, saveProfile, signOut } = useAuth();
  const {
    hapticsEnabled,
    coins,
    hintsRemaining,
    completedCount,
    modes,
  } = useGame();

  const maxUnlockedLevel = Math.max(
    modes.matchstick.unlockedLevel,
    modes.math.unlockedLevel,
    modes.riddle.unlockedLevel,
    modes.block.unlockedLevel,
    modes.memory.unlockedLevel,
    modes.word.unlockedLevel,
    modes.crush.unlockedLevel,
    modes.jigsaw.unlockedLevel,
    modes.spark.unlockedLevel,
    modes.fireleap.unlockedLevel
  );

  const [name, setName] = useState(user?.name ?? '');
  const [avatarId, setAvatarId] = useState(user?.avatarId ?? AVATAR_OPTIONS[0].id);
  const [isEditingProfile, setIsEditingProfile] = useState(!user);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSavedToast, setProfileSavedToast] = useState(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (!isEditingProfile || !user) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setProfileError(null);
      setIsEditingProfile(false);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return true;
    });
    return () => sub.remove();
  }, [isEditingProfile, user]);

  const activeAvatar = getAvatarOption(isEditingProfile ? avatarId : user?.avatarId);

  const handleSaveProfile = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setProfileError('Please enter your player name.');
      return;
    }
    setProfileError(null);
    await saveProfile({
      name: trimmedName,
      avatarId,
      savedStagesCount: completedCount,
      savedMaxLevel: maxUnlockedLevel,
    });
    setIsEditingProfile(false);
    setProfileSavedToast(true);
    setTimeout(() => setProfileSavedToast(false), 3000);
    if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleResetProfile = async () => {
    await signOut();
    setName('');
    setAvatarId(AVATAR_OPTIONS[0].id);
    setIsEditingProfile(true);
    if (hapticsEnabled) Haptics.selectionAsync();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AnimatedBackground />

      <View style={styles.header}>
        {isEditingProfile && user ? (
          <Pressable
            onPress={() => {
              setProfileError(null);
              setIsEditingProfile(false);
              scrollRef.current?.scrollTo({ y: 0, animated: true });
            }}
            hitSlop={10}
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          >
            <Ionicons name="chevron-back" size={22} color={_themeColors.textPrimary} />
          </Pressable>
        ) : navigation.canGoBack() ? (
          <Pressable
            onPress={() => navigation.goBack()}
            hitSlop={10}
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          >
            <Ionicons name="chevron-back" size={22} color={_themeColors.textPrimary} />
          </Pressable>
        ) : (
          <View style={{ width: 38 }} />
        )}
        <View style={styles.titleBlock}>
          <Text style={styles.title}>PLAYER PROFILE</Text>
          <Text style={styles.subTitle}>
            {isEditingProfile ? 'EDIT NAME & AVATAR' : 'NAME & AVATAR'}
          </Text>
        </View>
        <Pressable
          onPress={() => navigation.navigate('Settings')}
          hitSlop={10}
          style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
        >
          <Ionicons name="settings-outline" size={20} color={_themeColors.textPrimary} />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={insets.top}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[styles.scrollContent, { paddingHorizontal: pagePadding }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {profileSavedToast && (
            <View style={styles.savedToast}>
              <Ionicons name="checkmark-circle" size={18} color="#2E7D32" />
              <Text style={styles.savedToastText}>Profile saved!</Text>
            </View>
          )}

          {user && !isEditingProfile ? (
            <View style={styles.heroProfileCard}>
              <View style={[styles.avatarLarge, { backgroundColor: activeAvatar.bg }]}>
                <Ionicons name={activeAvatar.icon} size={38} color={_themeColors.white} />
              </View>
              <Text style={styles.heroName}>{user.name}</Text>
              <View style={styles.heroPillsRow}>
                <View style={[styles.heroPill, { backgroundColor: '#3B82F620' }]}>
                  <Ionicons name="trophy" size={12} color="#2563EB" />
                  <Text style={[styles.heroPillText, { color: '#2563EB' }]}>
                    LEVEL {maxUnlockedLevel}
                  </Text>
                </View>
                <View style={[styles.heroPill, { backgroundColor: '#10B98120' }]}>
                  <Ionicons name="checkmark-circle" size={12} color="#059669" />
                  <Text style={[styles.heroPillText, { color: '#059669' }]}>
                    {completedCount} CLEARED
                  </Text>
                </View>
              </View>

              <View style={[styles.profileBtnRow, isCoverOrCompact && { flexDirection: 'column' }]}>
                <Pressable
                  onPress={() => {
                    setName(user.name);
                    setAvatarId(user.avatarId ?? AVATAR_OPTIONS[0].id);
                    setIsEditingProfile(true);
                    scrollRef.current?.scrollTo({ y: 0, animated: true });
                  }}
                  style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}
                >
                  <Ionicons name="create-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.editBtnText} numberOfLines={1} adjustsFontSizeToFit>
                    EDIT PROFILE
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleResetProfile}
                  style={({ pressed }) => [styles.clearBtn, pressed && styles.pressed]}
                >
                  <Ionicons name="refresh-outline" size={16} color={_themeColors.accentRed} />
                  <Text style={styles.clearBtnText} numberOfLines={1} adjustsFontSizeToFit>
                    CLEAR
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.card}>
              <View style={styles.editPreviewWrap}>
                <View style={[styles.avatarLarge, { backgroundColor: activeAvatar.bg }]}>
                  <Ionicons name={activeAvatar.icon} size={36} color={_themeColors.white} />
                </View>
                <Text style={styles.editTitle}>
                  {user ? 'Edit Your Profile' : 'Set Your Player Profile'}
                </Text>
                <Text style={styles.editSub}>
                  Choose an avatar and enter your display name for the League.
                </Text>
              </View>

              <Text style={styles.inputLabel}>Choose Avatar</Text>
              <View style={styles.avatarGrid}>
                {AVATAR_OPTIONS.map((opt) => {
                  const selected = avatarId === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => {
                        setAvatarId(opt.id);
                        if (hapticsEnabled) Haptics.selectionAsync();
                      }}
                      style={({ pressed }) => [
                        styles.avatarOption,
                        isCoverOrCompact && { width: '31%' },
                        selected && styles.avatarOptionSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View style={[styles.avatarOptionCircle, { backgroundColor: opt.bg }]}>
                        <Ionicons name={opt.icon} size={20} color={_themeColors.white} />
                      </View>
                      <Text
                        style={[
                          styles.avatarOptionLabel,
                          selected && { color: _themeColors.accentRed },
                        ]}
                        numberOfLines={1}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.formGap}>
                <View>
                  <Text style={styles.inputLabel}>Player Name *</Text>
                  <View style={styles.inputWrap}>
                    <Ionicons name="person-outline" size={18} color={_themeColors.textSecondary} />
                    <TextInput
                      value={name}
                      onChangeText={setName}
                      placeholder="Enter your name"
                      placeholderTextColor={_themeColors.textSecondary}
                      maxLength={24}
                      style={styles.inputInner}
                    />
                  </View>
                </View>

                {profileError && (
                  <View style={styles.errorBanner}>
                    <Ionicons name="alert-circle" size={16} color={_themeColors.accentRed} />
                    <Text style={styles.errorText}>{profileError}</Text>
                  </View>
                )}

                <Pressable
                  onPress={handleSaveProfile}
                  style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.saveBtnText}>SAVE PROFILE</Text>
                </Pressable>

                {user && (
                  <Pressable
                    onPress={() => {
                      setProfileError(null);
                      setIsEditingProfile(false);
                    }}
                    style={styles.cancelLink}
                  >
                    <Text style={styles.cancelLinkText}>Cancel</Text>
                  </Pressable>
                )}
              </View>
            </View>
          )}

          {/* Settings Button */}
          <Pressable
            onPress={() => navigation.navigate('Settings')}
            style={({ pressed }) => [
              styles.card,
              {
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 13,
                borderColor: '#EC4899',
              },
              pressed && styles.pressed,
            ]}
          >
            <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 13,
                  backgroundColor: '#EC4899',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Ionicons name="settings-outline" size={21} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontSize: 15, fontWeight: '900', color: _themeColors.textPrimary }}>
                  SETTINGS
                </Text>
                <Text
                  style={{ fontSize: 11.5, fontWeight: '600', color: _themeColors.textSecondary }}
                  numberOfLines={2}
                >
                  Sound, music, dark mode, language &amp; privacy
                </Text>
              </View>
            </View>
            <View
              style={{
                width: 30,
                height: 30,
                borderRadius: 15,
                backgroundColor: '#EC48991A',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Ionicons name="chevron-forward" size={18} color="#EC4899" />
            </View>
          </Pressable>

          {/* Player Stats Overview */}
          <View style={[styles.card, { borderColor: '#8B5CF6' }]}>
            <Text style={styles.sectionHeading}>PLAYER STATS</Text>
            <View style={[styles.statsGrid, isCoverOrCompact && { flexWrap: 'wrap' }]}>
              <View
                style={[
                  styles.statBox,
                  { backgroundColor: '#F59E0B16', borderColor: '#F59E0B' },
                  isCoverOrCompact && { minWidth: '46%' },
                ]}
              >
                <Ionicons name="star" size={22} color="#F59E0B" />
                <Text style={[styles.statVal, { color: '#B45309' }]}>{coins}</Text>
                <Text style={styles.statLbl}>STARS</Text>
              </View>
              <View
                style={[
                  styles.statBox,
                  { backgroundColor: '#EF444416', borderColor: '#EF4444' },
                  isCoverOrCompact && { minWidth: '46%' },
                ]}
              >
                <Ionicons name="bulb" size={22} color="#EF4444" />
                <Text style={[styles.statVal, { color: '#DC2626' }]}>{hintsRemaining}</Text>
                <Text style={styles.statLbl}>HINTS</Text>
              </View>
              <View
                style={[
                  styles.statBox,
                  { backgroundColor: '#10B98116', borderColor: '#10B981' },
                  isCoverOrCompact && { minWidth: '46%' },
                ]}
              >
                <Ionicons name="checkmark-done" size={22} color="#10B981" />
                <Text style={[styles.statVal, { color: '#059669' }]}>{completedCount}</Text>
                <Text style={styles.statLbl}>CLEARED</Text>
              </View>
            </View>
          </View>

          {/* Mode Levels Breakdown */}
          <View style={[styles.card, { borderColor: '#3B82F6' }]}>
            <Text style={styles.sectionHeading}>UNLOCKED LEVELS BY MODE</Text>
            {[
              { label: 'Matchstick', lvl: modes.matchstick.unlockedLevel, icon: 'flame' as const, color: '#EA580C' },
              { label: 'Block 8×8', lvl: modes.block.unlockedLevel, icon: 'apps' as const, color: '#2563EB' },
              { label: 'Spark Focus', lvl: modes.spark.unlockedLevel, icon: 'scan' as const, color: '#EF4444' },
              { label: 'Spark Finder', lvl: modes.fireleap.unlockedLevel, icon: 'eye' as const, color: '#EC4899' },
              { label: 'Color Flow', lvl: modes.crush.unlockedLevel, icon: 'git-merge' as const, color: '#E11D48' },
              { label: 'Color Sort', lvl: modes.math.unlockedLevel, icon: 'color-filter' as const, color: '#0891B2' },
              { label: 'Word Scramble', lvl: modes.word.unlockedLevel, icon: 'text' as const, color: '#D97706' },
              { label: 'Jigsaw', lvl: modes.jigsaw.unlockedLevel, icon: 'extension-puzzle' as const, color: '#059669' },
              { label: 'Memory Match', lvl: modes.memory.unlockedLevel, icon: 'albums' as const, color: '#4F46E5' },
              { label: 'Riddle Quest', lvl: modes.riddle.unlockedLevel, icon: 'help-buoy' as const, color: '#7C3AED' },
            ].map((row, idx) => (
              <React.Fragment key={row.label}>
                {idx > 0 && <View style={styles.divider} />}
                <View style={styles.modeLevelRow}>
                  <View style={styles.modeLeft}>
                    <View
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 10,
                        backgroundColor: row.color,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons name={row.icon} size={16} color="#FFFFFF" />
                    </View>
                    <Text style={styles.modeName}>{row.label}</Text>
                  </View>
                  <View style={[styles.lvlPill, { backgroundColor: `${row.color}1A`, borderColor: row.color, borderWidth: 1 }]}>
                    <Text style={[styles.lvlPillText, { color: row.color }]}>LEVEL {row.lvl}</Text>
                  </View>
                </View>
              </React.Fragment>
            ))}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const makeStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: COLORS.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: COLORS.unlockedBorder,
    },
    backBtn: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: COLORS.cardBackground,
      borderWidth: 1,
      borderColor: COLORS.unlockedBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    titleBlock: { alignItems: 'center', flex: 1 },
    title: { fontSize: 17, fontWeight: '900', color: COLORS.accentRed, letterSpacing: 1 },
    subTitle: {
      fontSize: 10,
      fontWeight: '800',
      color: COLORS.textSecondary,
      marginTop: 2,
      letterSpacing: 0.8,
    },
    scrollContent: { padding: 16, paddingBottom: 48, gap: 14 },
    savedToast: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: COLORS.tintGreen,
      borderWidth: 1,
      borderColor: '#A5D6A7',
      borderRadius: 12,
      padding: 12,
    },
    savedToastText: { fontSize: 13, fontWeight: '800', color: '#2E7D32' },
    heroProfileCard: {
      backgroundColor: COLORS.unlockedTile,
      borderRadius: 24,
      borderWidth: 2,
      borderBottomWidth: 6,
      borderColor: '#F59E0B',
      padding: 20,
      alignItems: 'center',
    },
    avatarLarge: {
      width: 78,
      height: 78,
      borderRadius: 39,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 10,
      borderWidth: 3.5,
      borderColor: '#FBBF24',
    },
    heroName: { fontSize: 22, fontWeight: '900', color: COLORS.textPrimary },
    heroPillsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 8,
      marginTop: 8,
    },
    heroPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    heroPillText: { fontSize: 11.5, fontWeight: '900' },
    profileBtnRow: { flexDirection: 'row', gap: 10, marginTop: 16, width: '100%' },
    editBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: '#3B82F6',
      borderWidth: 1.5,
      borderBottomWidth: 4,
      borderColor: '#1D4ED8',
      borderRadius: 14,
      paddingVertical: 11,
    },
    editBtnText: { fontSize: 12.5, fontWeight: '900', color: '#FFFFFF' },
    clearBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: COLORS.tintRed,
      borderWidth: 1.5,
      borderBottomWidth: 4,
      borderColor: '#F87171',
      borderRadius: 14,
      paddingVertical: 11,
    },
    clearBtnText: { fontSize: 12.5, fontWeight: '900', color: COLORS.accentRed },
    card: {
      backgroundColor: COLORS.unlockedTile,
      borderRadius: 22,
      borderWidth: 2,
      borderBottomWidth: 5,
      borderColor: COLORS.unlockedBorder,
      padding: 16,
      gap: 12,
    },
    editPreviewWrap: { alignItems: 'center', marginBottom: 4 },
    editTitle: { fontSize: 19, fontWeight: '900', color: COLORS.textPrimary },
    editSub: {
      fontSize: 12.5,
      fontWeight: '600',
      color: COLORS.textSecondary,
      textAlign: 'center',
      marginTop: 4,
    },
    avatarGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      justifyContent: 'space-between',
    },
    avatarOption: {
      width: '23%',
      alignItems: 'center',
      paddingVertical: 8,
      paddingHorizontal: 4,
      borderRadius: 12,
      backgroundColor: COLORS.background,
      borderWidth: 1.5,
      borderColor: COLORS.unlockedBorder,
      gap: 4,
    },
    avatarOptionSelected: {
      borderColor: COLORS.accentRed,
      backgroundColor: COLORS.tintYellow,
    },
    avatarOptionCircle: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarOptionLabel: {
      fontSize: 10,
      fontWeight: '800',
      color: COLORS.textSecondary,
    },
    sectionHeading: {
      fontSize: 11.5,
      fontWeight: '900',
      color: COLORS.textSecondary,
      letterSpacing: 1,
    },
    statsGrid: { flexDirection: 'row', gap: 8 },
    statBox: {
      flex: 1,
      backgroundColor: COLORS.background,
      borderRadius: 16,
      borderWidth: 1.5,
      borderBottomWidth: 4,
      borderColor: COLORS.unlockedBorder,
      paddingVertical: 12,
      alignItems: 'center',
      gap: 4,
    },
    statVal: { fontSize: 17, fontWeight: '900', color: COLORS.textPrimary },
    statLbl: { fontSize: 9.5, fontWeight: '800', color: COLORS.textSecondary, letterSpacing: 0.7 },
    modeLevelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 4,
    },
    modeLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    modeName: { fontSize: 14, fontWeight: '800', color: COLORS.textPrimary },
    lvlPill: {
      backgroundColor: COLORS.tintYellow,
      borderWidth: 1,
      borderColor: COLORS.hintYellowDark,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    lvlPillText: { fontSize: 11, fontWeight: '900', color: '#8A5600' },
    divider: { height: 1, backgroundColor: COLORS.unlockedBorder },
    formGap: { gap: 12 },
    inputLabel: {
      fontSize: 12,
      fontWeight: '800',
      color: COLORS.textPrimary,
      marginBottom: 4,
    },
    inputWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: COLORS.background,
      borderWidth: 1.5,
      borderColor: COLORS.unlockedBorder,
      borderRadius: 12,
      paddingHorizontal: 12,
    },
    inputInner: {
      flex: 1,
      paddingVertical: 11,
      fontSize: 14,
      fontWeight: '600',
      color: COLORS.textPrimary,
    },
    errorBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: COLORS.tintRed,
      padding: 10,
      borderRadius: 10,
    },
    errorText: { fontSize: 12.5, fontWeight: '700', color: COLORS.accentRed, flex: 1 },
    saveBtn: {
      backgroundColor: COLORS.accentRed,
      borderRadius: 14,
      paddingVertical: 13,
      alignItems: 'center',
    },
    saveBtnText: { fontSize: 14, fontWeight: '900', color: COLORS.white, letterSpacing: 0.8 },
    cancelLink: { alignItems: 'center', paddingVertical: 4 },
    cancelLinkText: { fontSize: 13, fontWeight: '800', color: COLORS.textSecondary },
    pressed: { opacity: 0.82 },
  });
