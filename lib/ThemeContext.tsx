import React, { createContext, useContext, useState, ReactNode, useMemo } from 'react';

// Competitive/Sporty Color Palette
const lightTheme = {
  primary: '#F97316',      // Vibrant orange
  primaryLight: '#FB923C',
  primaryDark: '#EA580C',
  
  background: '#FFFFFF',
  backgroundSecondary: '#F5F5F5',
  backgroundTertiary: '#EEEEEE',
  
  text: '#1A1A1A',
  textSecondary: '#6B6B6B',
  textTertiary: '#999999',
  
  win: '#22C55E',          // Green for wins
  loss: '#EF4444',         // Red for losses
  draw: '#6B7280',
  
  border: 'rgba(0, 0, 0, 0.1)',
  borderLight: 'rgba(0, 0, 0, 0.05)',
};

const darkTheme = {
  primary: '#F97316',      // Vibrant orange (same)
  primaryLight: '#FB923C',
  primaryDark: '#EA580C',
  
  background: '#0F0F0F',   // Deeper black - more premium
  backgroundSecondary: '#1A1A1A',
  backgroundTertiary: '#262626',
  
  text: '#FFFFFF',
  textSecondary: '#A1A1A1',
  textTertiary: '#6B6B6B',
  
  win: '#22C55E',          // Green for wins
  loss: '#EF4444',         // Red for losses
  draw: '#6B7280',
  
  border: 'rgba(255, 255, 255, 0.1)',
  borderLight: 'rgba(255, 255, 255, 0.06)',
};

type Theme = typeof darkTheme;
type ThemeMode = 'light' | 'dark';

type ThemeContextType = {
  theme: Theme;
  mode: ThemeMode;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>('dark');
  
  // CRITICAL: Memoize theme to prevent re-renders
  const theme = useMemo(() => mode === 'dark' ? darkTheme : lightTheme, [mode]);
  
  // CRITICAL: Memoize callbacks to prevent re-renders
  const toggleTheme = useMemo(
    () => () => setMode(prev => prev === 'dark' ? 'light' : 'dark'),
    []
  );
  
  const setThemeMode = useMemo(
    () => (newMode: ThemeMode) => setMode(newMode),
    []
  );
  
  // CRITICAL: Memoize context value
  const contextValue = useMemo(
    () => ({ theme, mode, toggleTheme, setTheme: setThemeMode }),
    [theme, mode, toggleTheme, setThemeMode]
  );
  
  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

export { lightTheme, darkTheme };
export type { Theme, ThemeMode };