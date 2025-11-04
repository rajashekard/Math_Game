// Educational Blue/Green Theme
// Inspired by Khan Academy and professional learning platforms

export const theme = {
  // Primary Colors
  primary: '#0ea5e9', // Sky Blue
  primaryDark: '#0284c7',
  primaryLight: '#7dd3fc',
  
  // Secondary Colors
  secondary: '#14b8a6', // Teal
  secondaryDark: '#0d9488',
  secondaryLight: '#5eead4',
  
  // Accent Colors
  accent: '#06b6d4', // Cyan
  success: '#10b981', // Green
  warning: '#f59e0b', // Amber
  error: '#ef4444', // Red
  info: '#3b82f6', // Blue
  
  // Background Colors
  background: '#f0f9ff', // Light blue tint
  backgroundSecondary: '#e0f2fe',
  surface: '#ffffff',
  surfaceElevated: '#f8fafc',
  
  // Text Colors
  textPrimary: '#0f172a', // Slate 900
  textSecondary: '#475569', // Slate 600
  textTertiary: '#94a3b8', // Slate 400
  textOnPrimary: '#ffffff',
  
  // Border Colors
  border: '#cbd5e1', // Slate 300
  borderLight: '#e2e8f0', // Slate 200
  
  // Status Colors
  completed: '#10b981',
  active: '#0ea5e9',
  inactive: '#94a3b8',
  expired: '#ef4444',
  
  // Category Colors
  arithmetic: '#3b82f6', // Blue
  fractions: '#8b5cf6', // Purple
  percentages: '#ec4899', // Pink
  algebra: '#10b981', // Green
  
  // Game Colors
  multiplayer: '#ec4899', // Pink
  singlePlayer: '#6366f1', // Indigo
  mathSchool: '#14b8a6', // Teal
  
  // Semantic Colors
  danger: '#ef4444',
  dangerLight: '#fee2e2',
  
  // Gradients
  gradient: {
    primary: ['#0ea5e9', '#14b8a6'],
    hero: ['#0ea5e9', '#06b6d4'],
    success: ['#10b981', '#14b8a6'],
  },
  
  // Shadows
  shadow: {
    sm: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
      elevation: 2,
    },
    md: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 4,
    },
    lg: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15,
      shadowRadius: 8,
      elevation: 8,
    },
  },
  
  // Spacing
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },
  
  // Border Radius
  radius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    full: 9999,
  },
  
  // Typography
  fontSize: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
    xxl: 24,
    xxxl: 32,
  },
  
  fontWeight: {
    normal: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  },
};

export default theme;
