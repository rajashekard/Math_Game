import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import Footer from '../components/Footer';

const API_URL = process.env.EXPO_PUBLIC_API_URL || Constants.expoConfig?.extra?.apiUrl || '';

const CATEGORY_INFO = {
  arithmetic: {
    title: 'Arithmetic Basics',
    icon: '➕',
    color: '#3b82f6',
    description: 'Master addition, subtraction, multiplication, and division',
  },
  fractions: {
    title: 'Fractions & Decimals',
    icon: '½',
    color: '#8b5cf6',
    description: 'Understand parts of a whole and decimal numbers',
  },
  percentages: {
    title: 'Percentages & Ratios',
    icon: '%',
    color: '#ec4899',
    description: 'Learn to work with percentages and proportions',
  },
  algebra: {
    title: 'Algebra Fundamentals',
    icon: 'x',
    color: '#10b981',
    description: 'Introduction to variables and solving equations',
  },
};

export default function MathSchoolScreen() {
  const router = useRouter();
  const [lessons, setLessons] = useState({});
  const [progress, setProgress] = useState({});
  const [loading, setLoading] = useState(true);
  const [username, setUsername] = useState('');

  useEffect(() => {
    loadLessons();
  }, []);

  const loadLessons = async () => {
    try {
      const savedUsername = await AsyncStorage.getItem('username');
      if (!savedUsername) {
        router.replace('/');
        return;
      }
      setUsername(savedUsername);

      // Load lessons
      const lessonsResponse = await fetch(`${API_URL}/api/lessons`);
      if (lessonsResponse.ok) {
        const lessonsData = await lessonsResponse.json();
        setLessons(lessonsData.lessons);
      }

      // Load progress
      const progressResponse = await fetch(`${API_URL}/api/lessons/progress/${savedUsername}`);
      if (progressResponse.ok) {
        const progressData = await progressResponse.json();
        setProgress(progressData.progress);
      }
    } catch (error) {
      console.error('Error loading lessons:', error);
    } finally {
      setLoading(false);
    }
  };

  const getDifficultyColor = (difficulty) => {
    switch (difficulty) {
      case 'beginner':
        return '#10b981';
      case 'intermediate':
        return '#f59e0b';
      case 'advanced':
        return '#ef4444';
      default:
        return '#6b7280';
    }
  };

  const getCategoryProgress = (category) => {
    if (!lessons[category]) return 0;
    const categoryLessons = lessons[category];
    const completed = categoryLessons.filter(
      (lesson) => progress[lesson.id]?.completed
    ).length;
    return Math.round((completed / categoryLessons.length) * 100);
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
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Math School</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.intro}>
          <Text style={styles.introIcon}>📚</Text>
          <Text style={styles.introTitle}>Learn at Your Own Pace</Text>
          <Text style={styles.introText}>
            Master math fundamentals with interactive lessons and practice problems
          </Text>
        </View>

        {Object.keys(CATEGORY_INFO).map((category) => {
          const categoryLessons = lessons[category] || [];
          if (categoryLessons.length === 0) return null;

          const info = CATEGORY_INFO[category];
          const progressPercent = getCategoryProgress(category);

          return (
            <View key={category} style={styles.categorySection}>
              <View style={[styles.categoryHeader, { borderLeftColor: info.color }]}>
                <View style={styles.categoryTitleRow}>
                  <Text style={styles.categoryIcon}>{info.icon}</Text>
                  <View style={styles.categoryTitleContainer}>
                    <Text style={styles.categoryTitle}>{info.title}</Text>
                    <Text style={styles.categoryDescription}>{info.description}</Text>
                  </View>
                </View>
                <View style={styles.progressContainer}>
                  <Text style={styles.progressText}>{progressPercent}%</Text>
                  <View style={styles.progressBar}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${progressPercent}%`, backgroundColor: info.color },
                      ]}
                    />
                  </View>
                </View>
              </View>

              {categoryLessons.map((lesson, index) => {
                const isCompleted = progress[lesson.id]?.completed;
                const score = progress[lesson.id]?.score || 0;

                return (
                  <TouchableOpacity
                    key={lesson.id}
                    style={styles.lessonCard}
                    onPress={() => router.push(`/lesson-detail?id=${lesson.id}`)}
                  >
                    <View style={styles.lessonNumberContainer}>
                      <Text style={styles.lessonNumber}>{lesson.order}</Text>
                    </View>
                    <View style={styles.lessonInfo}>
                      <Text style={styles.lessonTitle}>{lesson.title}</Text>
                      <Text style={styles.lessonDescription}>{lesson.description}</Text>
                      <View style={styles.lessonMeta}>
                        <View style={styles.metaItem}>
                          <Text style={styles.metaIcon}>⏱</Text>
                          <Text style={styles.metaText}>{lesson.duration}</Text>
                        </View>
                        <View
                          style={[
                            styles.difficultyBadge,
                            { backgroundColor: getDifficultyColor(lesson.difficulty) },
                          ]}
                        >
                          <Text style={styles.difficultyText}>{lesson.difficulty}</Text>
                        </View>
                      </View>
                    </View>
                    {isCompleted && (
                      <View style={styles.completedBadge}>
                        <Text style={styles.completedIcon}>✓</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          );
        })}
      </ScrollView>
      <Footer activeTab="home" />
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
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  intro: {
    backgroundColor: '#fff',
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  introIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  introTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 8,
  },
  introText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  categorySection: {
    marginBottom: 24,
  },
  categoryHeader: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderLeftWidth: 4,
  },
  categoryTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  categoryIcon: {
    fontSize: 32,
    marginRight: 12,
  },
  categoryTitleContainer: {
    flex: 1,
  },
  categoryTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 4,
  },
  categoryDescription: {
    fontSize: 12,
    color: '#6b7280',
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6366f1',
    width: 40,
  },
  progressBar: {
    flex: 1,
    height: 8,
    backgroundColor: '#e5e7eb',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  lessonCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  lessonNumberContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#6366f1',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  lessonNumber: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  lessonInfo: {
    flex: 1,
  },
  lessonTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  lessonDescription: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 8,
  },
  lessonMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaIcon: {
    fontSize: 12,
  },
  metaText: {
    fontSize: 12,
    color: '#6b7280',
  },
  difficultyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  difficultyText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  completedBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#10b981',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  completedIcon: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
