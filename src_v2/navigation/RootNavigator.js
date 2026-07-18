import React from 'react';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import DashboardScreen from '../screens/DashboardScreen';
import InventoryScreen from '../screens/InventoryScreen';
import TransactionsScreen from '../screens/TransactionsScreen';
import ProductFormScreen from '../screens/ProductFormScreen';
import { useTheme, THEME } from '../theme/ThemeProvider';

const Tab = createBottomTabNavigator();

// Each tab maps to an MCI icon name; centralizing this keeps the
// tabBarIcon callback below tiny.
const ICONS = {
  Dashboard:    'view-dashboard-outline',
  Inventory:    'package-variant-closed',
  Transactions: 'timeline-clock-outline',
  AddProduct:   'plus-circle-outline',
};

/**
 * RootNavigator
 *
 * Four bottom tabs:
 *   • Dashboard    — overview, value, macros, trend, alerts
 *   • Inventory    — search, list, swipe, quick edit
 *   • Transactions — chronological history feed
 *   • Add          — new product (the floating "+" action)
 *
 * Header is intentionally hidden on every tab; each screen renders its
 * own header (via ScreenHeader) so we can show contextual rightActions
 * (notification bell, search toggle, theme switcher etc.).
 */
export default function RootNavigator() {
  const { t } = useTranslation();
  const { isDark } = useTheme();
  const palette = isDark ? THEME.dark : THEME.light;

  const navTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
      background: palette.background,
      card: palette.elevated,
      text: palette.text,
      border: palette.border,
      primary: palette.brand,
    },
  };

  return (
    <NavigationContainer theme={navTheme}>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarActiveTintColor: palette.brand,
          tabBarInactiveTintColor: palette.textMuted,
          tabBarStyle: {
            backgroundColor: palette.elevated,
            borderTopColor: palette.border,
            paddingTop: 6,
            paddingBottom: 6,
            height: 64,
          },
          tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
          tabBarIcon: ({ color, size, focused }) => (
            <MaterialCommunityIcons
              name={ICONS[route.name] || 'circle-outline'}
              size={focused ? size + 2 : size}
              color={color}
            />
          ),
        })}
      >
        <Tab.Screen name="Dashboard"    component={DashboardScreen}    options={{ title: t('dashboard.title') }} />
        <Tab.Screen name="Inventory"    component={InventoryScreen}    options={{ title: t('inventory.title') }} />
        <Tab.Screen name="Transactions" component={TransactionsScreen} options={{ title: t('transactions.title') }} />
        <Tab.Screen name="AddProduct"   component={ProductFormScreen}  options={{ title: t('form.addProduct') }} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
