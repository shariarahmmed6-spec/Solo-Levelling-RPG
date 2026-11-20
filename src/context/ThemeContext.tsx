import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { ThemeMode } from '../types';
import { THEME_DEFINITIONS, ThemeTokens } from '../data/themesData';

export type { ThemeMode, ThemeTokens };
export { THEME_DEFINITIONS };

interface ThemeContextType {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  tokens: ThemeTokens;
  themeName: string;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

interface ThemeProviderProps {
  children: React.ReactNode;
  initialTheme?: ThemeMode;
  onThemeChange?: (theme: ThemeMode) => void;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({
  children,
  initialTheme,
  onThemeChange
}) => {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    if (initialTheme && THEME_DEFINITIONS[initialTheme]) {
      return initialTheme;
    }
    const saved = localStorage.getItem('arise_theme') as ThemeMode | null;
    if (saved && THEME_DEFINITIONS[saved]) {
      return saved;
    }
    return 'dark-cyber';
  });

  // Keep ThemeContext synchronized whenever authoritative AppState theme changes
  // (e.g., on cloud restore, sign-in, sign-out, or purchase/activation)
  useEffect(() => {
    if (initialTheme && THEME_DEFINITIONS[initialTheme]) {
      setThemeState(prev => (prev !== initialTheme ? initialTheme : prev));
    }
  }, [initialTheme]);

  const tokens = useMemo(() => {
    return THEME_DEFINITIONS[theme]?.tokens || THEME_DEFINITIONS['dark-cyber'].tokens;
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    localStorage.setItem('arise_theme', theme);

    root.style.setProperty('--theme-bg-primary', tokens.background.primary);
    root.style.setProperty('--theme-bg-inset', tokens.background.inset);
    root.style.setProperty('--theme-bg-secondary', tokens.background.secondary);
    root.style.setProperty('--theme-surface-card', tokens.surface.card);
    root.style.setProperty('--theme-surface-subtle', tokens.surface.subtle);
    root.style.setProperty('--theme-border-default', tokens.border.default);
    root.style.setProperty('--theme-border-strong', tokens.border.strong);
    root.style.setProperty('--theme-border-subtle', tokens.border.subtle);
    root.style.setProperty('--theme-border-accent', tokens.border.accent);
    root.style.setProperty('--theme-border-accent-glow', tokens.border.accentGlow);
    root.style.setProperty('--theme-text-primary', tokens.text.primary);
    root.style.setProperty('--theme-text-secondary', tokens.text.secondary);
    root.style.setProperty('--theme-text-muted', tokens.text.muted);
    root.style.setProperty('--theme-accent-primary', tokens.accent.primary);
    root.style.setProperty('--theme-accent-hover', tokens.accent.hover);
    root.style.setProperty('--theme-accent-secondary', tokens.accent.secondary);
    root.style.setProperty('--theme-accent-light', tokens.accent.light);
    root.style.setProperty('--theme-accent-dark', tokens.accent.dark);
    root.style.setProperty('--theme-accent-glow', tokens.accent.glow);
    root.style.setProperty('--theme-accent-rgb', tokens.accent.rgb);
    root.style.setProperty('--theme-success', tokens.success);
    root.style.setProperty('--theme-warning', tokens.warning);
    root.style.setProperty('--theme-danger', tokens.danger);
  }, [theme, tokens]);

  const setTheme = (newTheme: ThemeMode) => {
    if (!THEME_DEFINITIONS[newTheme]) return;
    setThemeState(newTheme);
    localStorage.setItem('arise_theme', newTheme);
    if (onThemeChange) {
      onThemeChange(newTheme);
    }
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        tokens,
        themeName: THEME_DEFINITIONS[theme]?.name || 'ARISE Core'
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
