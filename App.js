import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Provider as PaperProvider, ActivityIndicator, Text } from 'react-native-paper';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import DashboardScreen from './src/screens/DashboardScreen';
import InventoryScreen from './src/screens/InventoryScreen';
import AddStockScreen from './src/screens/AddStockScreen';
import ReportsScreen from './src/screens/ReportsScreen';
import DocumentsScreen from './src/screens/DocumentsScreen';
import NewDocumentScreen from './src/screens/NewDocumentScreen';
import DocumentDetailScreen from './src/screens/DocumentDetailScreen';
import StocktakeScreen from './src/screens/StocktakeScreen';
import ZoneReportScreen from './src/screens/ZoneReportScreen';
import AnalyticsScreen from './src/screens/AnalyticsScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import LabelPrintScreen from './src/screens/LabelPrintScreen';
import PartiesListScreen from './src/screens/PartiesListScreen';
import PartyDetailScreen from './src/screens/PartyDetailScreen';
import LoginScreen from './src/screens/LoginScreen';
import ChangePasswordScreen from './src/screens/ChangePasswordScreen';
import UserManagementScreen from './src/screens/UserManagementScreen';
import WarehouseManagementScreen from './src/screens/WarehouseManagementScreen';
import TransferScreen from './src/screens/TransferScreen';
import CategoryManagementScreen from './src/screens/CategoryManagementScreen';
import AuditLogScreen from './src/screens/AuditLogScreen';
import EntegrasyonScreen from './src/screens/EntegrasyonScreen';
import SktRaporScreen from './src/screens/SktRaporScreen';
import FinansScreen from './src/screens/FinansScreen';
import PurchaseOrdersScreen from './src/screens/PurchaseOrdersScreen';
import NewPurchaseOrderScreen from './src/screens/NewPurchaseOrderScreen';
import PurchaseOrderDetailScreen from './src/screens/PurchaseOrderDetailScreen';
import StocktakeSessionsScreen from './src/screens/StocktakeSessionsScreen';
import StocktakeSessionDetailScreen from './src/screens/StocktakeSessionDetailScreen';

import { AuthProvider, useAuth } from './src/auth/AuthContext';
import { usePermissions } from './src/auth/permissions';
// Faz 3 (Sprint 3M): web ile aynı yeşil/teal kimlik.
import { COLORS, paperTheme } from './src/theme/theme';

// ───────────────────────────────────────────────────────────────────
// App.js is intentionally thin: it wires up auth + navigation.
//
// Sprint 5D — gate the tab navigator behind auth:
//   • booting → splash spinner (we're hydrating AsyncStorage)
//   • !token   → LoginScreen
//   • token    → Tab Navigator (Dashboard / Inventory / Add / Reports)
//
// Tab order is chosen for a typical kitchen-floor workflow:
//   1. Dashboard  — glance at health (live KPIs + low-stock alerts)
//   2. Inventory  — the daily-driver list
//   3. Add Stock  — the act of putting new stuff in
//   4. Reports    — Sprint 5A monthly Z-Report (alım/tüketim/durum)
// ───────────────────────────────────────────────────────────────────
const Tab = createBottomTabNavigator();
const DocsStack = createNativeStackNavigator();
const ReportsStack = createNativeStackNavigator();

const ICONS = {
  Dashboard: 'view-dashboard-outline',
  Inventory: 'package-variant-closed',
  AddStock: 'plus-box-outline',
  Reports: 'chart-line',
  Documents: 'file-document-multiple-outline',
};

