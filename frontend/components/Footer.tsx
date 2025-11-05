import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import theme from '../theme';

type FooterProps = {
  activeTab: 'home' | 'games' | 'profile';
};

export default function Footer({ activeTab }: FooterProps) {
  const router = useRouter();

  return (
    <View style={styles.footer}>
      <TouchableOpacity
        style={styles.footerTab}
        onPress={() => activeTab !== 'home' && router.push('/home')}
      >
        <Text style={activeTab === 'home' ? styles.footerIconActive : styles.footerIcon}>
          🏠
        </Text>
        <Text style={activeTab === 'home' ? styles.footerTextActive : styles.footerText}>
          Home
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.footerTab}
        onPress={() => activeTab !== 'games' && router.push('/game')}
      >
        <Text style={activeTab === 'games' ? styles.footerIconActive : styles.footerIcon}>
          🎮
        </Text>
        <Text style={activeTab === 'games' ? styles.footerTextActive : styles.footerText}>
          Games
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.footerTab}
        onPress={() => activeTab !== 'profile' && router.push('/profile')}
      >
        <Text style={activeTab === 'profile' ? styles.footerIconActive : styles.footerIcon}>
          👤
        </Text>
        <Text style={activeTab === 'profile' ? styles.footerTextActive : styles.footerText}>
          Profile
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    backgroundColor: theme.surface,
    borderTopWidth: 1,
    borderTopColor: theme.borderLight,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    ...theme.shadow.md,
  },
  footerTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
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
    fontSize: theme.fontSize.xs,
    color: theme.textSecondary,
    fontWeight: theme.fontWeight.medium,
  },
  footerTextActive: {
    fontSize: theme.fontSize.xs,
    color: theme.primary,
    fontWeight: theme.fontWeight.bold,
  },
});
