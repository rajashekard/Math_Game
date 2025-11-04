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
  Modal,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import theme from '../theme';

const API_URL = process.env.EXPO_PUBLIC_API_URL || Constants.expoConfig?.extra?.apiUrl || '';

const PERIOD_OPTIONS = [
  { value: 'daily', label: 'Daily', days: 1 },
  { value: 'weekly', label: 'Weekly', days: 7 },
  { value: 'monthly', label: 'Monthly', days: 30 },
  { value: 'quarterly', label: 'Quarterly', days: 90 },
  { value: 'half_yearly', label: 'Half Yearly', days: 180 },
  { value: 'yearly', label: 'Yearly', days: 365 },
];

export default function GoalsScreen() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState('weekly');
  const [targetProblems, setTargetProblems] = useState('50');
  const [targetScore, setTargetScore] = useState('500');
  const [targetTime, setTargetTime] = useState('120');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    loadGoals();
  }, []);

  const loadGoals = async () => {
    try {
      const savedUsername = await AsyncStorage.getItem('username');
      if (!savedUsername) {
        router.replace('/');
        return;
      }
      setUsername(savedUsername);

      const response = await fetch(`${API_URL}/api/goals/${savedUsername}`);
      if (response.ok) {
        const data = await response.json();
        setGoals(data.goals);
      }
    } catch (error) {
      console.error('Error loading goals:', error);
    } finally {
      setLoading(false);
    }
  };

  const createGoal = async () => {
    if (!targetProblems || !targetScore || !targetTime) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setCreating(true);
    try {
      const response = await fetch(`${API_URL}/api/goals/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username,
          period: selectedPeriod,
          target_problems: parseInt(targetProblems),
          target_score: parseInt(targetScore),
          target_time_minutes: parseInt(targetTime),
          start_date: new Date().toISOString(),
          end_date: new Date().toISOString(), // Will be calculated by backend
        }),
      });

      if (response.ok) {
        Alert.alert('Success', 'Goal created successfully!');
        setShowCreateModal(false);
        setTargetProblems('50');
        setTargetScore('500');
        setTargetTime('120');
        loadGoals();
      } else {
        Alert.alert('Error', 'Failed to create goal');
      }
    } catch (error) {
      console.error('Error creating goal:', error);
      Alert.alert('Error', 'Network error');
    } finally {
      setCreating(false);
    }
  };

  const deleteGoal = async (goalId: string) => {
    Alert.alert(
      'Delete Goal',
      'Are you sure you want to delete this goal?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await fetch(`${API_URL}/api/goals/${goalId}`, {
                method: 'DELETE',
              });
              if (response.ok) {
                loadGoals();
              }
            } catch (error) {
              console.error('Error deleting goal:', error);
            }
          },
        },
      ]
    );
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return theme.completed;
      case 'expired':
        return theme.expired;
      default:
        return theme.active;
    }
  };

  const getProgressColor = (progress: number) => {
    if (progress >= 100) return theme.success;
    if (progress >= 75) return theme.primary;
    if (progress >= 50) return theme.warning;
    return theme.error;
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
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>My Goals</Text>
        <TouchableOpacity onPress={() => setShowCreateModal(true)} style={styles.addButton}>
          <Text style={styles.addButtonText}>+ New</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {goals.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>🎯</Text>
            <Text style={styles.emptyText}>No goals yet!</Text>
            <Text style={styles.emptySubtext}>
              Create your first goal to track your progress
            </Text>
            <TouchableOpacity
              style={styles.createFirstButton}
              onPress={() => setShowCreateModal(true)}
            >
              <Text style={styles.createFirstButtonText}>Create Goal</Text>
            </TouchableOpacity>
          </View>
        ) : (
          goals.map((goal) => (
            <View key={goal.id} style={styles.goalCard}>
              <View style={styles.goalHeader}>
                <View>
                  <Text style={styles.goalPeriod}>{goal.period.toUpperCase()}</Text>
                  <Text style={styles.goalDates}>
                    {new Date(goal.start_date).toLocaleDateString()} -{' '}
                    {new Date(goal.end_date).toLocaleDateString()}
                  </Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: getStatusColor(goal.status) }]}>
                  <Text style={styles.statusText}>{goal.status}</Text>
                </View>
              </View>

              {/* Problems Progress */}
              <View style={styles.progressSection}>
                <View style={styles.progressHeader}>
                  <Text style={styles.progressLabel}>📝 Problems Solved</Text>
                  <Text style={styles.progressValue}>
                    {goal.current_problems}/{goal.target_problems}
                  </Text>
                </View>
                <View style={styles.progressBarContainer}>
                  <View
                    style={[
                      styles.progressBar,
                      {
                        width: `${Math.min(goal.problems_progress, 100)}%`,
                        backgroundColor: getProgressColor(goal.problems_progress),
                      },
                    ]}
                  />
                </View>
                <Text style={styles.progressPercent}>{goal.problems_progress}%</Text>
              </View>

              {/* Score Progress */}
              <View style={styles.progressSection}>
                <View style={styles.progressHeader}>
                  <Text style={styles.progressLabel}>⭐ Score Achieved</Text>
                  <Text style={styles.progressValue}>
                    {goal.current_score}/{goal.target_score}
                  </Text>
                </View>
                <View style={styles.progressBarContainer}>
                  <View
                    style={[
                      styles.progressBar,
                      {
                        width: `${Math.min(goal.score_progress, 100)}%`,
                        backgroundColor: getProgressColor(goal.score_progress),
                      },
                    ]}
                  />
                </View>
                <Text style={styles.progressPercent}>{goal.score_progress}%</Text>
              </View>

              {/* Time Progress */}
              <View style={styles.progressSection}>
                <View style={styles.progressHeader}>
                  <Text style={styles.progressLabel}>⏱️ Time Spent</Text>
                  <Text style={styles.progressValue}>
                    {Math.round(goal.current_time_minutes)}/{goal.target_time_minutes} min
                  </Text>
                </View>
                <View style={styles.progressBarContainer}>
                  <View
                    style={[
                      styles.progressBar,
                      {
                        width: `${Math.min(goal.time_progress, 100)}%`,
                        backgroundColor: getProgressColor(goal.time_progress),
                      },
                    ]}
                  />
                </View>
                <Text style={styles.progressPercent}>{goal.time_progress}%</Text>
              </View>

              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() => deleteGoal(goal.id)}
              >
                <Text style={styles.deleteButtonText}>Delete Goal</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>

      {/* Create Goal Modal */}
      <Modal
        visible={showCreateModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowCreateModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Create New Goal</Text>

            <Text style={styles.inputLabel}>Period</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.periodSelector}>
              {PERIOD_OPTIONS.map((period) => (
                <TouchableOpacity
                  key={period.value}
                  style={[
                    styles.periodOption,
                    selectedPeriod === period.value && styles.periodOptionSelected,
                  ]}
                  onPress={() => setSelectedPeriod(period.value)}
                >
                  <Text
                    style={[
                      styles.periodOptionText,
                      selectedPeriod === period.value && styles.periodOptionTextSelected,
                    ]}
                  >
                    {period.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.inputLabel}>Target Problems</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., 50"
              placeholderTextColor={theme.textTertiary}
              value={targetProblems}
              onChangeText={setTargetProblems}
              keyboardType="numeric"
            />

            <Text style={styles.inputLabel}>Target Score</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., 500"
              placeholderTextColor={theme.textTertiary}
              value={targetScore}
              onChangeText={setTargetScore}
              keyboardType="numeric"
            />

            <Text style={styles.inputLabel}>Target Time (minutes)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., 120"
              placeholderTextColor={theme.textTertiary}
              value={targetTime}
              onChangeText={setTargetTime}
              keyboardType="numeric"
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setShowCreateModal(false)}
                disabled={creating}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalCreateButton}
                onPress={createGoal}
                disabled={creating}
              >
                {creating ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.modalCreateText}>Create</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  addButton: {
    backgroundColor: '#6366f1',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 80,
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
    marginBottom: 24,
  },
  createFirstButton: {
    backgroundColor: '#6366f1',
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 8,
  },
  createFirstButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
  goalCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  goalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  goalPeriod: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 4,
  },
  goalDates: {
    fontSize: 12,
    color: '#6b7280',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  progressSection: {
    marginBottom: 16,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressLabel: {
    fontSize: 14,
    color: '#6b7280',
    fontWeight: '500',
  },
  progressValue: {
    fontSize: 14,
    color: '#1f2937',
    fontWeight: '600',
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: '#e5e7eb',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressBar: {
    height: '100%',
    borderRadius: 4,
  },
  progressPercent: {
    fontSize: 12,
    color: '#6b7280',
    textAlign: 'right',
  },
  deleteButton: {
    marginTop: 8,
    padding: 12,
    backgroundColor: '#fee2e2',
    borderRadius: 8,
    alignItems: 'center',
  },
  deleteButtonText: {
    color: '#dc2626',
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    width: '90%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  periodSelector: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  periodOption: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    marginRight: 8,
  },
  periodOptionSelected: {
    backgroundColor: '#6366f1',
    borderColor: '#6366f1',
  },
  periodOptionText: {
    color: '#6b7280',
    fontSize: 14,
    fontWeight: '500',
  },
  periodOptionTextSelected: {
    color: '#fff',
  },
  input: {
    backgroundColor: '#f9fafb',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    marginBottom: 16,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  modalCancelButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    alignItems: 'center',
  },
  modalCancelText: {
    color: '#6b7280',
    fontWeight: '600',
  },
  modalCreateButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#6366f1',
    alignItems: 'center',
  },
  modalCreateText: {
    color: '#fff',
    fontWeight: '600',
  },
});
