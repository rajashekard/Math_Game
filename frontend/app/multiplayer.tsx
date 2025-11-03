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
  ScrollView,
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
  const [myScore, setMyScore] = useState(0);
  const [opponentScore, setOpponentScore] = useState(0);
  const [opponent, setOpponent] = useState('');
  const [showHint, setShowHint] = useState(0);
  const [problemNumber, setProblemNumber] = useState(0);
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
            handleSubmitAnswer('TIMEOUT');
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
    console.log('Connecting to:', SOCKET_URL);
    const newSocket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
    });

    newSocket.on('connect', () => {
      console.log('Socket connected!');
    });

    newSocket.on('waiting_for_opponent', () => {
      console.log('Waiting for opponent...');
      setGameState('matchmaking');
    });

    newSocket.on('match_found', (data) => {
      console.log('Match found!', data);
      setOpponent(data.opponent);
      setGameData(data);
      setGameState('playing');
      setMyScore(0);
      setOpponentScore(0);
    });

    newSocket.on('new_problem', (problem) => {
      console.log('New problem:', problem);
      setCurrentProblem(problem);
      setProblemNumber(problem.problem_number);
      setUserAnswer('');
      setShowHint(0);
    });

    newSocket.on('answer_result', (result) => {
      console.log('Answer result:', result);
      
      if (result.player === username && result.correct && result.first) {
        setMyScore(prev => prev + result.points);
      } else if (result.player !== username && result.correct && result.first) {
        setOpponentScore(prev => prev + result.points);
      }
    });

    newSocket.on('game_ended', (result) => {
      console.log('Game ended:', result);
      setGameState('finished');
      
      const myFinalScore = result.scores[username] || 0;
      const opponentFinalScore = result.scores[result.winner === username ? opponent : result.winner] || 0;
      
      const message = result.winner === username 
        ? `🏆 You Won!\n\nYour Score: ${myFinalScore}\nOpponent: ${opponentFinalScore}`
        : `Game Over!\n\n${result.winner} won!\n\nYour Score: ${myFinalScore}\nOpponent: ${opponentFinalScore}`;
      
      Alert.alert('Game Ended', message, [
        { text: 'OK', onPress: () => {
          if (socket) {
            socket.disconnect();
          }
          router.replace('/home');
        }}
      ]);
    });

    newSocket.on('error', (error) => {
      console.error('Socket error:', error);
      Alert.alert('Error', error.message);
    });

    newSocket.on('disconnect', () => {
      console.log('Socket disconnected');
    });

    setSocket(newSocket);
    return newSocket;
  };

  const startMatchmaking = () => {
    const newSocket = connectSocket();
    
    setTimeout(() => {
      console.log('Joining matchmaking...');
      newSocket.emit('join_matchmaking', { username });
    }, 500);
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
    const finalAnswer = answer === 'TIMEOUT' ? '' : answer || userAnswer;

    console.log('Submitting answer:', finalAnswer);

    socket.emit('submit_answer', {
      game_id: gameData.game_id,
      username,
      answer: finalAnswer,
      time_taken: timeTaken,
    });

    setUserAnswer('');
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
  };

  const showNextHint = () => {
    if (currentProblem && showHint < currentProblem.hints.length) {
      setShowHint(showHint + 1);
    }
  };

  if (gameState === 'idle') {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.centerContent}>
          <Text style={styles.bigIcon}>⚔️</Text>
          <Text style={styles.title}>Multiplayer Battle</Text>
          <Text style={styles.subtitle}>
            Challenge another player in real-time!{'\n\n'}
            • 10 problems per match{'\n'}
            • 10 seconds per problem{'\n'}
            • First correct answer wins points{'\n'}
            • Progressive hints available
          </Text>
          
          <TouchableOpacity
            style={styles.playButton}
            onPress={startMatchmaking}
          >
            <Text style={styles.playButtonText}>Find Opponent</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Text style={styles.backButtonText}>Back to Home</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (gameState === 'matchmaking') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContent}>
          <Text style={styles.bigIcon}>🔍</Text>
          <ActivityIndicator size="large" color="#ec4899" style={styles.loader} />
          <Text style={styles.matchmakingText}>Finding opponent...</Text>
          <Text style={styles.matchmakingSubtext}>This may take a few moments</Text>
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
        <ScrollView contentContainerStyle={styles.gameScrollContent}>
          <View style={styles.gameHeader}>
            <View style={styles.playerInfo}>
              <Text style={styles.playerLabel}>You</Text>
              <Text style={styles.playerName}>{username}</Text>
              <Text style={styles.playerScore}>{myScore}</Text>
            </View>
            <View style={styles.vsContainer}>
              <Text style={styles.vsText}>VS</Text>
            </View>
            <View style={styles.playerInfo}>
              <Text style={styles.playerLabel}>Opponent</Text>
              <Text style={styles.playerName}>{opponent}</Text>
              <Text style={styles.playerScore}>{opponentScore}</Text>
            </View>
          </View>

          {currentProblem && (
            <>
              <View style={styles.problemHeader}>
                <Text style={styles.problemCounter}>
                  Problem {problemNumber}/10
                </Text>
                <View style={[
                  styles.timer,
                  timeLeft <= 3 && styles.timerDanger
                ]}>
                  <Text style={styles.timerText}>⏱ {timeLeft}s</Text>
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
                  autoFocus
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
                        Hint {showHint + 1}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </>
          )}
        </ScrollView>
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
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  gameScrollContent: {
    flexGrow: 1,
    paddingBottom: 24,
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
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 24,
  },
  playButton: {
    backgroundColor: '#ec4899',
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
    color: '#ec4899',
    fontSize: 16,
  },
  loader: {
    marginVertical: 16,
  },
  matchmakingText: {
    fontSize: 20,
    color: '#1f2937',
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  matchmakingSubtext: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 24,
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
    borderBottomWidth: 2,
    borderBottomColor: '#e5e7eb',
  },
  playerInfo: {
    alignItems: 'center',
    flex: 1,
  },
  playerLabel: {
    fontSize: 10,
    color: '#9ca3af',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  playerName: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 4,
    fontWeight: '500',
  },
  playerScore: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ec4899',
  },
  vsContainer: {
    backgroundColor: '#ec4899',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  vsText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 18,
  },
  problemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#fff',
  },
  problemCounter: {
    fontSize: 14,
    color: '#6b7280',
    fontWeight: '600',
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
  problemContainer: {
    backgroundColor: '#fff',
    margin: 16,
    padding: 32,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#ec4899',
  },
  problemType: {
    fontSize: 12,
    color: '#ec4899',
    textTransform: 'uppercase',
    fontWeight: 'bold',
    marginBottom: 12,
  },
  problemText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 12,
    textAlign: 'center',
  },
  difficultyBadge: {
    fontSize: 12,
    color: '#6b7280',
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  hintContainer: {
    backgroundColor: '#fef3c7',
    margin: 16,
    marginTop: 0,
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
    fontSize: 20,
    borderWidth: 2,
    borderColor: '#ec4899',
    textAlign: 'center',
    marginBottom: 12,
    fontWeight: '600',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  submitButton: {
    flex: 2,
    backgroundColor: '#ec4899',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 18,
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
    fontSize: 16,
    fontWeight: '600',
  },
});
