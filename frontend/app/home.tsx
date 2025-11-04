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

      // Fetch user stats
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
        <ActivityIndicator size="large" color="#6366f1" />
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
    backgroundColor: '#f9fafb',
  },
  scrollContent: {
    paddingBottom: 24,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  welcomeText: {
    fontSize: 14,
    color: '#6b7280',
  },
  username: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  logoutButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#fee2e2',
  },
  logoutText: {
    color: '#dc2626',
    fontWeight: '600',
  },
  statsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 16,
    gap: 12,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  statValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#6366f1',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#6b7280',
  },
  mainContent: {
    flex: 1,
    padding: 24,
    gap: 16,
  },
  playButton: {
    backgroundColor: '#6366f1',
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#6366f1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  playButtonIcon: {
    fontSize: 48,
    marginBottom: 8,
  },
  playButtonText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  playButtonSubtext: {
    fontSize: 14,
    color: '#e0e7ff',
  },
  multiplayerButton: {
    backgroundColor: '#ec4899',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#ec4899',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  multiplayerButtonIcon: {
    fontSize: 36,
    marginBottom: 6,
  },
  multiplayerButtonText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 2,
  },
  multiplayerButtonSubtext: {
    fontSize: 13,
    color: '#fce7f3',
  },
  mathSchoolButton: {
    backgroundColor: '#10b981',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  mathSchoolButtonIcon: {
    fontSize: 36,
    marginBottom: 6,
  },
  mathSchoolButtonText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 2,
  },
  mathSchoolButtonSubtext: {
    fontSize: 13,
    color: '#d1fae5',
  },
  menuButtons: {
    flexDirection: 'row',
    gap: 16,
    flexWrap: 'wrap',
  },
  menuButton: {
    flex: 1,
    minWidth: '28%',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  menuButtonIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  menuButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
});