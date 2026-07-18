import React, { useState, useCallback, useMemo } from 'react';
import { View, ScrollView, Alert, RefreshControl, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';

import ScreenHeader from '../components/common/ScreenHeader';
import SectionHeading from '../components/common/SectionHeading';
import SummaryCard from '../components/dashboard/SummaryCard';
import StockTrendChart from '../components/dashboard/StockTrendChart';
import LowStockAlertCard from '../components/dashboard/LowStockAlertCard';
import EmptyState from '../components/common/EmptyState';

import { api, dashboardApi, API_URL } from '../../src/api/client';
import { MOCK_TREND_7DAYS } from '../data/mockTrend';
import { formatCurrency } from '../utils/formatCurrency';
import { daysUntil } from '../utils/formatDate';

/**
 * DashboardScreen v2 (LIVE).
 *
 * Wires to the C# backend:
 *   • GET /api/Dashboard/summary  → totals + low-stock list
 *   • GET /api/Inventory          → product list (for the macro aggregate
 *                                   placeholder + alert detail cards)
 *
 * Macros aren't yet stored in the backend; we keep the "Macro Summary" card
 * but show "—" instead of mock numbers, so the user knows it's a placeholder.
 * Trend chart still uses MOCK_TREND_7DAYS because there's no /trend endpoint
 * yet — replace with `dashboardApi.get('/trend')` once it lands.
 */
const ICON_BY_NAME = {
  'Süt': '🥛', 'Salça': '🍅', 'Tavuk Göğsü': '🍗', 'Yoğurt': '🥛',
  'Yumurta': '🥚', 'Pirinç': '🍚', 'Zeytinyağı': '🫒', 'Ispanak': '🥬',
};
function iconFor(p) {
  if (!p) return '📦';
  const k = (p.name || '').trim();
  return ICON_BY_NAME[k] || '📦';
}

export default function DashboardScreen({ navigation }) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();

  const [summary, setSummary] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [sumRes, invRes] = await Promise.all([
        dashboardApi.get('/summary').catch(() => ({ data: null })),
        api.get('/').catch(() => ({ data: [] })),
      ]);
      setSummary(sumRes.data || null);
      setProducts(Array.isArray(invRes.data) ? invRes.data : []);
    } catch (e) {
      setError('Backend\'e ulaşılamadı (' + API_URL + ')');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Refetch each time tab regains focus + on first mount
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load();
  }, [load]);

  // ─── Derive display values ───
  const totalValue = summary?.totalInventoryValue ?? 0;
  const currency = summary?.currency || 'TRY';
  const totalProducts = summary?.totalProductCount ?? products.length;
  const activeLocations = summary?.activeLocationsCount ?? 0;

  // Build alert cards from API low-stock list, falling back to client-side
  // computation if the summary endpoint doesn't return any.
  const criticalItems = useMemo(() => {
    const apiLow = Array.isArray(summary?.lowStockProducts) ? summary.lowStockProducts : [];
    const enrichedFromApi = apiLow.map((p) => ({
      id: p.id,
      name: p.name,
      nameTr: p.name,
      icon: iconFor(p),
      quantity: p.totalQuantity,
      unit: p.unit,
      expiresAt: null, // /summary doesn't include nearest date — fall through
      shelfCode: p.shelfCode,
      warehouseName: p.warehouseName,
    }));

    // Also include items from full inventory expiring ≤ 7d, so we surface
    // soon-to-expire products even if they're above the low-stock threshold.
    const expiringSoon = products
      .map((p) => {
        const days = daysUntil(p.nearestExpirationDate);
        return { p, days };
      })
      .filter(({ days }) => days != null && days <= 7)
      .map(({ p }) => ({
        id: p.id,
        name: p.name,
        nameTr: p.name,
        icon: iconFor(p),
        quantity: p.totalQuantity,
        unit: p.unit,
        expiresAt: p.nearestExpirationDate,
        shelfCode: p.shelfCode,
        warehouseName: p.warehouseName,
      }));

    // Dedupe by id (low-stock list might overlap with soon-to-expire)
    const seen = new Set();
    const merged = [...enrichedFromApi, ...expiringSoon].filter((x) => {
      if (seen.has(x.id)) return false;
      seen.add(x.id);
      return true;
    });
    return merged;
  }, [summary, products]);

  // Greeting time-of-day
  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return t('dashboard.greetingMorning');
    if (h < 18) return t('dashboard.greetingAfternoon');
    return t('dashboard.greetingEvening');
  }, [t, i18n.language]);

  return (
    <View className="flex-1 bg-ink-50 dark:bg-surface-dark" style={{ paddingTop: insets.top }}>
      <ScreenHeader
        title={t('dashboard.title')}
        subtitle={greeting}
        rightActions={[
          {
            icon: 'bell-outline',
            badgeCount: criticalItems.length,
            onPress: () =>
              Alert.alert(
                t('dashboard.lowStock.title'),
                criticalItems.length === 0
                  ? t('common.empty')
                  : criticalItems.slice(0, 6).map((p) => '• ' + p.name).join('\n')
              ),
          },
        ]}
      />

      {loading && !summary && products.length === 0 ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#7c5cff" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#7c5cff" />
          }
        >
          {/* Summary cards */}
          <View className="flex-row px-5 mt-1" style={{ gap: 12 }}>
            <SummaryCard
              title={t('dashboard.summary.inventoryValue')}
              value={formatCurrency(totalValue, currency, i18n.language)}
              subtitle={totalProducts + ' SKU · ' + activeLocations + ' raf'}
              icon="cash-multiple"
              accent="brand"
            />
            <SummaryCard
              title={t('dashboard.summary.macroSummary')}
              value="—"
              subtitle="Backend desteği bekleniyor"
              icon="nutrition"
              accent="success"
            />
          </View>

          {/* Trend (mock for now — backend lacks /trend endpoint) */}
          <SectionHeading
            title={t('dashboard.trend.title')}
            subtitle={t('dashboard.trend.subtitle')}
          />
          <StockTrendChart labels={MOCK_TREND_7DAYS.labels} data={MOCK_TREND_7DAYS.data} />

          {/* Low / critical stock cards (LIVE from API) */}
          <SectionHeading
            title={t('dashboard.lowStock.title')}
            subtitle={t('dashboard.lowStock.subtitle')}
          />
          {error ? (
            <EmptyState icon="cloud-off-outline" title={t('common.retry')} hint={error} />
          ) : criticalItems.length === 0 ? (
            <EmptyState
              icon="check-circle-outline"
              title="Her şey yolunda"
              hint={t('dashboard.lowStock.subtitle')}
            />
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingLeft: 20, paddingRight: 8 }}
            >
              {criticalItems.map((p) => (
                <LowStockAlertCard
                  key={p.id}
                  product={p}
                  onPress={() => navigation?.navigate?.('Inventory')}
                />
              ))}
            </ScrollView>
          )}
        </ScrollView>
      )}
    </View>
  );
}
