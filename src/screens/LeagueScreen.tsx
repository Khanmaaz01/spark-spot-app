import React, { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { CardSparkParticles } from '../components/CardSparkParticles';
import { getAvatarOption, useAuth } from '../context/AuthContext';
import { useGame } from '../context/GameContext';
import { ThemeColors } from '../theme';
import { RootStackParamList } from '../types/puzzle';
import {
  MODE_FILTERS,
  computeModeLeagueSummary,
  getSeasonTimeLeft,
} from '../utils/leagueData';
import {
  FirebaseLeaderboardEntry,
  fetchFirebaseLeaderboard,
  syncPlayerToFirebase,
} from '../utils/firebaseLeaderboard';
import { useResponsive } from '../utils/responsive';

export const LeagueScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {
    colors: _themeColors,
    modes,
    completedCount,
    score,
    coins,
    hintsRemaining,
    totalPlaySeconds,
    sessionsCount,
  } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const { isTabletOrUnfolded, pagePadding } = useResponsive();
  const { user } = useAuth();
  const [remoteEntries, setRemoteEntries] = useState<FirebaseLeaderboardEntry[]>([]);
  const [playerId, setPlayerId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const pid = await syncPlayerToFirebase(modes, completedCount, user, {
          coins,
          hintsRemaining,
          totalPlaySeconds,
          sessionsCount,
        });
        const list = await fetchFirebaseLeaderboard();
        if (active) {
          if (pid) setPlayerId(pid);
          setRemoteEntries(list);
        }
      })();
      return () => {
        active = false;
      };
    }, [modes, completedCount, user, coins, hintsRemaining, totalPlaySeconds, sessionsCount])
  );

  const seasonTimeLeft = getSeasonTimeLeft();
  const myAvatar = getAvatarOption(user?.avatarId);

  const cards = useMemo(
    () =>
      MODE_FILTERS.map((meta) => ({
        meta,
        summary: computeModeLeagueSummary(
          meta.key,
          modes,
          completedCount,
          score,
          user,
          remoteEntries,
          playerId
        ),
      })),
    [modes, completedCount, score, user, remoteEntries, playerId]
  );

  const overall = cards[0].summary;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AnimatedBackground />

      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <View style={styles.headerTitleRow}>
            <View style={styles.headerCupBadge}>
              <Ionicons name="trophy" size={16} color="#FFFFFF" />
            </View>
            <Text style={styles.headerTitle}>CHAMPION LEAGUE</Text>
          </View>
          <View style={styles.seasonRow}>
            <Ionicons name="time-outline" size={12} color={_themeColors.textSecondary} />
            <Text style={styles.seasonText}>Weekly Cup • {seasonTimeLeft}</Text>
          </View>
        </View>
        <View style={[styles.tierBadge, { backgroundColor: overall.tier.color }]}>
          <Ionicons name="ribbon" size={13} color={_themeColors.white} />
          <Text style={styles.tierBadgeText}>{overall.tier.name}</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollBody,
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
        {/* Player Profile Quick Banner */}
        <Pressable
          onPress={() => navigation.navigate('Profile')}
          style={({ pressed }) => [styles.playerBanner, pressed && styles.pressed]}
        >
          <CardSparkParticles color="#F59E0B" isDark={_themeColors.background === '#0E0821'} />
          <View style={[styles.myAvatar, { backgroundColor: myAvatar.bg }]}>
            <Ionicons name={myAvatar.icon} size={24} color={_themeColors.white} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.playerName} numberOfLines={1}>
              {user?.name ?? 'You (Player)'}
            </Text>
            <View style={styles.playerPillsRow}>
              <View style={[styles.miniStatPill, { backgroundColor: '#7C3AED28' }]}>
                <Text style={[styles.miniStatPillText, { color: _themeColors.background === '#0E0821' ? '#C4B5FD' : '#6D28D9' }]}>
                  Rank #{overall.myRank}
                </Text>
              </View>
              <View style={[styles.miniStatPill, { backgroundColor: '#F59E0B28' }]}>
                <Text style={[styles.miniStatPillText, { color: _themeColors.background === '#0E0821' ? '#FDE047' : '#B45309' }]}>
                  {overall.userScore} PTS
                </Text>
              </View>
              <View style={[styles.miniStatPill, { backgroundColor: '#10B98128' }]}>
                <Text style={[styles.miniStatPillText, { color: _themeColors.background === '#0E0821' ? '#34D399' : '#059669' }]}>
                  {overall.userCleared} Won
                </Text>
              </View>
            </View>
          </View>
          <View style={styles.profileGoBtn}>
            <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
          </View>
        </Pressable>

        <Text style={styles.sectionTitle}>PICK A GAME TO SEE TOP PLAYERS</Text>

        <View style={isTabletOrUnfolded ? styles.cardsGridTablet : styles.cardsList}>
          {cards.map(({ meta, summary }) => {
            const leader = summary.standings[0];
            const leaderAv = getAvatarOption(leader?.avatarId);
            const isAllModes = meta.key === 'all';
            return (
              <Pressable
                key={meta.key}
                onPress={() => navigation.navigate('LeagueDetail', { filter: meta.key })}
                style={({ pressed }) => [
                  styles.gameCard,
                  { borderColor: meta.accent, shadowColor: meta.accent },
                  isTabletOrUnfolded && !isAllModes && { width: '48.8%' },
                  isTabletOrUnfolded && isAllModes && { width: '100%' },
                  pressed && styles.pressed,
                ]}
              >
              <CardSparkParticles color={meta.accent} isDark={_themeColors.background === '#0E0821'} />
              <View style={styles.cardTopRow}>
                <View style={[styles.modeIconBox, { backgroundColor: meta.accent }]}>
                  <Ionicons name={meta.icon} size={23} color="#FFFFFF" />
                </View>
                <View style={styles.cardTitleCol}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {meta.label}
                  </Text>
                  <Text style={styles.cardSub} numberOfLines={1}>
                    {meta.subtitle}
                  </Text>
                </View>
                <View style={[styles.rankPill, { backgroundColor: meta.accent }]}>
                  <Text style={styles.rankPillText}>
                    #{summary.myRank} / {summary.standings.length}
                  </Text>
                </View>
              </View>

              <View style={[styles.cardStatsRow, { backgroundColor: `${meta.accent}12`, borderColor: `${meta.accent}35` }]}>
                <View style={styles.cardStatItem}>
                  <Text style={styles.cardStatLbl}>YOUR SCORE</Text>
                  <Text style={[styles.cardStatVal, { color: meta.accent }]}>{summary.userScore}</Text>
                </View>
                <View style={styles.cardStatItem}>
                  <Text style={styles.cardStatLbl}>CLEARED</Text>
                  <Text style={[styles.cardStatVal, { color: '#059669' }]}>{summary.userCleared}</Text>
                </View>
                <View style={styles.cardStatItem}>
                  <Text style={styles.cardStatLbl}>TIER</Text>
                  <View style={[styles.miniTierBadge, { backgroundColor: summary.tier.color }]}>
                    <Text style={styles.miniTierText}>{summary.tier.name}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.cardFooter}>
                <View style={styles.leaderPreview}>
                  <View style={[styles.leaderAvatar, { backgroundColor: leaderAv.bg }]}>
                    <Ionicons name={leaderAv.icon} size={12} color={_themeColors.white} />
                  </View>
                  <Text style={styles.leaderText} numberOfLines={1}>
                    #1 {leader?.isCurrentUser ? user?.name ?? 'You' : leader?.name} ({leader?.score} pts)
                  </Text>
                </View>
                <View style={[styles.viewRankersRow, { backgroundColor: `${meta.accent}1A` }]}>
                  <Text style={[styles.viewRankersText, { color: meta.accent }]}>RANKERS</Text>
                  <Ionicons name="chevron-forward" size={14} color={meta.accent} />
                </View>
              </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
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
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: COLORS.unlockedBorder,
      gap: 8,
    },
    headerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    headerCupBadge: {
      width: 28,
      height: 28,
      borderRadius: 10,
      backgroundColor: '#F59E0B',
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      fontSize: 18,
      fontWeight: '900',
      color: COLORS.textPrimary,
      letterSpacing: 0.8,
    },
    seasonRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
    seasonText: { fontSize: 11.5, fontWeight: '700', color: COLORS.textSecondary },
    tierBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 999,
      borderBottomWidth: 3,
      borderColor: 'rgba(0,0,0,0.2)',
    },
    tierBadgeText: { fontSize: 11, fontWeight: '900', color: COLORS.white, letterSpacing: 0.7 },
    scrollBody: { padding: 14, paddingBottom: 36, gap: 12 },
    playerBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: COLORS.unlockedTile,
      borderRadius: 22,
      borderWidth: 2,
      borderBottomWidth: 6,
      borderColor: '#F59E0B',
      padding: 14,
      overflow: 'hidden',
      shadowColor: '#F59E0B',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.28,
      shadowRadius: 10,
      elevation: 6,
    },
    myAvatar: {
      width: 48,
      height: 48,
      borderRadius: 24,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2.5,
      borderColor: '#FBBF24',
    },
    playerName: { fontSize: 16, fontWeight: '900', color: COLORS.textPrimary },
    playerPillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    miniStatPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
    miniStatPillText: { fontSize: 11, fontWeight: '900' },
    profileGoBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: '#F59E0B',
      alignItems: 'center',
      justifyContent: 'center',
    },
    sectionTitle: {
      fontSize: 11.5,
      fontWeight: '900',
      color: COLORS.textSecondary,
      letterSpacing: 0.9,
      marginTop: 2,
    },
    cardsList: { gap: 12 },
    cardsGridTablet: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      gap: 12,
    },
    gameCard: {
      backgroundColor: COLORS.unlockedTile,
      borderRadius: 22,
      borderWidth: 2,
      borderBottomWidth: 6,
      borderColor: COLORS.unlockedBorder,
      padding: 14,
      gap: 10,
      overflow: 'hidden',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.26,
      shadowRadius: 10,
      elevation: 6,
    },
    cardTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    modeIconBox: {
      width: 46,
      height: 46,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardTitleCol: { flex: 1 },
    cardTitle: { fontSize: 15, fontWeight: '900', color: COLORS.textPrimary, letterSpacing: 0.4 },
    cardSub: { fontSize: 11.5, fontWeight: '700', color: COLORS.textSecondary, marginTop: 1 },
    rankPill: {
      paddingHorizontal: 11,
      paddingVertical: 5,
      borderRadius: 999,
    },
    rankPillText: { fontSize: 11.5, fontWeight: '900', color: COLORS.white },
    cardStatsRow: {
      flexDirection: 'row',
      borderRadius: 14,
      borderWidth: 1.5,
      paddingVertical: 9,
      paddingHorizontal: 10,
    },
    cardStatItem: { flex: 1, alignItems: 'center', gap: 2 },
    cardStatLbl: { fontSize: 9, fontWeight: '800', color: COLORS.textSecondary, letterSpacing: 0.6 },
    cardStatVal: { fontSize: 15, fontWeight: '900', color: COLORS.textPrimary },
    miniTierBadge: { paddingHorizontal: 9, paddingVertical: 2, borderRadius: 999 },
    miniTierText: { fontSize: 9.5, fontWeight: '900', color: COLORS.white, letterSpacing: 0.5 },
    cardFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    leaderPreview: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
    leaderAvatar: {
      width: 24,
      height: 24,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    leaderText: { fontSize: 12, fontWeight: '800', color: COLORS.textSecondary, flexShrink: 1 },
    viewRankersRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    viewRankersText: { fontSize: 11, fontWeight: '900', letterSpacing: 0.6 },
    pressed: { opacity: 0.84, transform: [{ scale: 0.99 }] },
  });
