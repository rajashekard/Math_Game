import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  ActivityIndicator,
  TextInput,
  Alert,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const API_URL = process.env.EXPO_PUBLIC_API_URL || Constants.expoConfig?.extra?.apiUrl || '';

export default function LessonDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const lessonId = params.id as string;

  const [username, setUsername] = useState('');
  const [lesson, setLesson] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showPractice, setShowPractice] = useState(false);
  const [currentProblemIndex, setCurrentProblemIndex] = useState(0);
  const [userAnswer, setUserAnswer] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [score, setScore] = useState(0);
  const [answers, setAnswers] = useState([]);

  useEffect(() => {
    loadLesson();
  }, []);

  const loadLesson = async () => {
    try {
      const savedUsername = await AsyncStorage.getItem('username');
      if (!savedUsername) {
        router.replace('/');
        return;
      }
      setUsername(savedUsername);

      const response = await fetch(`${API_URL}/api/lessons/${lessonId}`);
      if (response.ok) {
        const data = await response.json();
        setLesson(data);
      }
    } catch (error) {
      console.error('Error loading lesson:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleStartPractice = () => {
    setShowPractice(true);
    setCurrentProblemIndex(0);
    setScore(0);
    setAnswers([]);
    setUserAnswer('');
    setShowHint(false);
  };

  const handleSubmitAnswer = () => {
    if (!userAnswer.trim()) {
      Alert.alert('Error', 'Please enter an answer');
      return;
    }

    const currentProblem = lesson.practice_problems[currentProblemIndex];
    const correct = userAnswer.trim().toLowerCase() === currentProblem.answer.toLowerCase();

    setAnswers([...answers, { correct, userAnswer: userAnswer.trim() }]);

    if (correct) {
      setScore(score + 1);
      Alert.alert('Correct! ✓', 'Well done!');
    } else {
      Alert.alert(
        'Incorrect',
        `The correct answer is: ${currentProblem.answer}\n\n${currentProblem.hint}`
      );
    }

    // Move to next problem or finish
    if (currentProblemIndex < lesson.practice_problems.length - 1) {
      setCurrentProblemIndex(currentProblemIndex + 1);
      setUserAnswer('');
      setShowHint(false);
    } else {
      // Practice complete
      finishPractice();
    }
  };

  const finishPractice = async () => {
    const finalScore = score + (userAnswer.trim().toLowerCase() === lesson.practice_problems[currentProblemIndex].answer.toLowerCase() ? 1 : 0);
    const totalProblems = lesson.practice_problems.length;
    const percentage = Math.round((finalScore / totalProblems) * 100);

    Alert.alert(
      'Practice Complete!',
      `You scored ${finalScore}/${totalProblems} (${percentage}%)\n\nGreat work!`,
      [
        {
          text: 'OK',
          onPress: async () => {
            // Mark lesson as completed if score > 60%
            if (percentage >= 60) {
              try {
                await fetch(`${API_URL}/api/lessons/progress`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    username,
                    lesson_id: lessonId,
                    completed: true,
                    score: percentage,
                  }),
                });
              } catch (error) {
                console.error('Error saving progress:', error);
              }
            }
            setShowPractice(false);
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6366f1" />
      </View>
    );
  }

  if (!lesson) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Lesson not found</Text>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (showPractice) {
    const currentProblem = lesson.practice_problems[currentProblemIndex];

    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => {
              Alert.alert(
                'Exit Practice?',
                'Your progress will be lost',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Exit', onPress: () => setShowPractice(false) },
                ]
              );
            }}
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>← Exit</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Practice</Text>
          <Text style={styles.scoreText}>{score}/{lesson.practice_problems.length}</Text>
        </View>

        <ScrollView contentContainerStyle={styles.practiceContent}>
          <View style={styles.problemNumberBadge}>
            <Text style={styles.problemNumberText}>
              Problem {currentProblemIndex + 1} of {lesson.practice_problems.length}
            </Text>
          </View>

          <View style={styles.problemCard}>
            <Text style={styles.problemQuestion}>{currentProblem.question}</Text>
          </View>

          {showHint && (
            <View style={styles.hintCard}>
              <Text style={styles.hintLabel}>💡 Hint:</Text>
              <Text style={styles.hintText}>{currentProblem.hint}</Text>
            </View>
          )}

          <TextInput
            style={styles.answerInput}
            placeholder="Enter your answer"
            placeholderTextColor="#9ca3af"
            value={userAnswer}
            onChangeText={setUserAnswer}
            keyboardType="default"
            autoFocus
          />

          <View style={styles.practiceButtons}>
            <TouchableOpacity
              style={styles.hintButton}
              onPress={() => setShowHint(true)}
              disabled={showHint}
            >
              <Text style={styles.hintButtonText}>
                {showHint ? 'Hint Shown' : 'Show Hint'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.submitAnswerButton}
              onPress={handleSubmitAnswer}
            >
              <Text style={styles.submitAnswerButtonText}>Submit</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Lesson</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.lessonHeader}>
          <Text style={styles.lessonTitle}>{lesson.title}</Text>
          <View style={styles.lessonMeta}>
            <View style={styles.metaItem}>
              <Text style={styles.metaIcon}>⏱</Text>
              <Text style={styles.metaText}>{lesson.duration}</Text>
            </View>
            <View style={styles.difficultyBadge}>
              <Text style={styles.difficultyText}>{lesson.difficulty}</Text>
            </View>
          </View>
          <Text style={styles.lessonDescription}>{lesson.description}</Text>
        </View>

        <View style={styles.contentCard}>
          <Text style={styles.contentText}>{lesson.content}</Text>
        </View>

        <TouchableOpacity style={styles.practiceButton} onPress={handleStartPractice}>
          <Text style={styles.practiceButtonIcon}>✏️</Text>
          <Text style={styles.practiceButtonText}>Start Practice</Text>
          <Text style={styles.practiceButtonSubtext}>
            {lesson.practice_problems.length} problems
          </Text>
        </TouchableOpacity>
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  errorText: {
    fontSize: 18,
    color: '#ef4444',
    marginBottom: 16,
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
  scoreText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#10b981',
    width: 60,
    textAlign: 'right',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  lessonHeader: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  lessonTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 12,
  },
  lessonMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaIcon: {
    fontSize: 14,
  },
  metaText: {
    fontSize: 14,
    color: '#6b7280',
  },
  difficultyBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#6366f1',
  },
  difficultyText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  lessonDescription: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
  },
  contentCard: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  contentText: {
    fontSize: 15,
    color: '#374151',
    lineHeight: 24,
  },
  practiceButton: {
    backgroundColor: '#6366f1',
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
  },
  practiceButtonIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  practiceButtonText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  practiceButtonSubtext: {
    color: '#e0e7ff',
    fontSize: 14,
  },
  practiceContent: {
    padding: 24,
  },
  problemNumberBadge: {
    backgroundColor: '#6366f1',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    alignSelf: 'center',
    marginBottom: 24,
  },
  problemNumberText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  problemCard: {
    backgroundColor: '#fff',
    padding: 32,
    borderRadius: 16,
    marginBottom: 24,
    borderWidth: 2,
    borderColor: '#6366f1',
  },
  problemQuestion: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    textAlign: 'center',
  },
  hintCard: {
    backgroundColor: '#fef3c7',
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#fbbf24',
  },
  hintLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#92400e',
    marginBottom: 8,
  },
  hintText: {
    fontSize: 14,
    color: '#78350f',
    lineHeight: 20,
  },
  answerInput: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    fontSize: 18,
    borderWidth: 2,
    borderColor: '#6366f1',
    marginBottom: 24,
    textAlign: 'center',
  },
  practiceButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  hintButton: {
    flex: 1,
    backgroundColor: '#fbbf24',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  hintButtonText: {
    color: '#78350f',
    fontSize: 16,
    fontWeight: '600',
  },
  submitAnswerButton: {
    flex: 1,
    backgroundColor: '#10b981',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  submitAnswerButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
