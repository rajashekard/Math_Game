import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import theme from '../theme';
import Footer from '../components/Footer';

const API_URL = process.env.EXPO_PUBLIC_API_URL || Constants.expoConfig?.extra?.apiUrl || '';

export default function AnalyticsScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState(null);

  useEffect(() => {
    loadAnalytics();
  }, []);

  const loadAnalytics = async () => {
    try {
      const username = await AsyncStorage.getItem('username');
      if (!username) {
        router.replace('/');
        return;
      }

      const response = await fetch(`${API_URL}/api/analytics/${username}`);
      if (response.ok) {
        const data = await response.json();
        setAnalytics(data);
      }
    } catch (error) {
      console.error('Error loading analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  const getAccuracyColor = (accuracy) => {
    if (accuracy >= 80) return theme.success;
    if (accuracy >= 60) return theme.warning;
    return theme.error;
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  if (!analytics || analytics.overall.total_problems === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backButtonText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Analytics</Text>
          <View style={{ width: 60 }} />
        </View>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📊</Text>
          <Text style={styles.emptyText}>No data yet!</Text>
          <Text style={styles.emptySubtext}>Play some games to see your analytics</Text>
        </View>
        <Footer activeTab="profile" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backButtonText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Analytics</Text>
          <TouchableOpacity onPress={loadAnalytics} style={styles.refreshButton}>
            <Text style={styles.refreshIcon}>🔄</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Overall Performance</Text>
          <View style={styles.overallCard}>
            <View style={styles.overallStat}>
              <Text style={styles.overallValue}>{analytics.overall.accuracy}%</Text>
              <Text style={styles.overallLabel}>Accuracy</Text>
            </View>
            <View style={styles.overallStat}>
              <Text style={styles.overallValue}>{analytics.overall.total_problems}</Text>
              <Text style={styles.overallLabel}>Problems</Text>
            </View>
            <View style={styles.overallStat}>
              <Text style={styles.overallValue}>{analytics.overall.avg_time}s</Text>
              <Text style={styles.overallLabel}>Avg Time</Text>
            </View>
          </View>
        </View>

        {analytics.weakest_areas.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>⚠️ Areas to Improve</Text>
            {analytics.weakest_areas.map((area, index) => (
              <View key={index} style={styles.weaknessCard}>
                <View style={styles.weaknessInfo}>
                  <Text style={styles.weaknessTopic}>{area.topic}</Text>
                  <Text style={styles.weaknessAccuracy}>{area.accuracy}% accuracy</Text>
                </View>
                <View style={styles.weaknessBar}>
                  <View
                    style={[
                      styles.weaknessProgress,
                      {
                        width: `${area.accuracy}%`,
                        backgroundColor: getAccuracyColor(area.accuracy),
                      },
                    ]}
                  />
                </View>
              </View>
            ))}
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Performance by Topic</Text>
          {Object.entries(analytics.by_topic).map(([topic, stats]) => (
            <View key={topic} style={styles.topicCard}>
              <View style={styles.topicHeader}>
                <Text style={styles.topicName}>{topic}</Text>
                <Text style={[styles.topicAccuracy, { color: getAccuracyColor(stats.accuracy) }]}>
                  {stats.accuracy}%
                </Text>
              </View>
              <View style={styles.topicStats}>
                <Text style={styles.topicStat}>✓ {stats.correct}/{stats.total_attempted} correct</Text>
                <Text style={styles.topicStat}>⏱ {stats.avg_time}s avg</Text>
              </View>
              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${stats.accuracy}%`,
                      backgroundColor: getAccuracyColor(stats.accuracy),
                    },
                  ]}
                />
              </View>
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Performance by Difficulty</Text>
          {Object.entries(analytics.by_difficulty).map(([level, stats]) => (
            <View key={level} style={styles.difficultyCard}>
              <View style={styles.difficultyHeader}>
                <Text style={styles.difficultyLevel}>Level {level.replace('level_', '')}</Text>
                <Text style={[styles.difficultyAccuracy, { color: getAccuracyColor(stats.accuracy) }]}>
                  {stats.accuracy}%
                </Text>
              </View>
              <Text style={styles.difficultyStats}>
                {stats.correct} correct out of {stats.total_attempted}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
      <Footer activeTab="profile" />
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
  refreshButton: {
    padding: theme.spacing.sm,
  },
  refreshIcon: {
    fontSize: 20,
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
  overallCard: {
    flexDirection: 'row',
    backgroundColor: theme.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    justifyContent: 'space-around',
    borderWidth: 1,
    borderColor: theme.borderLight,
    ...theme.shadow.sm,
  },
  overallStat: {
    alignItems: 'center',
  },
  overallValue: {
    fontSize: 28,
    fontWeight: theme.fontWeight.bold,
    color: theme.primary,
    marginBottom: theme.spacing.xs,
  },
  overallLabel: {
    fontSize: theme.fontSize.xs,
    color: theme.textSecondary,
  },
  weaknessCard: {
    backgroundColor: theme.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.borderLight,
  },
  weaknessInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  weaknessTopic: {
    fontSize: theme.fontSize.base,
    fontWeight: theme.fontWeight.semibold,
    color: theme.textPrimary,
    textTransform: 'capitalize',
  },
  weaknessAccuracy: {
    fontSize: theme.fontSize.sm,
    color: theme.textSecondary,
  },
  weaknessBar: {
    height: 8,
    backgroundColor: theme.borderLight,
    borderRadius: theme.radius.xs,
    overflow: 'hidden',
  },
  weaknessProgress: {
    height: '100%',
  },
  topicCard: {
    backgroundColor: theme.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.borderLight,
  },
  topicHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  topicName: {
    fontSize: theme.fontSize.base,
    fontWeight: theme.fontWeight.semibold,
    color: theme.textPrimary,
    textTransform: 'capitalize',
  },
  topicAccuracy: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
  },
  topicStats: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  topicStat: {
    fontSize: theme.fontSize.xs,
    color: theme.textSecondary,
  },
  progressBar: {
    height: 6,
    backgroundColor: theme.borderLight,
    borderRadius: theme.radius.xs,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  difficultyCard: {
    backgroundColor: theme.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.borderLight,
  },
  difficultyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.xs,
  },
  difficultyLevel: {
    fontSize: theme.fontSize.base,
    fontWeight: theme.fontWeight.semibold,
    color: theme.textPrimary,
  },
  difficultyAccuracy: {
    fontSize: theme.fontSize.base,
    fontWeight: theme.fontWeight.bold,
  },
  difficultyStats: {
    fontSize: theme.fontSize.xs,
    color: theme.textSecondary,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.lg,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: theme.spacing.md,
  },
  emptyText: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.bold,
    color: theme.textPrimary,
    marginBottom: theme.spacing.sm,
  },
  emptySubtext: {
    fontSize: theme.fontSize.sm,
    color: theme.textSecondary,
    textAlign: 'center',
  },
});