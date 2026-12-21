import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { useGame } from '../context/GameContext';
import { ThemeColors } from '../theme';
import { RootStackParamList } from '../types/puzzle';

type Props = NativeStackScreenProps<RootStackParamList, 'PrivacyChoices'>;

export const PrivacyChoicesScreen: React.FC<Props> = ({ navigation }) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const {
    personalizedAds,
    diagnosticsEnabled,
    privacyConsentUpdatedAt,
    hapticsEnabled,
    setPersonalizedAds,
    setDiagnosticsEnabled,
    resetPrivacyChoices,
  } = useGame();

  const handleToggleAds = (val: boolean) => {
    if (hapticsEnabled) Haptics.selectionAsync();
    setPersonalizedAds(val);
  };

  const handleToggleDiag = (val: boolean) => {
    if (hapticsEnabled) Haptics.selectionAsync();
    setDiagnosticsEnabled(val);
  };

  const handleWithdrawAll = () => {
    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    resetPrivacyChoices();
  };

  const updatedLabel = privacyConsentUpdatedAt
    ? new Date(privacyConsentUpdatedAt).toLocaleDateString()
    : 'Default (Non-Personalized)';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <AnimatedBackground />

      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={22} color={_themeColors.textPrimary} />
        </Pressable>
        <View style={styles.titleBlock}>
          <Text style={styles.title}>PRIVACY CHOICES</Text>
          <Text style={styles.subTitle}>CONSENT &amp; AD PREFERENCES</Text>
        </View>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.statusBanner}>
          <Ionicons name="shield-checkmark" size={22} color="#2E7D32" />
          <View style={{ flex: 1 }}>
            <Text style={styles.statusTitle}>
              Current Ad Mode: {personalizedAds ? 'Personalized Ads' : 'Non-Personalized Ads'}
            </Text>
            <Text style={styles.statusSub}>Last updated: {updatedLabel}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.prefRow}>
            <View style={styles.prefLeft}>
              <Ionicons name="megaphone-outline" size={22} color={_themeColors.accentRed} />
              <View style={{ flex: 1 }}>
                <Text style={styles.prefTitle}>Personalized Ads (AdMob / UMP)</Text>
                <Text style={styles.prefSub}>
                  Allow ad partners to use your device advertising ID for relevant ads. Turn OFF for
                  Non-Personalized Ads only.
                </Text>
              </View>
            </View>
            <Switch
              value={personalizedAds}
              onValueChange={handleToggleAds}
              trackColor={{ false: '#D6CBB8', true: _themeColors.hintYellow }}
              thumbColor={personalizedAds ? _themeColors.accentRed : '#FAF6F0'}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.prefRow}>
            <View style={styles.prefLeft}>
              <Ionicons name="pulse-outline" size={22} color="#1E3A5F" />
              <View style={{ flex: 1 }}>
                <Text style={styles.prefTitle}>Crash &amp; Performance Diagnostics</Text>
                <Text style={styles.prefSub}>
                  Help us fix crashes and improve puzzle loading speed. No personal identity is
                  collected.
                </Text>
              </View>
            </View>
            <Switch
              value={diagnosticsEnabled}
              onValueChange={handleToggleDiag}
              trackColor={{ false: '#D6CBB8', true: _themeColors.hintYellow }}
              thumbColor={diagnosticsEnabled ? '#1E3A5F' : '#FAF6F0'}
            />
          </View>
        </View>

        <Pressable
          onPress={handleWithdrawAll}
          style={({ pressed }) => [styles.withdrawBtn, pressed && styles.pressed]}
        >
          <Ionicons name="hand-left-outline" size={18} color={_themeColors.accentRed} />
          <Text style={styles.withdrawText}>WITHDRAW ALL OPTIONAL CONSENT</Text>
        </Pressable>

        <View style={styles.actionsStack}>
          <Pressable
            onPress={() => navigation.navigate('PrivacyPolicy')}
            style={({ pressed }) => [styles.actionBtn, styles.actionBtnPrimary, pressed && styles.pressed]}
          >
            <Ionicons name="shield-checkmark-outline" size={18} color={_themeColors.textPrimary} />
            <Text style={styles.actionBtnText}>READ PRIVACY POLICY</Text>
          </Pressable>
          <Pressable
            onPress={() => navigation.navigate('TermsOfUse')}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
          >
            <Ionicons name="document-text-outline" size={18} color={_themeColors.textPrimary} />
            <Text style={styles.actionBtnText}>READ TERMS OF USE</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const makeStyles = (COLORS: ThemeColors) => StyleSheet.create({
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
  title: { fontSize: 17, fontWeight: '900', color: '#8B5CF6', letterSpacing: 1 },
  subTitle: { fontSize: 10, fontWeight: '800', color: COLORS.textSecondary, marginTop: 2, letterSpacing: 0.8 },
  scrollContent: { padding: 16, paddingBottom: 36, gap: 14 },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.tintGreen,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: '#10B981',
    borderRadius: 20,
    padding: 14,
  },
  statusTitle: { fontSize: 13.5, fontWeight: '900', color: '#1B5E20' },
  statusSub: { fontSize: 11.5, fontWeight: '600', color: '#2E7D32', marginTop: 2 },
  card: {
    backgroundColor: COLORS.unlockedTile,
    borderRadius: 22,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: '#8B5CF6',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    gap: 12,
  },
  prefLeft: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, flex: 1 },
  prefTitle: { fontSize: 14, fontWeight: '800', color: COLORS.textPrimary },
  prefSub: { fontSize: 12, lineHeight: 17, fontWeight: '500', color: COLORS.textSecondary, marginTop: 3 },
  divider: { height: 1, backgroundColor: COLORS.unlockedBorder },
  withdrawBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: COLORS.tintRed,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#EF4444',
  },
  withdrawText: { fontSize: 12.5, fontWeight: '900', color: COLORS.accentRed, letterSpacing: 0.6 },
  actionsStack: { gap: 10, marginTop: 4 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#3B82F6',
  },
  actionBtnPrimary: {
    backgroundColor: COLORS.hintYellow,
    borderColor: '#F59E0B',
  },
  actionBtnText: { fontSize: 13, fontWeight: '900', color: COLORS.textPrimary, letterSpacing: 0.7 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
