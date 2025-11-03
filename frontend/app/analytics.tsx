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
    if (accuracy >= 80) return '#10b981';
    if (accuracy >= 60) return '#f59e0b';
    return '#ef4444';
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6366f1" />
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

        {/* Overall Stats */}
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

        {/* Weakest Areas */}
        {analytics.weakest_areas.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>⚠️ Areas to Improve</Text>
            {analytics.weakest_areas.map((area, index) => (
              <View key={index} style={styles.weaknessCard}>
                <View style={styles.weaknessInfo}>
                  <Text style={styles.weaknessTopic}>{area.topic}</Text>
                  <Text style={styles.weaknessAccuracy}>
                    {area.accuracy}% accuracy
                  </Text>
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

        {/* Performance by Topic */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Performance by Topic</Text>
          {Object.entries(analytics.by_topic).map(([topic, stats]) => (
            <View key={topic} style={styles.topicCard}>
              <View style={styles.topicHeader}>
                <Text style={styles.topicName}>{topic}</Text>
                <Text
                  style={[
                    styles.topicAccuracy,
                    { color: getAccuracyColor(stats.accuracy) },
                  ]}
                >
                  {stats.accuracy}%
                </Text>
              </View>
              <View style={styles.topicStats}>
                <Text style={styles.topicStat}>
                  ✓ {stats.correct}/{stats.total_attempted} correct
                </Text>
                <Text style={styles.topicStat}>
                  ⏱ {stats.avg_time}s avg
                </Text>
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

        {/* Performance by Difficulty */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Performance by Difficulty</Text>
          {Object.entries(analytics.by_difficulty).map(([level, stats]) => (
            <View key={level} style={styles.difficultyCard}>
              <View style={styles.difficultyHeader}>
                <Text style={styles.difficultyLevel}>
                  Level {level.replace('level_', '')}
                </Text>
                <Text
                  style={[
                    styles.difficultyAccuracy,
                    { color: getAccuracyColor(stats.accuracy) },
                  ]}
                >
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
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
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  backButton: {
    padding: 8,
  },
  backButtonText: {
    fontSize: 16,
    color: '#6366f1',
    fontWeight: '600',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  refreshButton: {
    padding: 8,
  },
  refreshIcon: {
    fontSize: 20,
  },
  section: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 12,
  },
  overallCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    justifyContent: 'space-around',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  overallStat: {
    alignItems: 'center',
  },
  overallValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#6366f1',
    marginBottom: 4,
  },
  overallLabel: {
    fontSize: 12,
    color: '#6b7280',
  },
  weaknessCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  weaknessInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  weaknessTopic: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    textTransform: 'capitalize',
  },
  weaknessAccuracy: {
    fontSize: 14,
    color: '#6b7280',
  },
  weaknessBar: {
    height: 8,
    backgroundColor: '#e5e7eb',
    borderRadius: 4,
    overflow: 'hidden',
  },
  weaknessProgress: {
    height: '100%',
  },
  topicCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  topicHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  topicName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    textTransform: 'capitalize',
  },
  topicAccuracy: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  topicStats: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 12,
  },
  topicStat: {
    fontSize: 12,
    color: '#6b7280',
  },
  progressBar: {
    height: 6,
    backgroundColor: '#e5e7eb',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  difficultyCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  difficultyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  difficultyLevel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  difficultyAccuracy: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  difficultyStats: {
    fontSize: 12,
    color: '#6b7280',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
  },
});
