import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import theme from '../theme';

const API_URL = process.env.EXPO_PUBLIC_API_URL || Constants.expoConfig?.extra?.apiUrl || '';

export default function ProfileScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    username: '',
    total_score: 0,
    highest_score: 0,
    games_played: 0,
    rank: 0,
    recent_games: [],
  });

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const username = await AsyncStorage.getItem('username');
      if (!username) {
        router.replace('/');
        return;
      }

      const response = await fetch(`${API_URL}/api/user/stats/${username}`);
      if (response.ok) {
        const data = await response.json();
        setStats(data);
      }
    } catch (error) {
      console.error('Error loading profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await AsyncStorage.removeItem('username');
            router.replace('/');
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backButtonText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Profile</Text>
          <View style={{ width: 60 }} />
        </View>

        <View style={styles.profileHeader}>
          <Text style={styles.avatar}>👤</Text>
          <Text style={styles.username}>{stats.username}</Text>
          <View style={styles.rankBadge}>
            <Text style={styles.rankText}>Rank #{stats.rank}</Text>
          </View>
        </View>

        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statIcon}>🎯</Text>
            <Text style={styles.statValue}>{stats.total_score}</Text>
            <Text style={styles.statLabel}>Total Score</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statIcon}>⭐</Text>
            <Text style={styles.statValue}>{stats.highest_score}</Text>
            <Text style={styles.statLabel}>Best Score</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statIcon}>🎮</Text>
            <Text style={styles.statValue}>{stats.games_played}</Text>
            <Text style={styles.statLabel}>Games Played</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statIcon}>📈</Text>
            <Text style={styles.statValue}>
              {stats.games_played > 0
                ? Math.round(stats.total_score / stats.games_played)
                : 0}
            </Text>
            <Text style={styles.statLabel}>Avg Score</Text>
          </View>
        </View>

        <TouchableOpacity 
          style={styles.analyticsButton}
          onPress={() => router.push('/analytics')}
        >
          <Text style={styles.analyticsIcon}>📊</Text>
          <View style={styles.analyticsContent}>
            <Text style={styles.analyticsTitle}>View My Analytics</Text>
            <Text style={styles.analyticsSubtext}>See detailed performance stats</Text>
          </View>
          <Text style={styles.analyticsArrow}>›</Text>
        </TouchableOpacity>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Games</Text>
          {stats.recent_games.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>No games played yet</Text>
              <TouchableOpacity
                style={styles.playNowButton}
                onPress={() => router.push('/game')}
              >
                <Text style={styles.playNowText}>Play Now</Text>
              </TouchableOpacity>
            </View>
          ) : (
            stats.recent_games.map((game, index) => (
              <View key={index} style={styles.gameCard}>
                <View style={styles.gameInfo}>
                  <Text style={styles.gameScore}>{game.score} points</Text>
                  <Text style={styles.gameDetails}>
                    {game.problems_solved} problems • Level {game.difficulty_reached}
                  </Text>
                </View>
                <Text style={styles.gameDate}>
                  {new Date(game.timestamp).toLocaleDateString()}
                </Text>
              </View>
            ))
          )}
        </View>

        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutButtonText}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Footer Navigation */}
      <View style={styles.footer}>
        <TouchableOpacity style={styles.footerTab} onPress={() => router.push('/home')}>
          <Text style={styles.footerIcon}>🏠</Text>
          <Text style={styles.footerText}>Home</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.footerTab} onPress={() => router.push('/game')}>
          <Text style={styles.footerIcon}>🎮</Text>
          <Text style={styles.footerText}>Games</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.footerTab} onPress={() => {}}>
          <Text style={styles.footerIconActive}>👤</Text>
          <Text style={styles.footerTextActive}>Profile</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.background,
  },
  scrollContent: {
    paddingBottom: theme.spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.md,
    backgroundColor: theme.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.borderLight,
  },
  backButton: {
    padding: theme.spacing.sm,
  },
  backButtonText: {
    fontSize: theme.fontSize.base,
    color: theme.primary,
    fontWeight: theme.fontWeight.semibold,
  },
  title: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.bold,
    color: theme.textPrimary,
  },
  profileHeader: {
    alignItems: 'center',
    padding: theme.spacing.xl,
    backgroundColor: theme.surface,
  },
  avatar: {
    fontSize: 64,
    marginBottom: theme.spacing.md,
  },
  username: {
    fontSize: 28,
    fontWeight: theme.fontWeight.bold,
    color: theme.textPrimary,
    marginBottom: theme.spacing.sm,
  },
  rankBadge: {
    backgroundColor: theme.primary,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.full,
  },
  rankText: {
    color: theme.textOnPrimary,
    fontWeight: theme.fontWeight.semibold,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: theme.surface,
    padding: theme.spacing.lg,
    borderRadius: theme.radius.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.borderLight,
    ...theme.shadow.sm,
  },
  statIcon: {
    fontSize: 32,
    marginBottom: theme.spacing.sm,
  },
  statValue: {
    fontSize: theme.fontSize.xxl,
    fontWeight: theme.fontWeight.bold,
    color: theme.primary,
    marginBottom: theme.spacing.xs,
  },
  statLabel: {
    fontSize: theme.fontSize.xs,
    color: theme.textSecondary,
  },
  section: {
    padding: theme.spacing.md,
  },
  sectionTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.textPrimary,
    marginBottom: theme.spacing.sm,
  },
  emptyState: {
    backgroundColor: theme.surface,
    padding: theme.spacing.xl,
    borderRadius: theme.radius.md,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: theme.fontSize.base,
    color: theme.textSecondary,
    marginBottom: theme.spacing.md,
  },
  playNowButton: {
    backgroundColor: theme.primary,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
  },
  playNowText: {
    color: theme.textOnPrimary,
    fontWeight: theme.fontWeight.semibold,
  },
  gameCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: theme.surface,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginBottom: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.borderLight,
  },
  gameInfo: {
    flex: 1,
  },
  gameScore: {
    fontSize: theme.fontSize.base,
    fontWeight: theme.fontWeight.semibold,
    color: theme.textPrimary,
    marginBottom: theme.spacing.xs,
  },
  gameDetails: {
    fontSize: theme.fontSize.xs,
    color: theme.textSecondary,
  },
  gameDate: {
    fontSize: theme.fontSize.xs,
    color: theme.textTertiary,
  },
  analyticsButton: {
    backgroundColor: theme.primaryLight,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.primary,
    ...theme.shadow.sm,
  },
  analyticsIcon: {
    fontSize: 32,
    marginRight: theme.spacing.md,
  },
  analyticsContent: {
    flex: 1,
  },
  analyticsTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.primary,
    marginBottom: 2,
  },
  analyticsSubtext: {
    fontSize: theme.fontSize.xs,
    color: theme.textSecondary,
  },
  analyticsArrow: {
    fontSize: 32,
    color: theme.primary,
    fontWeight: theme.fontWeight.bold,
  },
  logoutButton: {
    margin: theme.spacing.md,
    backgroundColor: theme.dangerLight,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    alignItems: 'center',
  },
  logoutButtonText: {
    color: theme.danger,
    fontSize: theme.fontSize.base,
    fontWeight: theme.fontWeight.semibold,
  },
  footer: {
    flexDirection: 'row',
    backgroundColor: theme.surface,
    borderTopWidth: 1,
    borderTopColor: theme.borderLight,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    ...theme.shadow.md,
  },
  footerTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
  },
  footerIcon: {
    fontSize: 24,
    marginBottom: 2,
    opacity: 0.6,
  },
  footerIconActive: {
    fontSize: 24,
    marginBottom: 2,
  },
  footerText: {
    fontSize: theme.fontSize.xs,
    color: theme.textSecondary,
    fontWeight: theme.fontWeight.medium,
  },
  footerTextActive: {
    fontSize: theme.fontSize.xs,
    color: theme.primary,
    fontWeight: theme.fontWeight.bold,
  },
});