import { MD3LightTheme } from 'react-native-paper';

// ─────────────────────────────────────────────────────────────────
// NutriStock mobil tasarım sistemi (Faz 3 / Sprint 3M).
//
// Web panelinin (nutristock-web/src/index.css @theme) token'larıyla
// BİREBİR aynı: endüstriyel yeşil/teal marka. Eski Material moru
// (#0e6e5c) tamamen terk edildi. Renk değeri gereken her yerde bu
// dosyadan içe aktarılır — bir daha hex gömülmez.
// ─────────────────────────────────────────────────────────────────

export const COLORS = {
  // Marka (web brand-* ile aynı)
  brand50:  '#ecf5f2',
  brand100: '#d5e9e3',
  brand200: '#acd3c8',
  brand300: '#7bb8a8',
  brand400: '#4d9c88',
  brand500: '#2a806c',
  brand600: '#0e6e5c',   // ana ton
  brand700: '#0b584a',
  brand800: '#0a463b',
  brand900: '#08382f',
  brand950: '#042019',

  // Nötrler (web ink-* ile aynı — yeşile hafif eğimli gri)
  ink50:  '#f6f8f7',
  ink100: '#e9edeb',
  ink200: '#d4dcd8',
  ink300: '#b0bcb6',
  ink400: '#84938c',
  ink500: '#64736c',
  ink600: '#4d5a54',
  ink700: '#3e4944',
  ink800: '#2b332f',
  ink900: '#1e2421',
  ink950: '#131816',

  // Semantik durumlar
  ok: '#1b7f4d',      okSoft: '#e4f2e9',
  warn: '#9a6a00',    warnSoft: '#f7eedd',
  crit: '#b3261e',    critSoft: '#f9e9e7',

  white: '#ffffff',
};

// React Native Paper MD3 teması — primary'yi marka yeşiline çeker.
// Böylece tüm Paper bileşenleri (Button, Chip, FAB, Appbar aksiyonları,
// Switch, RadioButton…) otomatik olarak yeni kimliğe döner.
export const paperTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: COLORS.brand600,
    onPrimary: COLORS.white,
    primaryContainer: COLORS.brand100,
    onPrimaryContainer: COLORS.brand900,
    secondary: COLORS.brand500,
    onSecondary: COLORS.white,
    secondaryContainer: COLORS.brand100,
    onSecondaryContainer: COLORS.brand800,
    tertiary: COLORS.brand700,
    background: COLORS.ink50,
    surface: COLORS.white,
    surfaceVariant: COLORS.ink100,
    onSurface: COLORS.ink900,
    onSurfaceVariant: COLORS.ink600,
    outline: COLORS.ink300,
    error: COLORS.crit,
    elevation: {
      ...MD3LightTheme.colors.elevation,
      level2: COLORS.white,
    },
  },
};

// Rol renkleri — web ROLE_TONE eşlemesiyle uyumlu (kategorik, marka değil).
export const ROLE_COLORS = {
  Admin:   { bg: COLORS.brand100, fg: COLORS.brand700 },
  Manager: { bg: COLORS.okSoft,   fg: COLORS.ok },
  Staff:   { bg: COLORS.ink100,   fg: COLORS.ink700 },
  Viewer:  { bg: COLORS.warnSoft, fg: COLORS.warn },
};
