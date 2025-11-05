import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import Footer from '../components/Footer';
import theme from '../theme';

const API_URL = process.env.EXPO_PUBLIC_API_URL || Constants.expoConfig?.extra?.apiUrl || '';
const TIME_LIMIT = 300; // 5 minutes in seconds

export default function DailyChallengeScreen() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(true);
  const [challenge, setChallenge] = useState<any>(null);
  const [currentProblemIndex, setCurrentProblemIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [score, setScore] = useState(0);
  const [timeRemaining, setTimeRemaining] = useState(TIME_LIMIT);
  const [isStarted, setIsStarted] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [dailyStatus, setDailyStatus] = useState<any>(null);
  const [feedback, setFeedback] = useState<any>(null);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    loadData();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (isStarted && timeRemaining > 0 && !isCompleted) {
      timerRef.current = setInterval(() => {
        setTimeRemaining((prev) => {
          if (prev <= 1) {
            handleTimeUp();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isStarted, isCompleted]);

  const loadData = async () => {
    try {
      const savedUsername = await AsyncStorage.getItem('username');
      if (!savedUsername) {
        router.replace('/');
        return;
      }
      setUsername(savedUsername);
      await loadDailyStatus(savedUsername);
      await loadChallenge();
      await loadLeaderboard();
    } catch (error) {
      console.error('Error loading data:', error);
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
        if (data.completed_today) {
          setIsCompleted(true);
        }
      }
    } catch (error) {
      console.error('Error loading daily status:', error);
    }
  };

  const loadChallenge = async () => {
    try {
      const response = await fetch(`${API_URL}/api/daily-challenge/today`);
      if (response.ok) {
        const data = await response.json();
        setChallenge(data);
      }
    } catch (error) {
      console.error('Error loading challenge:', error);
    }
  };

  const loadLeaderboard = async () => {
    try {
      const response = await fetch(`${API_URL}/api/daily-challenge/leaderboard`);
      if (response.ok) {
        const data = await response.json();
        setLeaderboard(data.leaderboard || []);
      }
    } catch (error) {
      console.error('Error loading leaderboard:', error);
    }
  };

  const startChallenge = async () => {
    try {
      const response = await fetch(`${API_URL}/api/daily-challenge/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
      });

      if (response.ok) {
        setIsStarted(true);
        setTimeRemaining(TIME_LIMIT);
      } else {
        const data = await response.json();
        Alert.alert('Error', data.detail || 'Failed to start challenge');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error');
    }
  };

  const submitAnswer = async () => {
    if (!answer.trim()) {
      Alert.alert('Error', 'Please enter an answer');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/daily-challenge/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          challenge_id: challenge.challenge_id,
          problem_index: currentProblemIndex,
          answer: answer.trim(),
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setFeedback(data);
        setScore(data.total_score);
        setAnswer('');

        // Move to next problem after showing feedback
        setTimeout(() => {
          setFeedback(null);
          if (currentProblemIndex < challenge.problems.length - 1) {
            setCurrentProblemIndex(currentProblemIndex + 1);
          } else {
            completeChallenge();
          }
        }, 2000);
      }
    } catch (error) {
      Alert.alert('Error', 'Network error');
    }
  };

  const completeChallenge = async () => {
    try {
      const response = await fetch(`${API_URL}/api/daily-challenge/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          challenge_id: challenge.challenge_id,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setIsCompleted(true);
        setDailyStatus({
          ...dailyStatus,
          completed_today: true,
          streak: data.streak,
          today_score: data.final_score,
        });
        
        if (data.badges_awarded && data.badges_awarded.length > 0) {
          Alert.alert(
            'Badges Earned! 🎉',
            data.badges_awarded.map((b: any) => `${b.icon} ${b.name}`).join('\n')
          );
        }
        
        await loadLeaderboard();
      }
    } catch (error) {
      console.error('Error completing challenge:', error);
    }
  };

  const handleTimeUp = () => {
    Alert.alert('Time\'s Up!', 'Challenge time limit reached');
    completeChallenge();
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  if (!challenge) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Failed to load challenge</Text>
          <TouchableOpacity style={styles.button} onPress={() => router.back()}>
            <Text style={styles.buttonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const currentProblem = challenge.problems[currentProblemIndex];

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
              <Text style={styles.backButtonText}>← Back</Text>
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Daily Challenge</Text>
            <View style={styles.streakBadge}>
              <Text style={styles.streakIcon}>🔥</Text>
              <Text style={styles.streakText}>{dailyStatus?.streak || 0}</Text>
            </View>
          </View>

          {isCompleted || dailyStatus?.completed_today ? (
            // Completed View
            <View style={styles.completedContainer}>
              <Text style={styles.completedIcon}>🎉</Text>
              <Text style={styles.completedTitle}>Challenge Completed!</Text>
              <Text style={styles.completedScore}>Final Score: {dailyStatus?.today_score || score}</Text>
              <Text style={styles.completedStreak}>Current Streak: {dailyStatus?.streak || 0} days</Text>

              {dailyStatus?.badges && dailyStatus.badges.length > 0 && (
                <View style={styles.badgesContainer}>
                  <Text style={styles.badgesTitle}>Your Badges:</Text>
                  <View style={styles.badgesRow}>
                    {dailyStatus.badges.map((badge: any, idx: number) => (
                      <View key={idx} style={styles.badgeCard}>
                        <Text style={styles.badgeIconLarge}>{badge.icon}</Text>
                        <Text style={styles.badgeName}>{badge.name}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* Daily Leaderboard */}
              {leaderboard.length > 0 && (
                <View style={styles.leaderboardContainer}>
                  <Text style={styles.leaderboardTitle}>Today's Top Players</Text>
                  {leaderboard.slice(0, 10).map((entry, idx) => (
                    <View key={idx} style={[
                      styles.leaderboardItem,
                      entry.username === username && styles.currentUserItem
                    ]}>
                      <Text style={styles.rank}>{entry.rank}</Text>
                      <Text style={styles.leaderboardName}>{entry.username}</Text>
                      <Text style={styles.leaderboardScore}>{entry.score}</Text>
                    </View>
                  ))}
                </View>
              )}

              <TouchableOpacity style={styles.homeButton} onPress={() => router.back()}>
                <Text style={styles.homeButtonText}>Back to Home</Text>
              </TouchableOpacity>
            </View>
          ) : !isStarted ? (
            // Start Screen
            <View style={styles.startContainer}>
              <Text style={styles.startIcon}>🏅</Text>
              <Text style={styles.startTitle}>Ready for Today's Challenge?</Text>
              <View style={styles.infoCard}>
                <Text style={styles.infoItem}>📝 10 Problems</Text>
                <Text style={styles.infoItem}>⏱️ 5 Minutes</Text>
                <Text style={styles.infoItem}>✨ 1.5x Bonus Points</Text>
                <Text style={styles.infoItem}>🔥 Build Your Streak</Text>
              </View>
              <TouchableOpacity style={styles.startButton} onPress={startChallenge}>
                <Text style={styles.startButtonText}>Start Challenge</Text>
              </TouchableOpacity>
            </View>
          ) : (
            // Challenge Active
            <View style={styles.challengeContainer}>
              {/* Timer and Progress */}
              <View style={styles.statusBar}>
                <View style={styles.timerContainer}>
                  <Text style={styles.timerText}>⏱️ {formatTime(timeRemaining)}</Text>
                </View>
                <View style={styles.progressContainer}>
                  <Text style={styles.progressText}>
                    {currentProblemIndex + 1} / {challenge.problems.length}
                  </Text>
                </View>
                <View style={styles.scoreContainer}>
                  <Text style={styles.scoreText}>Score: {score}</Text>
                </View>
              </View>

              {/* Problem */}
              <View style={styles.problemCard}>
                <Text style={styles.problemType}>{currentProblem.problem_type.toUpperCase()}</Text>
                <View style={styles.difficultyBadge}>
                  <Text style={styles.difficultyText}>
                    {'⭐'.repeat(currentProblem.difficulty)}
                  </Text>
                </View>
                <Text style={styles.problemQuestion}>{currentProblem.question}</Text>
              </View>

              {/* Feedback */}
              {feedback && (
                <View style={[
                  styles.feedbackCard,
                  feedback.correct ? styles.feedbackCorrect : styles.feedbackIncorrect
                ]}>
                  <Text style={styles.feedbackIcon}>{feedback.correct ? '✅' : '❌'}</Text>
                  <Text style={styles.feedbackText}>
                    {feedback.correct ? 'Correct!' : 'Incorrect'}
                  </Text>
                  <Text style={styles.feedbackPoints}>+{feedback.points} points</Text>
                  {!feedback.correct && feedback.correct_answer && (
                    <Text style={styles.correctAnswer}>Answer: {feedback.correct_answer}</Text>
                  )}
                </View>
              )}

              {/* Answer Input */}
              <View style={styles.inputCard}>
                <Text style={styles.inputLabel}>Your Answer:</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter your answer"
                  placeholderTextColor={theme.textTertiary}
                  value={answer}
                  onChangeText={setAnswer}
                  keyboardType="numeric"
                  autoFocus
                  editable={!feedback}
                />
                <TouchableOpacity
                  style={[styles.submitButton, feedback && styles.submitButtonDisabled]}
                  onPress={submitAnswer}
                  disabled={!!feedback}
                >
                  <Text style={styles.submitButtonText}>Submit Answer</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
      <Footer activeTab="home" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    padding: theme.spacing.lg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.background,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
  },
  errorText: {
    fontSize: theme.fontSize.xl,
    color: theme.error,
    marginBottom: theme.spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
  },
  backButton: {
    padding: theme.spacing.sm,
  },
  backButtonText: {
    fontSize: theme.fontSize.md,
    color: theme.primary,
    fontWeight: theme.fontWeight.semibold,
  },
  headerTitle: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.bold,
    color: theme.textPrimary,
  },
  streakBadge: {
    backgroundColor: theme.surface,
    borderRadius: theme.radius.full,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    ...theme.shadow.sm,
  },
  streakIcon: {
    fontSize: 18,
  },
  streakText: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.bold,
    color: theme.textPrimary,
  },
  startContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
  },
  startIcon: {
    fontSize: 80,
    marginBottom: theme.spacing.lg,
  },
  startTitle: {
    fontSize: theme.fontSize.xxl,
    fontWeight: theme.fontWeight.bold,
    color: theme.textPrimary,
    textAlign: 'center',
    marginBottom: theme.spacing.xl,
  },
  infoCard: {
    backgroundColor: theme.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.xl,
    width: '100%',
    marginBottom: theme.spacing.xl,
    ...theme.shadow.md,
  },
  infoItem: {
    fontSize: theme.fontSize.lg,
    color: theme.textPrimary,
    marginBottom: theme.spacing.md,
    fontWeight: theme.fontWeight.medium,
  },
  startButton: {
    backgroundColor: theme.primary,
    borderRadius: theme.radius.xl,
    padding: theme.spacing.lg,
    width: '100%',
    ...theme.shadow.lg,
  },
  startButtonText: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.bold,
    color: theme.textOnPrimary,
    textAlign: 'center',
  },
  challengeContainer: {
    flex: 1,
  },
  statusBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  timerContainer: {
    flex: 1,
    backgroundColor: '#FEF3C7',
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    alignItems: 'center',
  },
  timerText: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.bold,
    color: '#92400E',
  },
  progressContainer: {
    flex: 1,
    backgroundColor: theme.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    alignItems: 'center',
  },
  progressText: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
    color: theme.textPrimary,
  },
  scoreContainer: {
    flex: 1,
    backgroundColor: theme.primaryLight,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    alignItems: 'center',
  },
  scoreText: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.bold,
    color: theme.primary,
  },
  problemCard: {
    backgroundColor: theme.surface,
    borderRadius: theme.radius.xl,
    padding: theme.spacing.xl,
    marginBottom: theme.spacing.lg,
    ...theme.shadow.md,
  },
  problemType: {
    fontSize: theme.fontSize.xs,
    color: theme.textSecondary,
    fontWeight: theme.fontWeight.semibold,
    marginBottom: theme.spacing.xs,
  },
  difficultyBadge: {
    alignSelf: 'flex-start',
    backgroundColor: theme.backgroundSecondary,
    borderRadius: theme.radius.sm,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    marginBottom: theme.spacing.md,
  },
  difficultyText: {
    fontSize: theme.fontSize.sm,
  },
  problemQuestion: {
    fontSize: theme.fontSize.xxl,
    fontWeight: theme.fontWeight.bold,
    color: theme.textPrimary,
    textAlign: 'center',
  },
  feedbackCard: {
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
    alignItems: 'center',
    ...theme.shadow.sm,
  },
  feedbackCorrect: {
    backgroundColor: '#D1FAE5',
  },
  feedbackIncorrect: {
    backgroundColor: '#FEE2E2',
  },
  feedbackIcon: {
    fontSize: 40,
    marginBottom: theme.spacing.xs,
  },
  feedbackText: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    marginBottom: 4,
  },
  feedbackPoints: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
    color: theme.primary,
  },
  correctAnswer: {
    fontSize: theme.fontSize.sm,
    color: theme.textSecondary,
    marginTop: theme.spacing.xs,
  },
  inputCard: {
    backgroundColor: theme.surface,
    borderRadius: theme.radius.xl,
    padding: theme.spacing.xl,
    ...theme.shadow.md,
  },
  inputLabel: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
    color: theme.textPrimary,
    marginBottom: theme.spacing.sm,
  },
  input: {
    backgroundColor: theme.backgroundSecondary,
    borderRadius: theme.radius.md,
    padding: theme.spacing.lg,
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.semibold,
    color: theme.textPrimary,
    textAlign: 'center',
    marginBottom: theme.spacing.md,
  },
  submitButton: {
    backgroundColor: theme.primary,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    ...theme.shadow.md,
  },
  submitButtonDisabled: {
    backgroundColor: theme.borderLight,
  },
  submitButtonText: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.textOnPrimary,
    textAlign: 'center',
  },
  completedContainer: {
    flex: 1,
    alignItems: 'center',
    padding: theme.spacing.xl,
  },
  completedIcon: {
    fontSize: 80,
    marginBottom: theme.spacing.lg,
  },
  completedTitle: {
    fontSize: theme.fontSize.xxl,
    fontWeight: theme.fontWeight.bold,
    color: theme.textPrimary,
    marginBottom: theme.spacing.md,
  },
  completedScore: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.semibold,
    color: theme.primary,
    marginBottom: theme.spacing.sm,
  },
  completedStreak: {
    fontSize: theme.fontSize.lg,
    color: theme.textSecondary,
    marginBottom: theme.spacing.xl,
  },
  badgesContainer: {
    width: '100%',
    backgroundColor: theme.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.xl,
    ...theme.shadow.sm,
  },
  badgesTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.textPrimary,
    marginBottom: theme.spacing.md,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.md,
  },
  badgeCard: {
    backgroundColor: theme.backgroundSecondary,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    alignItems: 'center',
    minWidth: 80,
  },
  badgeIconLarge: {
    fontSize: 32,
    marginBottom: theme.spacing.xs,
  },
  badgeName: {
    fontSize: theme.fontSize.xs,
    color: theme.textPrimary,
    textAlign: 'center',
    fontWeight: theme.fontWeight.medium,
  },
  leaderboardContainer: {
    width: '100%',
    backgroundColor: theme.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.xl,
    ...theme.shadow.sm,
  },
  leaderboardTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.textPrimary,
    marginBottom: theme.spacing.md,
  },
  leaderboardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.borderLight,
  },
  currentUserItem: {
    backgroundColor: theme.primaryLight,
    borderRadius: theme.radius.sm,
  },
  rank: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.bold,
    color: theme.textSecondary,
    width: 30,
  },
  leaderboardName: {
    flex: 1,
    fontSize: theme.fontSize.md,
    color: theme.textPrimary,
    fontWeight: theme.fontWeight.medium,
  },
  leaderboardScore: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.bold,
    color: theme.primary,
  },
  homeButton: {
    backgroundColor: theme.primary,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    width: '100%',
    ...theme.shadow.md,
  },
  homeButtonText: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.textOnPrimary,
    textAlign: 'center',
  },
  button: {
    backgroundColor: theme.primary,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    paddingHorizontal: theme.spacing.xl,
  },
  buttonText: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
    color: theme.textOnPrimary,
  },
});
