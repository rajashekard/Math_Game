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
  const [stats, setStats] = useState({
    total_score: 0,
    highest_score: 0,
    games_played: 0,
    rank: 0,
  });
  const [loading, setLoading] = useState(true);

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

      const response = await fetch(`${API_URL}/api/user/stats/${savedUsername}`);
      if (response.ok) {
        const data = await response.json();
        setStats(data);
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await AsyncStorage.removeItem('username');
    router.replace('/');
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
      <View style={styles.header}>
        <View>
          <Text style={styles.welcomeText}>Welcome back,</Text>
          <Text style={styles.username}>{username}</Text>
        </View>
        <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>
      
      <ScrollView contentContainerStyle={styles.scrollContent}>
      <View style={styles.statsContainer}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{stats.total_score}</Text>
          <Text style={styles.statLabel}>Total Score</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{stats.highest_score}</Text>
          <Text style={styles.statLabel}>Best Score</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{stats.games_played}</Text>
          <Text style={styles.statLabel}>Games Played</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>#{stats.rank}</Text>
          <Text style={styles.statLabel}>Global Rank</Text>
        </View>
      </View>

      <View style={styles.mainContent}>
        <TouchableOpacity
          style={styles.playButton}
          onPress={() => router.push('/game')}
        >
          <Text style={styles.playButtonIcon}>🎮</Text>
          <Text style={styles.playButtonText}>Start Game</Text>
          <Text style={styles.playButtonSubtext}>Test your math skills!</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.multiplayerButton}
          onPress={() => router.push('/multiplayer')}
        >
          <Text style={styles.multiplayerButtonIcon}>⚔️</Text>
          <Text style={styles.multiplayerButtonText}>Multiplayer Battle</Text>
          <Text style={styles.multiplayerButtonSubtext}>Challenge a player!</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.mathSchoolButton}
          onPress={() => router.push('/math-school')}
        >
          <Text style={styles.mathSchoolButtonIcon}>📚</Text>
          <Text style={styles.mathSchoolButtonText}>Math School</Text>
          <Text style={styles.mathSchoolButtonSubtext}>Learn with lessons</Text>
        </TouchableOpacity>

        <View style={styles.menuButtons}>
          <TouchableOpacity
            style={styles.menuButton}
            onPress={() => router.push('/goals')}
          >
            <Text style={styles.menuButtonIcon}>🎯</Text>
            <Text style={styles.menuButtonText}>Goals</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuButton}
            onPress={() => router.push('/leaderboard')}
          >
            <Text style={styles.menuButtonIcon}>🏆</Text>
            <Text style={styles.menuButtonText}>Leaderboard</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuButton}
            onPress={() => router.push('/analytics')}
          >
            <Text style={styles.menuButtonIcon}>📊</Text>
            <Text style={styles.menuButtonText}>Analytics</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuButton}
            onPress={() => router.push('/profile')}
          >
            <Text style={styles.menuButtonIcon}>👤</Text>
            <Text style={styles.menuButtonText}>Profile</Text>
          </TouchableOpacity>
        </View>
      </View>
      </ScrollView>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.lg,
    backgroundColor: theme.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.borderLight,
  },
  welcomeText: {
    fontSize: theme.fontSize.sm,
    color: theme.textSecondary,
    fontWeight: theme.fontWeight.medium,
  },
  username: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.bold,
    color: theme.textPrimary,
  },
  logoutButton: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.dangerLight,
  },
  logoutText: {
    color: theme.danger,
    fontWeight: theme.fontWeight.semibold,
    fontSize: theme.fontSize.sm,
  },
  statsContainer: {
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
  statValue: {
    fontSize: 28,
    fontWeight: theme.fontWeight.bold,
    color: theme.primary,
    marginBottom: theme.spacing.xs,
  },
  statLabel: {
    fontSize: theme.fontSize.xs,
    color: theme.textSecondary,
    fontWeight: theme.fontWeight.medium,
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
  },
});