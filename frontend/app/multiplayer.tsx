import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { io } from 'socket.io-client';

const API_URL = process.env.EXPO_PUBLIC_API_URL || Constants.expoConfig?.extra?.apiUrl || '';
const SOCKET_URL = API_URL.replace('/api', '');

export default function MultiplayerScreen() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [gameState, setGameState] = useState('idle'); // idle, matchmaking, playing, finished
  const [socket, setSocket] = useState(null);
  const [gameData, setGameData] = useState(null);
  const [currentProblem, setCurrentProblem] = useState(null);
  const [userAnswer, setUserAnswer] = useState('');
  const [timeLeft, setTimeLeft] = useState(10);
  const [scores, setScores] = useState({ player1: 0, player2: 0 });
  const [opponent, setOpponent] = useState('');
  const [showHint, setShowHint] = useState(0);
  const [lastResult, setLastResult] = useState(null);
  const answerStartTime = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    checkAuth();
    return () => {
      if (socket) {
        socket.disconnect();
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (gameState === 'playing' && currentProblem) {
      setTimeLeft(10);
      answerStartTime.current = Date.now();
      
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            // Auto-submit wrong answer on timeout
            handleSubmitAnswer('');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [currentProblem, gameState]);

  const checkAuth = async () => {
    const savedUsername = await AsyncStorage.getItem('username');
    if (!savedUsername) {
      router.replace('/');
      return;
    }
    setUsername(savedUsername);
  };

  const connectSocket = () => {
    const newSocket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
    });

    newSocket.on('connect', () => {
      console.log('Socket connected');
    });

    newSocket.on('waiting_for_opponent', () => {
      setGameState('matchmaking');
    });

    newSocket.on('match_found', (data) => {
      setOpponent(data.opponent);
      setGameData(data);
      setGameState('playing');
      Alert.alert('Match Found!', `You are playing against ${data.opponent}`);
    });

    newSocket.on('new_problem', (problem) => {
      setCurrentProblem(problem);
      setUserAnswer('');
      setShowHint(0);
      setLastResult(null);
    });

    newSocket.on('answer_result', (result) => {
      setLastResult(result);
      
      if (result.player === username) {
        if (result.correct && result.first) {
          Alert.alert('Correct! 🎉', `+${result.points} points\n${result.explanation}`);
        } else if (result.correct && !result.first) {
          Alert.alert('Correct!', `But your opponent was faster!\n${result.explanation}`);
        } else {
          Alert.alert('Wrong!', result.explanation);
        }
      }
    });

    newSocket.on('game_ended', (result) => {
      setGameState('finished');
      const winner = result.winner === username ? 'You' : result.winner;
      const message = result.winner === username 
        ? `Congratulations! 🏆\nYou won with ${result.scores[username]} points!`
        : `Game Over!\n${result.winner} won with ${result.scores[result.winner]} points.\nYour score: ${result.scores[username]}`;
      
      Alert.alert('Game Ended', message, [
        { text: 'OK', onPress: () => router.back() }
      ]);
    });

    newSocket.on('error', (error) => {
      Alert.alert('Error', error.message);
    });

    setSocket(newSocket);
    return newSocket;
  };

  const startMatchmaking = () => {
    const newSocket = connectSocket();
    newSocket.emit('join_matchmaking', { username });
  };

  const cancelMatchmaking = () => {
    if (socket) {
      socket.emit('cancel_matchmaking', { username });
      socket.disconnect();
    }
    setGameState('idle');
    setSocket(null);
  };

  const handleSubmitAnswer = (answer) => {
    if (!socket || !gameData || !currentProblem) return;

    const timeTaken = (Date.now() - answerStartTime.current) / 1000;

    socket.emit('submit_answer', {
      game_id: gameData.game_id,
      username,
      answer: answer || userAnswer,
      time_taken: timeTaken,
    });

    setUserAnswer('');
  };

  const showNextHint = () => {
    if (currentProblem && showHint < currentProblem.hints.length) {
      setShowHint(showHint + 1);
    }
  };

  if (gameState === 'idle') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContent}>
          <Text style={styles.bigIcon}>⚔️</Text>
          <Text style={styles.title}>Multiplayer Mode</Text>
          <Text style={styles.subtitle}>
            Challenge another player in real-time!{'\n'}
            10 problems • 10 seconds each
          </Text>
          
          <TouchableOpacity
            style={styles.playButton}
            onPress={startMatchmaking}
          >
            <Text style={styles.playButtonText}>Find Match</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Text style={styles.backButtonText}>Back to Home</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (gameState === 'matchmaking') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color="#6366f1" />
          <Text style={styles.matchmakingText}>Finding opponent...</Text>
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={cancelMatchmaking}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (gameState === 'playing') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.gameHeader}>
          <View style={styles.playerInfo}>
            <Text style={styles.playerName}>You</Text>
            <Text style={styles.playerScore}>{scores[username] || 0}</Text>
          </View>
          <View style={styles.vsContainer}>
            <Text style={styles.vsText}>VS</Text>
          </View>
          <View style={styles.playerInfo}>
            <Text style={styles.playerName}>{opponent}</Text>
            <Text style={styles.playerScore}>{scores[opponent] || 0}</Text>
          </View>
        </View>

        {currentProblem && (
          <>
            <View style={styles.problemHeader}>
              <Text style={styles.problemNumber}>
                Problem {currentProblem.problem_number}/{currentProblem.total_problems}
              </Text>
              <View style={[
                styles.timer,
                timeLeft <= 3 && styles.timerDanger
              ]}>
                <Text style={[
                  styles.timerText,
                  timeLeft <= 3 && styles.timerTextDanger
                ]}>
                  {timeLeft}s
                </Text>
              </View>
            </View>

            <View style={styles.problemContainer}>
              <Text style={styles.problemType}>{currentProblem.problem_type}</Text>
              <Text style={styles.problemText}>{currentProblem.question}</Text>
              <Text style={styles.difficultyBadge}>
                Level {currentProblem.difficulty}
              </Text>
            </View>

            {showHint > 0 && (
              <View style={styles.hintContainer}>
                <Text style={styles.hintLabel}>💡 Hint {showHint}:</Text>
                <Text style={styles.hintText}>
                  {currentProblem.hints[showHint - 1]}
                </Text>
              </View>
            )}

            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                placeholder="Your answer"
                placeholderTextColor="#9ca3af"
                value={userAnswer}
                onChangeText={setUserAnswer}
                keyboardType="numeric"
                returnKeyType="done"
                onSubmitEditing={() => handleSubmitAnswer(userAnswer)}
              />
              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={styles.submitButton}
                  onPress={() => handleSubmitAnswer(userAnswer)}
                >
                  <Text style={styles.submitButtonText}>Submit</Text>
                </TouchableOpacity>
                {showHint < currentProblem.hints.length && (
                  <TouchableOpacity
                    style={styles.hintButton}
                    onPress={showNextHint}
                  >
                    <Text style={styles.hintButtonText}>
                      Hint ({showHint + 1}/{currentProblem.hints.length})
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </>
        )}
      </SafeAreaView>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  bigIcon: {
    fontSize: 80,
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 24,
  },
  playButton: {
    backgroundColor: '#6366f1',
    paddingHorizontal: 48,
    paddingVertical: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  playButtonText: {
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
  matchmakingText: {
    fontSize: 18,
    color: '#1f2937',
    marginVertical: 24,
  },
  cancelButton: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 8,
  },
  cancelButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  gameHeader: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  playerInfo: {
    alignItems: 'center',
  },
  playerName: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 4,
  },
  playerScore: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#6366f1',
  },
  vsContainer: {
    backgroundColor: '#6366f1',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  vsText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  problemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  problemNumber: {
    fontSize: 14,
    color: '#6b7280',
  },
  timer: {
    backgroundColor: '#10b981',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  timerDanger: {
    backgroundColor: '#ef4444',
  },
  timerText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  timerTextDanger: {
    color: '#fff',
  },
  problemContainer: {
    backgroundColor: '#fff',
    margin: 16,
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  problemType: {
    fontSize: 12,
    color: '#6366f1',
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  problemText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 12,
    textAlign: 'center',
  },
  difficultyBadge: {
    fontSize: 12,
    color: '#6b7280',
  },
  hintContainer: {
    backgroundColor: '#fef3c7',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fbbf24',
  },
  hintLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#92400e',
    marginBottom: 4,
  },
  hintText: {
    fontSize: 14,
    color: '#78350f',
  },
  inputContainer: {
    padding: 16,
  },
  input: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    fontSize: 18,
    borderWidth: 2,
    borderColor: '#6366f1',
    textAlign: 'center',
    marginBottom: 12,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  submitButton: {
    flex: 2,
    backgroundColor: '#6366f1',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  hintButton: {
    flex: 1,
    backgroundColor: '#fbbf24',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  hintButtonText: {
    color: '#78350f',
    fontSize: 14,
    fontWeight: '600',
  },
});
