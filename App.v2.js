// ─────────────────────────────────────────────────────────────────────
// App.js — NutriStock v2 entry point.
// NativeWind + i18n + theming + BottomSheetModalProvider for QuickEdit.
//
// Provider ordering matters:
//   GestureHandlerRootView → SafeAreaProvider → ThemeProvider
//     → BottomSheetModalProvider → StatusBar + RootNavigator
//
// gesture-handler must be outermost (Reanimated worklet root view).
// BottomSheetModalProvider sits above NavigationContainer so the QuickEdit
// sheet is reachable from any tab without leaking state.
// ─────────────────────────────────────────────────────────────────────
import './global.css';
import 'react-native-gesture-handler';
import './src_v2/i18n';

import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';

import { ThemeProvider, useTheme } from './src_v2/theme/ThemeProvider';
import RootNavigator from './src_v2/navigation/RootNavigator';

function ThemedShell() {
  const { isDark } = useTheme();
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <RootNavigator />
    </>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <BottomSheetModalProvider>
            <ThemedShell />
          </BottomSheetModalProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