// Sprint 10: Belgeler sekmesi içinde Stack — DocumentsList ↔ NewDocument.
// Document detay ekranı sonraki sprintte gelecek; şimdilik sadece liste +
// yeni belge formu var.
function DocumentsStackNavigator() {
  return (
    <DocsStack.Navigator screenOptions={{ headerShown: false }}>
      <DocsStack.Screen name="DocumentsList" component={DocumentsScreen} />
      <DocsStack.Screen name="NewDocument" component={NewDocumentScreen} />
      <DocsStack.Screen name="DocumentDetail" component={DocumentDetailScreen} />
      <DocsStack.Screen name="Stocktake" component={StocktakeScreen} />
      <DocsStack.Screen name="Settings" component={SettingsScreen} />
      <DocsStack.Screen name="ChangePassword" component={ChangePasswordScreen} />
      <DocsStack.Screen name="UserManagement" component={UserManagementScreen} />
      <DocsStack.Screen name="Warehouses" component={WarehouseManagementScreen} />
      <DocsStack.Screen name="Transfer" component={TransferScreen} />
      <DocsStack.Screen name="Categories" component={CategoryManagementScreen} />
      <DocsStack.Screen name="AuditLog" component={AuditLogScreen} />
      <DocsStack.Screen name="Entegrasyon" component={EntegrasyonScreen} />
      <DocsStack.Screen name="SktRapor" component={SktRaporScreen} />
      <DocsStack.Screen name="Finans" component={FinansScreen} />
      <DocsStack.Screen name="PurchaseOrders" component={PurchaseOrdersScreen} />
      <DocsStack.Screen name="NewPurchaseOrder" component={NewPurchaseOrderScreen} />
      <DocsStack.Screen name="PurchaseOrderDetail" component={PurchaseOrderDetailScreen} />
      <DocsStack.Screen name="StocktakeSessions" component={StocktakeSessionsScreen} />
      <DocsStack.Screen name="StocktakeSessionDetail" component={StocktakeSessionDetailScreen} />
      <DocsStack.Screen name="LabelPrint" component={LabelPrintScreen} />
      <DocsStack.Screen name="PartiesList" component={PartiesListScreen} />
      <DocsStack.Screen name="PartyDetail" component={PartyDetailScreen} />
    </DocsStack.Navigator>
  );
}

// Sprint 12: Z-Rapor sekmesi içinde Stack — MonthlyZ ↔ ZoneReport ↔ Analytics.
function ReportsStackNavigator() {
  return (
    <ReportsStack.Navigator screenOptions={{ headerShown: false }}>
      <ReportsStack.Screen name="MonthlyZ"   component={ReportsScreen} />
      <ReportsStack.Screen name="ZoneReport" component={ZoneReportScreen} />
      <ReportsStack.Screen name="Analytics"  component={AnalyticsScreen} />
    </ReportsStack.Navigator>
  );
}

function MainTabs() {
  // Faz 1: Viewer salt-okunur — stok girişi sekmesi hiç görünmez.
  // (Backend policy'leri asıl kilit; bu sadece temiz UX.)
  const { canOperate } = usePermissions();

  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarActiveTintColor: COLORS.brand600,
          tabBarInactiveTintColor: '#888',
          tabBarStyle: { paddingBottom: 4, paddingTop: 4, height: 60 },
          tabBarLabelStyle: { fontSize: 11 },
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name={ICONS[route.name] || 'circle-outline'}
              size={size}
              color={color}
            />
          ),
        })}
      >
        <Tab.Screen
          name="Dashboard"
          component={DashboardScreen}
          options={{ title: 'Dashboard' }}
        />
        <Tab.Screen
          name="Inventory"
          component={InventoryScreen}
          options={{ title: 'Inventory' }}
        />
        {canOperate && (
          <Tab.Screen
            name="AddStock"
            component={AddStockScreen}
            options={{ title: 'Add Stock' }}
          />
        )}
        <Tab.Screen
          name="Documents"
          component={DocumentsStackNavigator}
          options={{ title: 'Belgeler' }}
        />
        <Tab.Screen
          name="Reports"
          component={ReportsStackNavigator}
          options={{ title: 'Z-Rapor' }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
}

// Splash shown only on cold start while AuthContext hydrates AsyncStorage.
function SplashScreen() {
  return (
    <View style={styles.splash}>
      <View style={styles.logoBubble}>
        <Text style={styles.logoText}>NS</Text>
      </View>
      <Text style={styles.brand}>NutriStock</Text>
      <ActivityIndicator style={{ marginTop: 16 }} />
    </View>
  );
}

// Decides whether to show splash / login / change-password / onboarding / tabs.
function Gate() {
  const { booting, token, user, companyProfile, setCompanyProfile } = useAuth();
  if (booting) return <SplashScreen />;
  if (!token) return <LoginScreen />;
  // Faz 0: geçici parolayla girildi → önce parola değişimi, uygulama sonra.
  if (user && user.mustChangePassword) {
    return <ChangePasswordScreen forced />;
  }
  // Sprint 15: bilinmeyen → splash, false → onboarding, obj → ana navigator
  if (companyProfile === null) return <SplashScreen />;
  if (companyProfile === false) {
    return <OnboardingScreen onComplete={function (p) { setCompanyProfile(p); }} />;
  }
  return <MainTabs />;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <PaperProvider theme={paperTheme}>
        <AuthProvider>
          <Gate />
        </AuthProvider>
      </PaperProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: COLORS.ink50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoBubble: {
    width: 72,
    height: 72,
    borderRadius: 18,
    backgroundColor: COLORS.brand600,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  logoText: {
    color: COLORS.white,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 1,
  },
  brand: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.ink900,
    marginTop: 4,
  },
});
