import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const API_URL = process.env.EXPO_PUBLIC_API_URL || Constants.expoConfig?.extra?.apiUrl || '';

// Problem types
const PROBLEM_TYPES = {
  ARITHMETIC: 'arithmetic',
  FRACTIONS: 'fractions',
  PERCENTAGES: 'percentages',
  ALGEBRA: 'algebra',
};

export default function GameScreen() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [score, setScore] = useState(0);
  const [difficulty, setDifficulty] = useState(1);
  const [problemsSolved, setProblemsSolved] = useState(0);
  const [currentProblem, setCurrentProblem] = useState(null);
  const [userAnswer, setUserAnswer] = useState('');
  const [streak, setStreak] = useState(0);
  const [gameStarted, setGameStarted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    checkAuth();
  }, []);

  useEffect(() => {
    if (gameStarted && !currentProblem) {
      generateProblem();
    }
  }, [gameStarted, currentProblem]);

  const checkAuth = async () => {
    const savedUsername = await AsyncStorage.getItem('username');
    if (!savedUsername) {
      router.replace('/');
      return;
    }
    setUsername(savedUsername);
  };

  const generateProblem = () => {
    const types = Object.values(PROBLEM_TYPES);
    const randomType = types[Math.floor(Math.random() * types.length)];

    let problem;
    switch (randomType) {
      case PROBLEM_TYPES.ARITHMETIC:
        problem = generateArithmetic();
        break;
      case PROBLEM_TYPES.FRACTIONS:
        problem = generateFraction();
        break;
      case PROBLEM_TYPES.PERCENTAGES:
        problem = generatePercentage();
        break;
      case PROBLEM_TYPES.ALGEBRA:
        problem = generateAlgebra();
        break;
      default:
        problem = generateArithmetic();
    }

    setCurrentProblem(problem);
  };

  const generateArithmetic = () => {
    const operations = ['+', '-', '*', '/'];
    const operation = operations[Math.floor(Math.random() * operations.length)];
    const max = 10 + difficulty * 10;

    let num1 = Math.floor(Math.random() * max) + 1;
    let num2 = Math.floor(Math.random() * max) + 1;

    // For division, ensure clean division
    if (operation === '/') {
      num1 = num2 * Math.floor(Math.random() * 10 + 1);
    }

    let answer;
    switch (operation) {
      case '+':
        answer = num1 + num2;
        break;
      case '-':
        answer = num1 - num2;
        break;
      case '*':
        answer = num1 * num2;
        break;
      case '/':
        answer = num1 / num2;
        break;
    }

    return {
      question: `${num1} ${operation} ${num2}`,
      answer: answer.toString(),
      type: PROBLEM_TYPES.ARITHMETIC,
    };
  };

  const generateFraction = () => {
    const operations = ['+', '-'];
    const operation = operations[Math.floor(Math.random() * operations.length)];
    const num1 = Math.floor(Math.random() * 10) + 1;
    const num2 = Math.floor(Math.random() * 10) + 1;
    const denom = Math.floor(Math.random() * 10) + 2;

    let answer;
    if (operation === '+') {
      answer = ((num1 + num2) / denom).toFixed(2);
    } else {
      answer = ((num1 - num2) / denom).toFixed(2);
    }

    return {
      question: `(${num1} ${operation} ${num2}) / ${denom}`,
      answer: answer,
      type: PROBLEM_TYPES.FRACTIONS,
    };
  };

  const generatePercentage = () => {
    const num = Math.floor(Math.random() * 100) + 10 + difficulty * 20;
    const percent = [10, 20, 25, 50, 75][Math.floor(Math.random() * 5)];
    const answer = (num * percent / 100).toString();

    return {
      question: `What is ${percent}% of ${num}?`,
      answer: answer,
      type: PROBLEM_TYPES.PERCENTAGES,
    };
  };

  const generateAlgebra = () => {
    const x = Math.floor(Math.random() * 20) + 1;
    const coefficient = Math.floor(Math.random() * 5) + 2;
    const constant = Math.floor(Math.random() * 20) + 1;
    const result = coefficient * x + constant;

    return {
      question: `If ${coefficient}x + ${constant} = ${result}, what is x?`,
      answer: x.toString(),
      type: PROBLEM_TYPES.ALGEBRA,
    };
  };

  const checkAnswer = () => {
    if (!userAnswer.trim()) {
      Alert.alert('Error', 'Please enter an answer');
      return;
    }

    Keyboard.dismiss();

    const userNum = parseFloat(userAnswer.trim());
    const correctNum = parseFloat(currentProblem.answer);
    const isCorrect = Math.abs(userNum - correctNum) < 0.01;

    if (isCorrect) {
      const points = 10 + difficulty * 5 + streak * 2;
      setScore(score + points);
      setProblemsSolved(problemsSolved + 1);
      setStreak(streak + 1);

      // Increase difficulty every 5 problems
      if ((problemsSolved + 1) % 5 === 0) {
        setDifficulty(difficulty + 1);
        Alert.alert('Level Up!', `Difficulty increased to Level ${difficulty + 1}`);
      } else {
        Alert.alert('Correct!', `+${points} points`);
      }
    } else {
      setStreak(0);
      Alert.alert('Wrong!', `Correct answer: ${currentProblem.answer}`);
    }

    setUserAnswer('');
    setCurrentProblem(null);
  };

  const endGame = async () => {
    if (submitting) return;
    
    setSubmitting(true);
    try {
      console.log('Submitting score:', {
        username,
        score,
        problems_solved: problemsSolved,
        difficulty_reached: difficulty,
      });

      const response = await fetch(`${API_URL}/api/game/submit-score`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username,
          score,
          problems_solved: problemsSolved,
          difficulty_reached: difficulty,
        }),
      });

      const data = await response.json();
      console.log('Submit response:', data);

      if (response.ok) {
        Alert.alert(
          'Game Over!',
          `Final Score: ${score}\nProblems Solved: ${problemsSolved}\nTotal Score: ${data.total_score}`,
          [{ text: 'OK', onPress: () => router.replace('/home') }]
        );
      } else {
        Alert.alert('Error', data.detail || 'Failed to submit score', [
          { text: 'OK', onPress: () => router.replace('/home') }
        ]);
      }
    } catch (error) {
      console.error('Error submitting score:', error);
      Alert.alert('Error', 'Network error occurred. Your score may not have been saved.', [
        { text: 'OK', onPress: () => router.replace('/home') }
      ]);
    } finally {
      setSubmitting(false);
    }
  };

  if (!gameStarted) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.startContainer}>
          <Text style={styles.startIcon}>🧠</Text>
          <Text style={styles.startTitle}>Ready to Play?</Text>
          <Text style={styles.startSubtitle}>
            Solve math problems and earn points!{' \n'}
            Difficulty increases as you progress.
          </Text>
          <TouchableOpacity
            style={styles.startButton}
            onPress={() => setGameStarted(true)}
          >
            <Text style={styles.startButtonText}>Start Game</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Text style={styles.backButtonText}>Back to Home</Text>
          </TouchableOpacity>
        </View>

        {/* Footer Navigation */}
        <View style={styles.footer}>
          <TouchableOpacity style={styles.footerTab} onPress={() => router.push('/home')}>
            <Text style={styles.footerIcon}>🏠</Text>
            <Text style={styles.footerText}>Home</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.footerTab} onPress={() => {}}>
            <Text style={styles.footerIconActive}>🎮</Text>
            <Text style={styles.footerTextActive}>Games</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.footerTab} onPress={() => router.push('/profile')}>
            <Text style={styles.footerIcon}>👤</Text>
            <Text style={styles.footerText}>Profile</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.header}>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Score</Text>
          <Text style={styles.statValue}>{score}</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Level</Text>
          <Text style={styles.statValue}>{difficulty}</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Streak</Text>
          <Text style={styles.statValue}>🔥 {streak}</Text>
        </View>
      </View>

      <View style={styles.gameContent}>
        {currentProblem && (
          <View style={styles.problemContainer}>
            <Text style={styles.problemLabel}>Solve this:</Text>
            <Text style={styles.problemText}>{currentProblem.question}</Text>
            <Text style={styles.problemType}>{currentProblem.type}</Text>
          </View>
        )}

        <View style={styles.answerContainer}>
          <TextInput
            style={styles.answerInput}
            placeholder="Enter your answer"
            placeholderTextColor="#9ca3af"
            value={userAnswer}
            onChangeText={setUserAnswer}
            keyboardType="numeric"
            returnKeyType="done"
            onSubmitEditing={checkAnswer}
          />
          <TouchableOpacity style={styles.submitButton} onPress={checkAnswer}>
            <Text style={styles.submitButtonText}>Submit</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.progressContainer}>
          <Text style={styles.progressText}>Problems Solved: {problemsSolved}</Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.endButton}
        onPress={endGame}
        disabled={submitting}
      >
        <Text style={styles.endButtonText}>
          {submitting ? 'Submitting...' : 'End Game'}
        </Text>
      </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Footer Navigation */}
      <View style={styles.footer}>
        <TouchableOpacity style={styles.footerTab} onPress={() => router.push('/home')}>
          <Text style={styles.footerIcon}>🏠</Text>
          <Text style={styles.footerText}>Home</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.footerTab} onPress={() => {}}>
          <Text style={styles.footerIconActive}>🎮</Text>
          <Text style={styles.footerTextActive}>Games</Text>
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
    backgroundColor: '#f9fafb',
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  startContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  startIcon: {
    fontSize: 80,
    marginBottom: 24,
  },
  startTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 12,
  },
  startSubtitle: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 24,
  },
  startButton: {
    backgroundColor: '#6366f1',
    paddingHorizontal: 48,
    paddingVertical: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  startButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  backButton: {
    paddingHorizontal: 32,
    paddingVertical: 12,
  },
  backButtonText: {
    color: '#6366f1',
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  statItem: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#6366f1',
  },
  gameContent: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
  },
  problemContainer: {
    backgroundColor: '#fff',
    padding: 32,
    borderRadius: 24,
    alignItems: 'center',
    marginBottom: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  problemLabel: {
    fontSize: 16,
    color: '#6b7280',
    marginBottom: 16,
  },
  problemText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 12,
    textAlign: 'center',
  },
  problemType: {
    fontSize: 14,
    color: '#6366f1',
    textTransform: 'capitalize',
  },
  answerContainer: {
    gap: 12,
  },
  answerInput: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    fontSize: 18,
    borderWidth: 2,
    borderColor: '#6366f1',
    textAlign: 'center',
    color: '#1f2937',
  },
  submitButton: {
    backgroundColor: '#6366f1',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  progressContainer: {
    marginTop: 24,
    alignItems: 'center',
  },
  progressText: {
    fontSize: 16,
    color: '#6b7280',
  },
  endButton: {
    margin: 24,
    backgroundColor: '#ef4444',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  endButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    paddingVertical: 8,
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 8,
  },
  footerTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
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
    fontSize: 10,
    color: '#6b7280',
    fontWeight: '500',
  },
  footerTextActive: {
    fontSize: 10,
    color: '#3b82f6',
    fontWeight: 'bold',
  },
});