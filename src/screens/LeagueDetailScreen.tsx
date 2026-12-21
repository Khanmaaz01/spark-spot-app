import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { getAvatarOption, useAuth } from '../context/AuthContext';
import { useGame } from '../context/GameContext';
import { ThemeColors } from '../theme';
import { RootStackParamList } from '../types/puzzle';
import {
  LeaguePlayer,
  MODE_FILTERS,
  computeModeLeagueSummary,
  getSeasonTimeLeft,
  getTierInfo,
} from '../utils/leagueData';
import {
  FirebaseLeaderboardEntry,
  fetchFirebaseLeaderboard,
  syncPlayerToFirebase,
} from '../utils/firebaseLeaderboard';

type Props = NativeStackScreenProps<RootStackParamList, 'LeagueDetail'>;

export const LeagueDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const filter = route.params?.filter ?? 'all';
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
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const isCompact = width < 360;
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

  const activeMeta = MODE_FILTERS.find((f) => f.key === filter) ?? MODE_FILTERS[0];
  const { userCleared, userScore, userLevel, tier, standings, myRank } = useMemo(
    () =>
      computeModeLeagueSummary(
        filter,
        modes,
        completedCount,
        score,
        user,
        remoteEntries,
        playerId
      ),
    [filter, modes, completedCount, score, user, remoteEntries, playerId]
  );

  const top3 = standings.slice(0, 3);
  const progressRatio = Math.min(1, userCleared / tier.nextTarget);
  const seasonTimeLeft = getSeasonTimeLeft();
  const playMinutes = Math.max(1, Math.round(totalPlaySeconds / 60));

  const renderPodiumCard = (player: LeaguePlayer | undefined, rank: 1 | 2 | 3) => {
    if (!player) return null;
    const medalColor = rank === 1 ? '#E0B232' : rank === 2 ? '#9E9E9E' : '#C67D3B';
    const bgColor = player.isCurrentUser ? '#FFF6D8' : _themeColors.cardBackground;
    const isFirst = rank === 1;
    const av = getAvatarOption(player.avatarId);

    return (
      <View
        key={player.id}
        style={[
          styles.podiumCard,
          isFirst && styles.podiumCardFirst,
          {
            backgroundColor: bgColor,
            borderColor: player.isCurrentUser ? _themeColors.hintYellowDark : medalColor,
          },
        ]}
      >
        <View style={[styles.podiumRankBadge, { backgroundColor: medalColor }]}>
          <Ionicons name={isFirst ? 'trophy' : 'medal'} size={11} color={_themeColors.white} />
          <Text style={styles.podiumRankText}>#{rank}</Text>
        </View>
        <View style={[styles.podiumAvatar, { backgroundColor: av.bg }]}>
          <Ionicons name={av.icon} size={18} color={_themeColors.white} />
        </View>
        <Text style={styles.podiumName} numberOfLines={1}>
          {player.isCurrentUser ? user?.name ?? 'YOU' : player.name}
        </Text>
        <Text style={[styles.podiumScore, isCompact && { fontSize: 13 }]}>{player.score}</Text>
        <Text style={styles.podiumMeta}>{player.cleared} cleared</Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AnimatedBackground />

      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={10}
          style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
        >
          <Ionicons name="chevron-back" size={22} color={_themeColors.textPrimary} />
        </Pressable>
        <View style={styles.titleBlock}>
          <Text style={[styles.headerTitle, { color: activeMeta.accent }]} numberOfLines={1}>
            {activeMeta.label} LEAGUE
          </Text>
          <Text style={styles.seasonText}>Weekly Cup • {seasonTimeLeft}</Text>
        </View>
        <View style={[styles.tierBadge, { backgroundColor: tier.color }]}>
          <Ionicons name="trophy" size={12} color={_themeColors.white} />
          <Text style={styles.tierBadgeText}>{tier.name}</Text>
        </View>
      </View>

      <FlatList
        data={standings}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.headerStack}>
            {/* User's Rank Summary Card */}
            <View style={[styles.myRankCard, { borderColor: activeMeta.accent }]}>
              <View style={styles.myRankTop}>
                <View style={styles.myIdentityRow}>
                  <View style={[styles.myAvatar, { backgroundColor: getAvatarOption(user?.avatarId).bg }]}>
                    <Ionicons
                      name={getAvatarOption(user?.avatarId).icon}
                      size={22}
                      color={_themeColors.white}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.myRankLabel} numberOfLines={1}>
                      {user?.name ?? 'You (Guest)'}
                    </Text>
                    <Text style={styles.mySubMeta}>
                      Level {userLevel} • {playMinutes}m played
                    </Text>
                  </View>
                </View>
                <View style={[styles.rankChip, { backgroundColor: activeMeta.accent }]}>
                  <Text style={styles.rankChipText}>RANK #{myRank}</Text>
                </View>
              </View>

              <View style={styles.myStatsRow}>
                <View style={styles.myStatBox}>
                  <Text style={styles.myStatVal}>#{myRank}</Text>
                  <Text style={styles.myStatLbl}>RANK</Text>
                </View>
                <View style={styles.myStatBox}>
                  <Text style={styles.myStatVal}>{userCleared}</Text>
                  <Text style={styles.myStatLbl}>CLEARED</Text>
                </View>
                <View style={styles.myStatBox}>
                  <Text style={styles.myStatVal}>{userScore}</Text>
                  <Text style={styles.myStatLbl}>SCORE</Text>
                </View>
              </View>

              <View style={styles.progressSection}>
                <View style={styles.progressHeader}>
                  <Text style={styles.progressText}>
                    Next Tier ({userCleared}/{tier.nextTarget} cleared)
                  </Text>
                  <Text style={styles.progressPct}>{Math.round(progressRatio * 100)}%</Text>
                </View>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${Math.round(progressRatio * 100)}%`, backgroundColor: activeMeta.accent },
                    ]}
                  />
                </View>
              </View>
            </View>

            {/* Top 3 Podium */}
            <Text style={styles.sectionTitle}>TOP 3 PODIUM</Text>
            <View style={styles.podiumRow}>
              {renderPodiumCard(top3[1], 2)}
              {renderPodiumCard(top3[0], 1)}
              {renderPodiumCard(top3[2], 3)}
            </View>

            <Text style={styles.sectionTitle}>ALL RANKERS ({standings.length})</Text>
          </View>
        }
        renderItem={({ item, index }) => {
          const rank = index + 1;
          const isMe = Boolean(item.isCurrentUser);
          const av = getAvatarOption(item.avatarId);
          const pTier = getTierInfo(item.cleared);
          return (
            <View style={[styles.playerRow, isMe && styles.playerRowMe]}>
              <View style={styles.rankCol}>
                <Text style={[styles.rankNum, rank <= 3 && { color: activeMeta.accent }]}>
                  #{rank}
                </Text>
              </View>
              <View style={[styles.rowAvatar, { backgroundColor: av.bg }]}>
                <Ionicons name={av.icon} size={18} color={_themeColors.white} />
              </View>
              <View style={styles.rowInfo}>
                <View style={styles.nameRow}>
                  <Text style={styles.playerName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  {isMe && (
                    <View style={styles.youTag}>
                      <Text style={styles.youTagText}>YOU</Text>
                    </View>
                  )}
                </View>
                <View style={styles.playerMetaRow}>
                  <View style={[styles.miniTierPill, { backgroundColor: pTier.color }]}>
                    <Text style={styles.miniTierText}>{pTier.name}</Text>
                  </View>
                  <Text style={styles.playerMetaText}>
                    Lv.{item.level} • {item.cleared} cleared
                  </Text>
                </View>
              </View>
              <View style={styles.scoreCol}>
                <Text style={styles.playerScore}>{item.score}</Text>
                <Text style={styles.scorePts}>PTS</Text>
              </View>
            </View>
          );
        }}
      />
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
      gap: 8,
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
    titleBlock: { flex: 1 },
    headerTitle: { fontSize: 16, fontWeight: '900', letterSpacing: 0.9 },
    seasonText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary, marginTop: 1 },
    tierBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 999,
    },
    tierBadgeText: { fontSize: 10, fontWeight: '900', color: COLORS.white, letterSpacing: 0.7 },
    listContent: { padding: 14, paddingBottom: 36 },
    headerStack: { gap: 12, marginBottom: 8 },
    myRankCard: {
      backgroundColor: COLORS.unlockedTile,
      borderRadius: 18,
      borderWidth: 2,
      padding: 14,
      gap: 12,
    },
    myRankTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    myIdentityRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
    myAvatar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: COLORS.hintYellow,
    },
    myRankLabel: { fontSize: 15, fontWeight: '900', color: COLORS.textPrimary },
    mySubMeta: { fontSize: 11.5, fontWeight: '700', color: COLORS.textSecondary, marginTop: 1 },
    rankChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
    rankChipText: { fontSize: 11, fontWeight: '900', color: COLORS.white, letterSpacing: 0.6 },
    myStatsRow: { flexDirection: 'row', gap: 8 },
    myStatBox: {
      flex: 1,
      backgroundColor: COLORS.background,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: COLORS.unlockedBorder,
      paddingVertical: 8,
      alignItems: 'center',
    },
    myStatVal: { fontSize: 16, fontWeight: '900', color: COLORS.textPrimary },
    myStatLbl: { fontSize: 9, fontWeight: '800', color: COLORS.textSecondary, letterSpacing: 0.6 },
    progressSection: { gap: 5 },
    progressHeader: { flexDirection: 'row', justifyContent: 'space-between' },
    progressText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
    progressPct: { fontSize: 11, fontWeight: '900', color: COLORS.textPrimary },
    progressTrack: {
      height: 8,
      borderRadius: 4,
      backgroundColor: COLORS.unlockedBorder,
      overflow: 'hidden',
    },
    progressFill: { height: '100%', borderRadius: 4 },
    sectionTitle: {
      fontSize: 11,
      fontWeight: '900',
      color: COLORS.textSecondary,
      letterSpacing: 1,
      marginTop: 4,
    },
    podiumRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'center',
      gap: 8,
    },
    podiumCard: {
      flex: 1,
      borderRadius: 16,
      borderWidth: 2,
      paddingVertical: 10,
      paddingHorizontal: 6,
      alignItems: 'center',
      gap: 4,
    },
    podiumCardFirst: { paddingVertical: 14 },
    podiumRankBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 999,
    },
    podiumRankText: { fontSize: 10, fontWeight: '900', color: COLORS.white },
    podiumAvatar: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2,
    },
    podiumName: { fontSize: 12, fontWeight: '900', color: COLORS.textPrimary },
    podiumScore: { fontSize: 14, fontWeight: '900', color: COLORS.accentRed },
    podiumMeta: { fontSize: 10, fontWeight: '700', color: COLORS.textSecondary },
    playerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: COLORS.unlockedTile,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: COLORS.unlockedBorder,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginBottom: 8,
      gap: 10,
    },
    playerRowMe: {
      backgroundColor: '#FFF6D8',
      borderColor: COLORS.hintYellowDark,
      borderWidth: 2,
    },
    rankCol: { width: 30, alignItems: 'center' },
    rankNum: { fontSize: 14, fontWeight: '900', color: COLORS.textSecondary },
    rowAvatar: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rowInfo: { flex: 1, gap: 3 },
    nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    playerName: { fontSize: 14, fontWeight: '900', color: COLORS.textPrimary, flexShrink: 1 },
    youTag: {
      backgroundColor: COLORS.accentRed,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 999,
    },
    youTagText: { fontSize: 9, fontWeight: '900', color: COLORS.white },
    playerMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    miniTierPill: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6 },
    miniTierText: { fontSize: 8.5, fontWeight: '900', color: COLORS.white, letterSpacing: 0.5 },
    playerMetaText: { fontSize: 11.5, fontWeight: '700', color: COLORS.textSecondary },
    scoreCol: { alignItems: 'flex-end' },
    playerScore: { fontSize: 15, fontWeight: '900', color: COLORS.textPrimary },
    scorePts: { fontSize: 9, fontWeight: '800', color: COLORS.textSecondary },
    pressed: { opacity: 0.82 },
  });
