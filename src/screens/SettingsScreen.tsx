import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { getAvatarOption, useAuth } from '../context/AuthContext';
import { useGame } from '../context/GameContext';
import { LANGUAGE_OPTIONS, TRANSLATIONS } from '../i18n/translations';
import { COLORS, ThemeColors } from '../theme';
import { RootStackParamList } from '../types/puzzle';
import { getRemindersEnabled, toggleReminderNotifications } from '../utils/notifications';
import { useResponsive } from '../utils/responsive';

export const SettingsScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { pagePadding } = useResponsive();
  const { user } = useAuth();
  const {
    hapticsEnabled,
    soundEnabled,
    musicEnabled,
    darkModeEnabled,
    language,
    colors: themeColors,
    completedCount,
    modes,
    personalizedAds,
    toggleHaptics,
    toggleSound,
    toggleMusic,
    toggleDarkMode,
    setLanguage,
    setPersonalizedAds,
  } = useGame();
  const styles = useMemo(() => makeStyles(themeColors), [themeColors]);
  const [remindersEnabled, setRemindersEnabled] = useState(true);

  useEffect(() => {
    void getRemindersEnabled().then(setRemindersEnabled);
  }, []);

  const handleToggleReminders = async (val: boolean) => {
    setRemindersEnabled(val);
    if (hapticsEnabled) Haptics.selectionAsync();
    await toggleReminderNotifications(val);
  };

  const ui = darkModeEnabled
    ? {
        bg: '#0E0821',
        surface: '#181036',
        surfaceAlt: '#23164D',
        border: '#4C2889',
        text: '#FFFFFF',
        subtext: '#C4B5FD',
        pillBg: '#2A1B54',
        noteBg: '#181036',
        accent: '#FACC15',
      }
    : {
        bg: themeColors.background,
        surface: themeColors.unlockedTile,
        surfaceAlt: themeColors.tintPurple,
        border: themeColors.unlockedBorder,
        text: themeColors.textPrimary,
        subtext: themeColors.textSecondary,
        pillBg: themeColors.tintPurple,
        noteBg: themeColors.unlockedTile,
        accent: themeColors.accentRed,
      };
  const maxUnlockedLevel = Math.max(
    modes.matchstick.unlockedLevel,
    modes.spark.unlockedLevel,
    modes.fireleap.unlockedLevel,
    modes.sparkjump.unlockedLevel,
    modes.sparkpattern.unlockedLevel,
    modes.sparkreflex.unlockedLevel
  );
  const t = TRANSLATIONS[language];

  const [langModalOpen, setLangModalOpen] = useState(false);

  const selectedLangOption =
    LANGUAGE_OPTIONS.find((opt) => opt.code === language) ?? LANGUAGE_OPTIONS[0];

  const activeAvatar = getAvatarOption(user?.avatarId);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: ui.bg }]} edges={['top']}>
      <AnimatedBackground />
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: ui.border }]}>
        {navigation.canGoBack() ? (
          <Pressable
            onPress={() => navigation.goBack()}
            hitSlop={10}
            style={({ pressed }) => [
              {
                width: 38,
                height: 38,
                borderRadius: 12,
                backgroundColor: ui.surface,
                borderWidth: 1.5,
                borderColor: ui.border,
                alignItems: 'center',
                justifyContent: 'center',
              },
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="chevron-back" size={20} color={ui.text} />
          </Pressable>
        ) : (
          <View style={{ width: 38 }} />
        )}
        <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <View style={{ width: 28, height: 28, borderRadius: 9, backgroundColor: '#EC4899', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="settings" size={15} color="#FFFFFF" />
          </View>
          <Text style={[styles.headerTitle, { color: ui.accent }]} numberOfLines={1} adjustsFontSizeToFit>
            {t.settings.toUpperCase()}
          </Text>
        </View>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingHorizontal: pagePadding }]}
        showsVerticalScrollIndicator={false}
      >
        {/* App Logo & Brand Card */}
        <View style={[styles.brandCard, { backgroundColor: ui.surface, borderColor: '#F59E0B', borderWidth: 2, borderBottomWidth: 5, borderRadius: 22 }]}>
          <Image source={require('../../assets/sparkSpot.png')} style={styles.brandLogo} />
          <View style={styles.brandTextCol}>
            <Text style={[styles.brandTitle, { color: ui.text }]}>Spark Spot</Text>
            <Text style={[styles.brandSub, { color: ui.subtext }]}>Version 1.0.0 • 3 Brain Modes</Text>
            <Text style={[styles.brandEmail, { color: ui.accent }]}>sparkspotstudios@gmail.com</Text>
          </View>
        </View>

        {/* Player Profile Summary Card */}
        <Text style={[styles.sectionTitle, { color: ui.subtext }]}>PLAYER PROFILE</Text>
        <View style={[styles.card, { backgroundColor: ui.surface, borderColor: '#3B82F6', borderWidth: 2, borderBottomWidth: 5, borderRadius: 22 }]}>
          <View style={styles.profileRow}>
            <View style={[styles.avatar, { backgroundColor: user ? activeAvatar.bg : ui.border }]}>
              <Ionicons
                name={user ? activeAvatar.icon : 'person'}
                size={24}
                color={user ? COLORS.white : ui.subtext}
              />
            </View>
            <View style={styles.profileInfo}>
              <Text style={[styles.profileName, { color: ui.text }]}>
                {user ? user.name : 'Guest Player'}
              </Text>
              <Text style={[styles.savedProgressMeta, { color: ui.accent }]}>
                Level {maxUnlockedLevel} • {completedCount} Stages Cleared
              </Text>
              {!user && (
                <Text style={[styles.profileMeta, { color: ui.subtext }]}>
                  Set your display name &amp; avatar for the League.
                </Text>
              )}
            </View>
          </View>

          <Pressable
            onPress={() => navigation.navigate('Profile')}
            style={({ pressed }) => [
              styles.saveBtn,
              {
                marginTop: 12,
                backgroundColor: '#3B82F6',
                borderRadius: 14,
                borderBottomWidth: 4,
                borderColor: '#1D4ED8',
              },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.saveBtnText, { color: '#FFFFFF' }]}>
              {user ? 'EDIT NAME & AVATAR' : 'SET NAME & AVATAR'}
            </Text>
          </Pressable>
        </View>

        {/* Preferences */}
        <Text style={[styles.sectionTitle, { color: ui.subtext }]}>PREFERENCES</Text>
        <View style={[styles.card, { backgroundColor: ui.surface, borderColor: '#8B5CF6', borderWidth: 2, borderBottomWidth: 5, borderRadius: 22 }]}>
          <View style={styles.prefRow}>
            <View style={styles.prefLeft}>
              <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: '#6366F1', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="moon" size={18} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.prefTitle, { color: ui.text }]}>Dark Mode</Text>
                <Text style={[styles.prefSub, { color: ui.subtext }]}>
                  {darkModeEnabled ? 'Dark theme active on Settings' : 'Classic light theme active'}
                </Text>
              </View>
            </View>
            <Switch
              value={darkModeEnabled}
              onValueChange={() => {
                if (hapticsEnabled) Haptics.selectionAsync();
                toggleDarkMode();
              }}
              trackColor={{ false: COLORS.ghostSlot, true: COLORS.hintYellow }}
              thumbColor={darkModeEnabled ? COLORS.accentRed : COLORS.textPrimary}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: ui.border }]} />

          <View style={styles.prefRow}>
            <View style={styles.prefLeft}>
              <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: '#F59E0B', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="phone-portrait" size={18} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.prefTitle, { color: ui.text }]}>Haptic Feedback</Text>
                <Text style={[styles.prefSub, { color: ui.subtext }]}>Vibrate when moving or clearing sticks</Text>
              </View>
            </View>
            <Switch
              value={hapticsEnabled}
              onValueChange={toggleHaptics}
              trackColor={{ false: COLORS.ghostSlot, true: COLORS.hintYellow }}
              thumbColor={darkModeEnabled ? '#F4F6FB' : COLORS.textPrimary}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: ui.border }]} />

          <View style={styles.prefRow}>
            <View style={styles.prefLeft}>
              <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: '#10B981', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="volume-high" size={18} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.prefTitle, { color: ui.text }]}>Sound Effects</Text>
                <Text style={[styles.prefSub, { color: ui.subtext }]}>Tactile wood & clear chimes</Text>
              </View>
            </View>
            <Switch
              value={soundEnabled}
              onValueChange={toggleSound}
              trackColor={{ false: COLORS.ghostSlot, true: COLORS.hintYellow }}
              thumbColor={darkModeEnabled ? '#F4F6FB' : COLORS.textPrimary}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: ui.border }]} />

          <View style={styles.prefRow}>
            <View style={styles.prefLeft}>
              <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: '#EC4899', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="musical-notes" size={18} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.prefTitle, { color: ui.text }]}>Background Music</Text>
                <Text style={[styles.prefSub, { color: ui.subtext }]}>Soft ambient puzzle melody</Text>
              </View>
            </View>
            <Switch
              value={musicEnabled}
              onValueChange={toggleMusic}
              trackColor={{ false: COLORS.ghostSlot, true: COLORS.hintYellow }}
              thumbColor={darkModeEnabled ? '#F4F6FB' : COLORS.textPrimary}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: ui.border }]} />

          <View style={styles.prefRow}>
            <View style={styles.prefLeft}>
              <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: '#F59E0B', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="notifications" size={18} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.prefTitle, { color: ui.text }]}>Daily Reminders</Text>
                <Text style={[styles.prefSub, { color: ui.subtext }]}>Daily brain-training &amp; gift reminder</Text>
              </View>
            </View>
            <Switch
              value={remindersEnabled}
              onValueChange={(v) => void handleToggleReminders(v)}
              trackColor={{ false: COLORS.ghostSlot, true: COLORS.hintYellow }}
              thumbColor={darkModeEnabled ? '#F4F6FB' : COLORS.textPrimary}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: ui.border }]} />

          <Pressable
            onPress={() => setLangModalOpen(true)}
            style={({ pressed }) => [styles.prefRow, pressed && styles.pressed]}
          >
            <View style={styles.prefLeft}>
              <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: '#0EA5E9', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="globe" size={18} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.prefTitle, { color: ui.text }]}>{t.language}</Text>
                <Text style={[styles.prefSub, { color: ui.subtext }]}>{selectedLangOption.label}</Text>
              </View>
            </View>
            <View style={[styles.selectPill, { backgroundColor: '#0EA5E91A', borderColor: '#0EA5E9', borderWidth: 1 }]}>
              <Text style={[styles.selectPillText, { color: '#0EA5E9' }]}>{selectedLangOption.native}</Text>
              <Ionicons name="chevron-down" size={14} color="#0EA5E9" />
            </View>
          </Pressable>
        </View>

        {/* Interactive Privacy Choices */}
        <Text style={[styles.sectionTitle, { color: ui.subtext }]}>PRIVACY CHOICES</Text>
        <View style={[styles.card, { backgroundColor: ui.surface, borderColor: '#EC4899', borderWidth: 2, borderBottomWidth: 5, borderRadius: 22 }]}>
          <View style={styles.prefRow}>
            <View style={styles.prefLeft}>
              <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: '#EF4444', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="megaphone" size={18} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.prefTitle, { color: ui.text }]}>Personalized Ads</Text>
                <Text style={[styles.prefSub, { color: ui.subtext }]}>
                  {personalizedAds
                    ? 'On — Using ad ID for relevant ads'
                    : 'Off — Non-Personalized Ads only'}
                </Text>
              </View>
            </View>
            <Switch
              value={personalizedAds}
              onValueChange={(val) => {
                if (hapticsEnabled) Haptics.selectionAsync();
                setPersonalizedAds(val);
              }}
              trackColor={{ false: '#D6CBB8', true: COLORS.hintYellow }}
              thumbColor={personalizedAds ? COLORS.accentRed : '#FAF6F0'}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: ui.border }]} />

          <Pressable
            onPress={() => navigation.navigate('PrivacyChoices')}
            style={({ pressed }) => [styles.prefRow, pressed && styles.pressed]}
          >
            <View style={styles.prefLeft}>
              <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: '#8B5CF6', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="options" size={18} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.prefTitle, { color: ui.text }]}>Privacy Choices &amp; Consent</Text>
                <Text style={[styles.prefSub, { color: ui.subtext }]}>Ad mode, diagnostics &amp; consent controls</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={ui.subtext} />
          </Pressable>
        </View>

        {/* Legal Requirements */}
        <Text style={[styles.sectionTitle, { color: ui.subtext }]}>LEGAL &amp; SUPPORT</Text>
        <View style={[styles.card, { backgroundColor: ui.surface, borderColor: '#10B981', borderWidth: 2, borderBottomWidth: 5, borderRadius: 22 }]}>
          <Pressable
            onPress={() => navigation.navigate('About')}
            style={({ pressed }) => [styles.prefRow, pressed && styles.pressed]}
          >
            <View style={styles.prefLeft}>
              <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: '#0EA5E9', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="information-circle" size={18} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.prefTitle, { color: ui.text }]}>About Spark Spot</Text>
                <Text style={[styles.prefSub, { color: ui.subtext }]}>Version, studio info &amp; game modes</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={ui.subtext} />
          </Pressable>

          <View style={[styles.divider, { backgroundColor: ui.border }]} />

          <Pressable
            onPress={() => navigation.navigate('TermsOfUse')}
            style={({ pressed }) => [styles.prefRow, pressed && styles.pressed]}
          >
            <View style={styles.prefLeft}>
              <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: '#D97706', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="document-text" size={18} color="#FFFFFF" />
              </View>
              <Text style={[styles.prefTitle, { color: ui.text }]}>Read Terms of Use</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={ui.subtext} />
          </Pressable>

          <View style={[styles.divider, { backgroundColor: ui.border }]} />

          <Pressable
            onPress={() => navigation.navigate('PrivacyPolicy')}
            style={({ pressed }) => [styles.prefRow, pressed && styles.pressed]}
          >
            <View style={styles.prefLeft}>
              <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: '#059669', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="shield-checkmark" size={18} color="#FFFFFF" />
              </View>
              <Text style={[styles.prefTitle, { color: ui.text }]}>Read Privacy Policy</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={ui.subtext} />
          </Pressable>

          <View style={[styles.divider, { backgroundColor: ui.border }]} />

          <Pressable
            onPress={() =>
              Linking.openURL('https://khanmaaz01.github.io/spark-spot/contact.html')
            }
            style={({ pressed }) => [styles.prefRow, pressed && styles.pressed]}
          >
            <View style={styles.prefLeft}>
              <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: '#E11D48', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="mail" size={18} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.prefTitle, { color: ui.text }]}>Contact Support</Text>
                <Text style={[styles.prefSub, { color: ui.subtext }]}>sparkspotstudios@gmail.com</Text>
              </View>
            </View>
            <Ionicons name="open-outline" size={18} color={ui.subtext} />
          </Pressable>
        </View>

        {/* Compact Local Storage Note */}
        <View style={[styles.localDataNoteCard, { backgroundColor: ui.noteBg, borderColor: ui.border }]}>
          <Ionicons name="information-circle-outline" size={16} color={ui.subtext} />
          <Text style={[styles.localDataNoteText, { color: ui.subtext }]}>
            Progress is saved locally on this device — avoid factory reset or clearing app data
            without a profile. Play purchases restore anytime in Shop.
          </Text>
        </View>

        <Text style={[styles.versionText, { color: ui.subtext }]}>
          Spark Spot • sparkspotstudios@gmail.com
        </Text>
      </ScrollView>

      {/* Language Picker Modal */}
      <Modal
        visible={langModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLangModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              styles.langModalCard,
              { backgroundColor: ui.surface, borderColor: ui.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: ui.text }]}>
              {t.selectLanguage.toUpperCase()}
            </Text>
            <FlatList
              data={LANGUAGE_OPTIONS}
              keyExtractor={(item) => item.code}
              style={styles.langList}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => {
                const active = item.code === language;
                return (
                  <Pressable
                    onPress={() => {
                      if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setLanguage(item.code);
                      setLangModalOpen(false);
                    }}
                    style={[
                      styles.langOptionRow,
                      { backgroundColor: ui.surfaceAlt, borderColor: ui.border },
                      active && styles.langOptionRowActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.langOptionText,
                        { color: ui.text },
                        active && styles.langOptionTextActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                    {active && (
                      <Ionicons name="checkmark-circle" size={20} color={COLORS.accentRed} />
                    )}
                  </Pressable>
                );
              }}
            />
            <Pressable
              onPress={() => setLangModalOpen(false)}
              style={({ pressed }) => [styles.modalBtn, pressed && styles.pressed]}
            >
              <Text style={styles.modalBtnText}>CLOSE</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
};

const makeStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.unlockedBorder,
    gap: 8,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: COLORS.accentRed,
    letterSpacing: 1.2,
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 96,
  },
  brandCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: COLORS.unlockedTile,
    borderWidth: 1.5,
    borderColor: COLORS.unlockedBorder,
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  brandLogo: {
    width: 60,
    height: 60,
    borderRadius: 14,
  },
  brandTextCol: {
    flex: 1,
  },
  brandTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  brandSub: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  brandEmail: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.accentRed,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textSecondary,
    letterSpacing: 1.1,
    marginTop: 10,
    marginBottom: 8,
  },
  card: {
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
  },
  savedToast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EAF5EA',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginBottom: 10,
  },
  savedToastText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2E7D32',
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 14,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.hintYellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  profileInfo: {
    flex: 1,
  },
  emailVerifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#EAF5EA',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  verifiedBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#2E7D32',
  },
  profileName: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  profileEmail: {
    fontSize: 12,
    color: COLORS.accentRed,
    fontWeight: '600',
    marginTop: 2,
  },
  profileMeta: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  savedProgressMeta: {
    fontSize: 11,
    fontWeight: '800',
    color: '#2E7D32',
    marginTop: 3,
  },
  profileBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  editBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: COLORS.hintYellow,
    minHeight: 42,
  },
  editBtnText: {
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 0.4,
    flexShrink: 1,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: COLORS.accentRed,
  },
  logoutBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.accentRed,
  },
  authTabRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  authTabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: COLORS.unlockedTile,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
    alignItems: 'center',
  },
  authTabBtnActive: {
    backgroundColor: COLORS.accentRed,
    borderColor: COLORS.accentRed,
  },
  authTabText: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  authTabTextActive: {
    color: COLORS.white,
  },
  forgotLink: {
    alignSelf: 'center',
    paddingVertical: 6,
  },
  forgotLinkText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.accentRed,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.accentRed,
  },
  signOutText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.accentRed,
  },
  formContainer: {
    gap: 8,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textSecondary,
    marginBottom: -2,
  },
  input: {
    backgroundColor: COLORS.unlockedTile,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.accentRed,
  },
  saveBtn: {
    marginTop: 6,
    backgroundColor: COLORS.hintYellow,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 0.8,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  prefLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: 10,
  },
  prefTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  prefSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.unlockedBorder,
    marginVertical: 12,
  },
  selectPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.hintYellow,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  selectPillText: {
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  dangerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.accentRed,
    borderRadius: 12,
    paddingVertical: 14,
  },
  dangerText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.accentRed,
  },
  versionText: {
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 20,
  },
  localDataNoteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 14,
  },
  localDataNoteText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 15.5,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: COLORS.background,
    borderRadius: 14,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.unlockedBorder,
  },
  langModalCard: {
    maxHeight: '75%',
  },
  legalModalCard: {
    maxHeight: '75%',
  },
  legalScroll: {
    width: '100%',
    marginTop: 12,
    marginBottom: 16,
  },
  legalBody: {
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.textPrimary,
  },
  langList: {
    width: '100%',
    marginTop: 14,
    marginBottom: 14,
  },
  langOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
    marginBottom: 8,
  },
  langOptionRowActive: {
    backgroundColor: '#FDF3D3',
    borderColor: COLORS.hintYellowDark,
    borderWidth: 1.5,
  },
  langOptionText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  langOptionTextActive: {
    fontWeight: '900',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 1,
  },
  modalNote: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 18,
    lineHeight: 18,
  },
  modalBtn: {
    width: '100%',
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
    alignItems: 'center',
    marginBottom: 8,
  },
  modalBtnPrimary: {
    backgroundColor: COLORS.hintYellow,
    borderColor: COLORS.hintYellowDark,
  },
  modalBtnDanger: {
    backgroundColor: COLORS.accentRed,
    borderColor: COLORS.accentRed,
  },
  modalBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: 0.8,
  },
  adminWebNote: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.accentRed,
    marginTop: 4,
  },
  adminUserCard: {
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  adminUserTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  adminUserName: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  adminStatusTag: {
    fontSize: 10,
    fontWeight: '900',
  },
  adminUserSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  adminUserStats: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  adminActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  adminMiniBtn: {
    backgroundColor: COLORS.hintYellow,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  adminMiniBtnText: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
});
