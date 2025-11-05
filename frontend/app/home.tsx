import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import theme from '../theme';

const API_URL = process.env.EXPO_PUBLIC_API_URL || Constants.expoConfig?.extra?.apiUrl || '';

export default function HomeScreen() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(true);
  const [dailyStatus, setDailyStatus] = useState<any>(null);

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    try {
      const savedUsername = await AsyncStorage.getItem('username');
      if (!savedUsername) {
        router.replace('/');
        return;
      }
      setUsername(savedUsername);
      loadDailyStatus(savedUsername);
    } catch (error) {
      console.error('Error loading user data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadDailyStatus = async (user: string) => {
    try {
      const response = await fetch(`${API_URL}/api/daily-challenge/status/${user}`);
      if (response.ok) {
        const data = await response.json();
        setDailyStatus(data);
      }
    } catch (error) {
      console.error('Error loading daily status:', error);
    }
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
      {/* Header with Logo */}
      <View style={styles.header}>
        <View style={styles.logoPlaceholder}>
          <Text style={styles.logoIcon}>🧮</Text>
        </View>
        <View style={styles.headerTextContainer}>
          <Text style={styles.appName}>Math Master</Text>
          <Text style={styles.tagline}>Learn • Play • Achieve</Text>
        </View>
      </View>
      
      <ScrollView contentContainerStyle={styles.scrollContent}>

      <View style={styles.mainContent}>
        {/* Daily Challenge Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🌟 Today's Challenge</Text>
          <TouchableOpacity
            style={[styles.dailyChallengeCard, dailyStatus?.completed_today && styles.dailyChallengeCompleted]}
            onPress={() => router.push('/daily-challenge')}
          >
            <View style={styles.dailyChallengeHeader}>
              <View>
                <Text style={styles.dailyChallengeTitle}>
                  {dailyStatus?.completed_today ? '✅ Daily Challenge' : '🏅 Daily Challenge'}
                </Text>
                <Text style={styles.dailyChallengeSubtext}>10 problems • 5 min • 1.5x bonus</Text>
              </View>
              <View style={styles.streakBadge}>
                <Text style={styles.streakIcon}>🔥</Text>
                <Text style={styles.streakText}>{dailyStatus?.streak || 0}</Text>
              </View>
            </View>
            <Text style={styles.dailyChallengeDescription}>
              {dailyStatus?.completed_today 
                ? `Completed! Score: ${dailyStatus.today_score} • Next in ${dailyStatus.next_challenge_in}`
                : 'Complete today\'s challenge to earn bonus points and build your streak!'}
            </Text>
            {dailyStatus?.badges && dailyStatus.badges.length > 0 && (
              <View style={styles.badgesRow}>
                {dailyStatus.badges.slice(0, 3).map((badge: any, idx: number) => (
                  <Text key={idx} style={styles.badgeIcon}>{badge.icon}</Text>
                ))}
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Game Modes Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🎮 Game Modes</Text>
          
          <TouchableOpacity
            style={styles.playButton}
            onPress={() => router.push('/game')}
          >
            <Text style={styles.playButtonIcon}>🎯</Text>
            <Text style={styles.playButtonText}>Start Game</Text>
            <Text style={styles.playButtonSubtext}>Solve unlimited problems</Text>
          </TouchableOpacity>

          <View style={styles.gameModesSpacer} />

          <TouchableOpacity
            style={styles.multiplayerButton}
            onPress={() => router.push('/multiplayer')}
          >
            <Text style={styles.multiplayerButtonIcon}>⚔️</Text>
            <Text style={styles.multiplayerButtonText}>Multiplayer Battle</Text>
            <Text style={styles.multiplayerButtonSubtext}>Challenge other players</Text>
          </TouchableOpacity>
        </View>

        {/* Learn Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📚 Learn & Improve</Text>
          
          <TouchableOpacity
            style={styles.mathSchoolButton}
            onPress={() => router.push('/math-school')}
          >
            <Text style={styles.mathSchoolButtonIcon}>📖</Text>
            <Text style={styles.mathSchoolButtonText}>Math School</Text>
            <Text style={styles.mathSchoolButtonSubtext}>Interactive lessons & practice</Text>
          </TouchableOpacity>
        </View>

        {/* Stats & Progress Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📊 Stats & Progress</Text>
          
          <View style={styles.menuButtons}>
            {/* Goals feature commented out - keeping code for future use
            <TouchableOpacity
              style={styles.menuButton}
              onPress={() => router.push('/goals')}
            >
              <Text style={styles.menuButtonIcon}>🎯</Text>
              <Text style={styles.menuButtonText}>Goals</Text>
            </TouchableOpacity>
            */}

            <TouchableOpacity
              style={styles.menuButton}
              onPress={() => router.push('/leaderboard')}
            >
              <Text style={styles.menuButtonIcon}>🏆</Text>
              <Text style={styles.menuButtonText}>Global Leaderboard</Text>
              <Text style={styles.menuButtonSubtext}>All games ranking</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuButton}
              onPress={() => router.push('/analytics')}
            >
              <Text style={styles.menuButtonIcon}>📊</Text>
              <Text style={styles.menuButtonText}>My Analytics</Text>
              <Text style={styles.menuButtonSubtext}>Performance stats</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
      </ScrollView>

      {/* Footer Navigation */}
      <View style={styles.footer}>
        <TouchableOpacity style={styles.footerTab} onPress={() => {}}>
          <Text style={styles.footerIconActive}>🏠</Text>
          <Text style={styles.footerTextActive}>Home</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.footerTab} onPress={() => router.push('/game')}>
          <Text style={styles.footerIcon}>🎮</Text>
          <Text style={styles.footerText}>Games</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.footerTab} onPress={() => router.push('/profile')}>
          <Text style={styles.footerIcon}>👤</Text>
          <Text style={styles.footerText}>Profile</Text>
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
  scrollContent: {
    paddingBottom: theme.spacing.lg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.lg,
    backgroundColor: theme.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.borderLight,
    gap: theme.spacing.md,
  },
  headerTextContainer: {
    flex: 1,
  },
  logoPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: theme.radius.full,
    backgroundColor: theme.backgroundSecondary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: theme.primary,
  },
  logoIcon: {
    fontSize: 28,
  },
  appName: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.bold,
    color: theme.primary,
    letterSpacing: 0.5,
  },
  tagline: {
    fontSize: theme.fontSize.xs,
    color: theme.textSecondary,
    fontWeight: theme.fontWeight.medium,
  },
  section: {
    marginBottom: theme.spacing.xl,
  },
  sectionTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.textPrimary,
    marginBottom: theme.spacing.md,
    paddingHorizontal: theme.spacing.sm,
  },
  mainContent: {
    flex: 1,
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  playButton: {
    backgroundColor: theme.singlePlayer,
    borderRadius: theme.radius.xl,
    padding: theme.spacing.xl,
    alignItems: 'center',
    ...theme.shadow.lg,
  },
  playButtonIcon: {
    fontSize: 48,
    marginBottom: theme.spacing.sm,
  },
  playButtonText: {
    fontSize: theme.fontSize.xxl,
    fontWeight: theme.fontWeight.bold,
    color: theme.textOnPrimary,
    marginBottom: theme.spacing.xs,
  },
  playButtonSubtext: {
    fontSize: theme.fontSize.sm,
    color: '#e0e7ff',
  },
  multiplayerButton: {
    backgroundColor: theme.multiplayer,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    alignItems: 'center',
    ...theme.shadow.md,
  },
  multiplayerButtonIcon: {
    fontSize: 36,
    marginBottom: theme.spacing.xs,
  },
  multiplayerButtonText: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.bold,
    color: theme.textOnPrimary,
    marginBottom: 2,
  },
  multiplayerButtonSubtext: {
    fontSize: theme.fontSize.xs,
    color: '#fce7f3',
  },
  mathSchoolButton: {
    backgroundColor: theme.mathSchool,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    alignItems: 'center',
    ...theme.shadow.md,
  },
  mathSchoolButtonIcon: {
    fontSize: 36,
    marginBottom: theme.spacing.xs,
  },
  mathSchoolButtonText: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.bold,
    color: theme.textOnPrimary,
    marginBottom: 2,
  },
  mathSchoolButtonSubtext: {
    fontSize: theme.fontSize.xs,
    color: '#d1fae5',
  },
  menuButtons: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    flexWrap: 'wrap',
  },
  menuButton: {
    flex: 1,
    minWidth: '28%',
    backgroundColor: theme.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.borderLight,
    ...theme.shadow.sm,
  },
  menuButtonIcon: {
    fontSize: 32,
    marginBottom: theme.spacing.sm,
  },
  menuButtonText: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.semibold,
    color: theme.textPrimary,
    marginBottom: 2,
  },
  menuButtonSubtext: {
    fontSize: theme.fontSize.xs,
    color: theme.textSecondary,
    textAlign: 'center',
  },
  gameModesSpacer: {
    height: theme.spacing.md,
  },
  dailyChallengeCard: {
    backgroundColor: '#FEF3C7',
    borderRadius: theme.radius.xl,
    padding: theme.spacing.lg,
    borderWidth: 2,
    borderColor: '#FBBF24',
    ...theme.shadow.md,
  },
  dailyChallengeCompleted: {
    backgroundColor: '#D1FAE5',
    borderColor: '#10B981',
  },
  dailyChallengeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  dailyChallengeTitle: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.bold,
    color: '#92400E',
    marginBottom: 2,
  },
  dailyChallengeSubtext: {
    fontSize: theme.fontSize.xs,
    color: '#78350F',
  },
  dailyChallengeDescription: {
    fontSize: theme.fontSize.sm,
    color: '#78350F',
    lineHeight: 20,
  },
  streakBadge: {
    backgroundColor: '#FFF',
    borderRadius: theme.radius.full,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    ...theme.shadow.sm,
  },
  streakIcon: {
    fontSize: 20,
  },
  streakText: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: '#92400E',
  },
  badgesRow: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
    marginTop: theme.spacing.sm,
  },
  badgeIcon: {
    fontSize: 24,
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