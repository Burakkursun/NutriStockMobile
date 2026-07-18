import React, { createContext, useContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

/**
 * ThemeProvider — exposes the active color scheme ('light' | 'dark')
 * plus a manual override toggle. We always start in "system" mode so the
 * app respects the user's OS preference, but the user can override.
 *
 * NativeWind v4 reads the scheme via the `dark:` class prefix; we sync
 * its state via the `colorScheme` from react-native automatically.
 * This provider exists primarily so we can build a theme toggle button
 * and so non-NativeWind components (e.g. chart-kit) can read the theme.
 */
const ThemeContext = createContext({
  scheme: 'light',
  isDark: false,
  override: null,
  setOverride: () => {},
});

export function ThemeProvider({ children }) {
  const systemScheme = useColorScheme(); // 'light' | 'dark' | null
  const [override, setOverride] = useState(null); // null = follow system

  const scheme = override || systemScheme || 'light';
  const isDark = scheme === 'dark';

  const value = useMemo(
    () => ({ scheme, isDark, override, setOverride }),
    [scheme, isDark, override]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

/**
 * Static color tokens that mirror tailwind.config.js so non-Tailwind
 * libraries (chart-kit, status bar) can stay visually consistent.
 */
export const THEME = {
  light: {
    background: '#f8fafc',
    surface: '#ffffff',
    elevated: '#ffffff',
    text: '#0f172a',
    textMuted: '#64748b',
    border: '#e2e8f0',
    brand: '#7c5cff',
    brandSoft: '#ebe5ff',
    success: '#10b981',
    warning: '#f59e0b',
    danger: '#ef4444',
  },
  dark: {
    background: '#0f1115',
    surface: '#1a1d24',
    elevated: '#22262f',
    text: '#f8fafc',
    textMuted: '#94a3b8',
    border: '#2a2f3a',
    brand: '#9d83ff',
    brandSoft: '#2a2249',
    success: '#34d399',
    warning: '#fbbf24',
    danger: '#f87171',
  },
};
