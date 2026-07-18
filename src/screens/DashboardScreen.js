import React, { useState, useCallback } from 'react';
import {
  StyleSheet,
  View,
  ScrollView,
  RefreshControl,
} from 'react-native';
import {
  Appbar,
  Card,
  Text,
  Chip,
  ActivityIndicator,
  Snackbar,
  Divider,
} from 'react-native-paper';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { dashboardApi, insightsApi, API_URL } from '../api/client';
import { useAuth } from '../auth/AuthContext';

// ───────────────────────────────────────────────────────────────────
// DashboardScreen — Sprint 3 live analytics view.
//
// Fetches /api/Dashboard/summary on every focus and exposes:
//   • Total Inventory Value (formatted with ₺ and tr-TR thousands)
//   • KPI grid: total products, active locations, low-stock count
//   • Distinct low-stock alert section that lists each at-risk product
//     with its location, formatted in attention-grabbing red/amber.
// ───────────────────────────────────────────────────────────────────

const CURRENCY_SYMBOL = { TRY: '₺', USD: '$', EUR: '€' };

function formatCurrency(value, currency) {
  const symbol = CURRENCY_SYMBOL[currency] || '₺';
  if (value == null || !Number.isFinite(Number(value))) {
    return symbol + '0,00';
  }
  // Turkish locale: thousands "." and decimal ","
  try {
    return (
      symbol +
      Number(value).toLocaleString('tr-TR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    );
  } catch (e) {
    return symbol + Number(value).toFixed(2);
  }
}

// ─── Sprint 5B helpers ───
const SEVERITY_STYLE = {
  danger:  { bg: '#ffebee', border: '#d32f2f', icon: 'alert-octagon',  chip: '#ffcdd2', chipText: '#b71c1c' },
  warning: { bg: '#fff3e0', border: '#ef6c00', icon: 'alert',          chip: '#ffe0b2', chipText: '#bf360c' },
  info:    { bg: '#e3f2fd', border: '#1565c0', icon: 'information',    chip: '#bbdefb', chipText: '#0d47a1' },
  success: { bg: '#e8f5e9', border: '#2e7d32', icon: 'check-circle',   chip: '#c8e6c9', chipText: '#1b5e20' },
};

function severityStyle(s) {
  return SEVERITY_STYLE[s] || SEVERITY_STYLE.info;
}

export default function DashboardScreen() {
  // ─── Sprint 5D ───
  const { user, logout } = useAuth();
  const navigation = useNavigation();

  const [summary, setSummary] = useState(null);
  // ─── Sprint 5B ───
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorVisible, setErrorVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const fetchSummary = useCallback(async () => {
    try {
      setErrorVisible(false);
      // Parallel: summary + insights. Promise.allSettled so a failure in one
      // doesn't block the other — the UI degrades gracefully.
      const [summaryRes, insightsRes] = await Promise.allSettled([
        dashboardApi.get('/summary'),
        insightsApi.get('/today'),
      ]);

      if (summaryRes.status === 'fulfilled') {
        setSummary(summaryRes.value.data || null);
      } else {
        setErrorMessage(
          'Dashboard verisi yuklenemedi (' + API_URL + '). Yenilemek icin asagi cekin.'
        );
        setErrorVisible(true);
      }

      if (insightsRes.status === 'fulfilled') {
        setInsights(insightsRes.value.data || null);
      } else {
        // Insights are optional — log but don't surface another snackbar.
        console.warn('Insights yüklenemedi:', insightsRes.reason?.message);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Refresh whenever the tab regains focus — so deletes/adds in other tabs
  // immediately move the numbers here.
  useFocusEffect(
    useCallback(() => {
      fetchSummary();
    }, [fetchSummary])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchSummary();
  }, [fetchSummary]);

  const totalValue = summary?.totalInventoryValue ?? 0;
  const currency = summary?.currency ?? 'TRY';
  const totalProducts = summary?.totalProductCount ?? 0;
  const activeLocations = summary?.activeLocationsCount ?? 0;
  const lowStock = Array.isArray(summary?.lowStockProducts)
    ? summary.lowStockProducts
    : [];
  const lowStockCount = lowStock.length;

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.Content
          title="Dashboard"
          subtitle={
            user
              ? (user.fullName || user.username) + ' · ' + (user.role || '')
              : (summary ? 'Canli veriler' : 'Yukleniyor...')
          }
        />
        <Appbar.Action icon="refresh" onPress={onRefresh} />
        <Appbar.Action
          icon="cog-outline"
          onPress={function () {
            // Faz 3A düzeltmesi: Dashboard, Tab navigator'ın doğrudan ekranı;
            // Documents kardeş sekme. getParent() kök olduğu için undefined
            // dönüyordu → hiçbir şey açılmıyordu. Doğrusu doğrudan navigate:
            // Documents sekmesine geç, iç stack'te Settings'i aç.
            if (navigation && navigation.navigate) {
              navigation.navigate('Documents', { screen: 'Settings' });
            }
          }}
          accessibilityLabel="Ayarlar"
        />
      </Appbar.Header>

      {loading && !summary ? (
        <View style={styles.centerContent}>
          <ActivityIndicator animating size="large" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={['#0e6e5c']}
            />
          }
        >
          {/* Hero: Total Inventory Value */}
          <Card style={styles.heroCard} mode="elevated">
            <Card.Content>
              <View style={styles.heroBadgeRow}>
                <Chip
                  icon="cash-multiple"
                  compact
                  style={styles.previewChip}
                  textStyle={styles.previewChipText}
                >
                  Toplam Envanter Degeri
                </Chip>
              </View>
              <Text style={styles.heroValue}>
                {formatCurrency(totalValue, currency)}
              </Text>
              <Text style={styles.heroBody}>
                Stoktaki tum partilerin satis degerinin toplami.
                Birim fiyat: Add Stock ekranindan girilir.
              </Text>
            </Card.Content>
          </Card>

          {/* KPI grid */}
          <View style={styles.kpiRow}>
            <Card style={styles.kpiCard} mode="elevated">
              <Card.Content>
                <Text variant="labelMedium" style={styles.kpiLabel}>
                  Toplam Urun
                </Text>
                <Text variant="headlineMedium" style={styles.kpiNumber}>
                  {totalProducts}
                </Text>
                <Text style={styles.kpiHint}>kayitli urun</Text>
              </Card.Content>
            </Card>

            <Card style={styles.kpiCard} mode="elevated">
              <Card.Content>
                <Text variant="labelMedium" style={styles.kpiLabel}>
                  Aktif Konum
                </Text>
                <Text variant="headlineMedium" style={styles.kpiNumber}>
                  {activeLocations}
                </Text>
                <Text style={styles.kpiHint}>raf kullaniliyor</Text>
              </Card.Content>
            </Card>
          </View>

          <View style={styles.kpiRow}>
            <Card
              style={[
                styles.kpiCard,
                lowStockCount > 0 && styles.kpiCardDanger,
              ]}
              mode="elevated"
            >
              <Card.Content>
                <Text variant="labelMedium" style={styles.kpiLabel}>
                  Dusuk Stok
                </Text>
                <Text
                  variant="headlineMedium"
                  style={[
                    styles.kpiNumber,
                    lowStockCount > 0 && styles.danger,
                  ]}
                >
                  {lowStockCount}
                </Text>
                <Text
                  style={[
                    styles.kpiHint,
                    lowStockCount > 0 && styles.kpiHintDanger,
                  ]}
                >
                  {'< 10 birim'}
                </Text>
              </Card.Content>
            </Card>

            <Card style={styles.kpiCard} mode="elevated">
              <Card.Content>
                <Text variant="labelMedium" style={styles.kpiLabel}>
                  Para Birimi
                </Text>
                <Text variant="headlineMedium" style={styles.kpiNumber}>
                  {CURRENCY_SYMBOL[currency] || '₺'}
                </Text>
                <Text style={styles.kpiHint}>{currency}</Text>
              </Card.Content>
            </Card>
          </View>

          {/* Low-stock alert section */}
          <Card
            style={[
              styles.alertCard,
              lowStockCount === 0 && styles.alertCardCalm,
            ]}
            mode="elevated"
          >
            <Card.Content>
              <View style={styles.alertHeaderRow}>
                <Chip
                  icon={lowStockCount > 0 ? 'alert' : 'check-circle'}
                  compact
                  style={[
                    styles.alertChip,
                    lowStockCount === 0 && styles.alertChipCalm,
                  ]}
                  textStyle={[
                    styles.alertChipText,
                    lowStockCount === 0 && styles.alertChipTextCalm,
                  ]}
                >
                  {lowStockCount > 0
                    ? lowStockCount + ' urun azaliyor'
                    : 'Tum stoklar saglikli'}
                </Chip>
              </View>

              <Text variant="titleMedium" style={styles.alertTitle}>
                Dusuk Stok Uyarilari
              </Text>

              {lowStockCount === 0 ? (
                <Text style={styles.alertEmptyText}>
                  Su an her urun guvenli seviyenin uzerinde. Yeni kayitlar geldikce
                  burada gosterilir.
                </Text>
              ) : (
                <View>
                  {lowStock.map((p, idx) => (
                    <View key={p.id}>
                      {idx > 0 ? <Divider style={styles.alertDivider} /> : null}
                      <View style={styles.alertRow}>
                        <View style={styles.alertRowMain}>
                          <Text style={styles.alertProductName}>{p.name}</Text>
                          <Text style={styles.alertProductMeta}>
                            {(p.warehouseName ? p.warehouseName + ' - ' : '') +
                              (p.shelfCode || 'Konum yok')}
                          </Text>
                        </View>
                        <View style={styles.alertRowQty}>
                          <Text style={styles.alertQtyValue}>
                            {Number(p.totalQuantity)}
                          </Text>
                          <Text style={styles.alertQtyUnit}>{p.unit}</Text>
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </Card.Content>
          </Card>

          {/* ─── Sprint 5B: Bugün ───────────────────────────── */}
          {insights ? (
            <Card style={styles.todayCard} mode="elevated">
              <Card.Content>
                <View style={styles.todayHeader}>
                  <Chip
                    icon="calendar-today"
                    compact
                    style={styles.todayChip}
                    textStyle={styles.todayChipText}
                  >
                    Bugün
                  </Chip>
                </View>
                <View style={styles.todayRow}>
                  <View style={styles.todayCell}>
                    <Text style={styles.todayValueGood}>
                      {formatCurrency(insights.todayPurchaseValue, insights.currency)}
                    </Text>
                    <Text style={styles.todayLabel}>alındı</Text>
                    <Text style={styles.todaySub}>
                      {insights.todayPurchaseCount} işlem
                    </Text>
                  </View>
                  <View style={styles.todayCell}>
                    <Text style={styles.todayValueBad}>
                      {formatCurrency(insights.todayConsumptionValue, insights.currency)}
                    </Text>
                    <Text style={styles.todayLabel}>tüketildi</Text>
                    <Text style={styles.todaySub}>
                      {insights.todayConsumptionCount} işlem
                    </Text>
                  </View>
                  <View style={styles.todayCell}>
                    <Text style={styles.todayValueNeutral}>
                      {insights.productsAddedToday}
                    </Text>
                    <Text style={styles.todayLabel}>yeni ürün</Text>
                    <Text style={styles.todaySub}>kataloga</Text>
                  </View>
                </View>
                <Divider style={styles.todayDivider} />
                <View style={styles.weekRow}>
                  <Text style={styles.weekText}>
                    Son 7 gün:{' '}
                    <Text style={styles.weekTextGood}>
                      {formatCurrency(insights.last7DaysPurchaseValue, insights.currency)}
                    </Text>
                    {' alım, '}
                    <Text style={styles.weekTextBad}>
                      {formatCurrency(insights.last7DaysConsumptionValue, insights.currency)}
                    </Text>
                    {' tüketim'}
                  </Text>
                </View>
              </Card.Content>
            </Card>
          ) : null}

          {/* ─── Sprint 5B: Akıllı Tavsiyeler ─────────────────── */}
          {insights && Array.isArray(insights.recommendations) ? (
            <View style={styles.recommendationsBlock}>
              <View style={styles.recHeaderRow}>
                <Text style={styles.recHeading}>Akıllı Tavsiyeler</Text>
                {insights.recommendations.length > 0 ? (
                  <View style={styles.recCountRow}>
                    {insights.criticalAlertCount > 0 ? (
                      <Chip
                        icon="alert-octagon"
                        compact
                        style={styles.recCountDanger}
                        textStyle={styles.recCountDangerText}
                      >
                        {insights.criticalAlertCount} kritik
                      </Chip>
                    ) : null}
                    {insights.warningAlertCount > 0 ? (
                      <Chip
                        icon="alert"
                        compact
                        style={[styles.recCountWarn, { marginLeft: 6 }]}
                        textStyle={styles.recCountWarnText}
                      >
                        {insights.warningAlertCount} uyarı
                      </Chip>
                    ) : null}
                  </View>
                ) : null}
              </View>

              {insights.recommendations.length === 0 ? (
                <Card style={styles.recEmptyCard} mode="elevated">
                  <Card.Content>
                    <View style={styles.recEmptyRow}>
                      <Chip
                        icon="check-circle"
                        compact
                        style={styles.recEmptyChip}
                        textStyle={styles.recEmptyChipText}
                      >
                        Her şey yolunda
                      </Chip>
                    </View>
                    <Text style={styles.recEmptyText}>
                      Şu an aksiyon gerektiren bir durum yok. Yeni hareketler
                      olduğunda burası güncellenir.
                    </Text>
                  </Card.Content>
                </Card>
              ) : (
                insights.recommendations.slice(0, 8).map((rec) => {
                  const s = severityStyle(rec.severity);
                  return (
                    <Card
                      key={rec.id}
                      style={[
                        styles.recCard,
                        { backgroundColor: s.bg, borderLeftColor: s.border },
                      ]}
                      mode="elevated"
                    >
                      <Card.Content>
                        <View style={styles.recCardHeader}>
                          <Chip
                            icon={s.icon}
                            compact
                            style={[styles.recSeverityChip, { backgroundColor: s.chip }]}
                            textStyle={[styles.recSeverityChipText, { color: s.chipText }]}
                          >
                            {rec.severity.toUpperCase()}
                          </Chip>
                          {rec.daysHorizon != null && rec.daysHorizon >= 0 ? (
                            <Text style={styles.recDays}>
                              {rec.daysHorizon} gün
                            </Text>
                          ) : null}
                        </View>
                        <Text style={styles.recTitle}>{rec.title}</Text>
                        <Text style={styles.recBody}>{rec.body}</Text>
                      </Card.Content>
                    </Card>
                  );
                })
              )}
            </View>
          ) : null}

          <Text style={styles.footerNote}>
            Veriler her sekme ziyaretinde otomatik yenilenir.
          </Text>
        </ScrollView>
      )}

      <Snackbar
        visible={errorVisible}
        onDismiss={() => setErrorVisible(false)}
        action={{ label: 'Retry', onPress: fetchSummary }}
      >
        {errorMessage}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f4f4' },
  centerContent: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { padding: 16, paddingBottom: 48 },

  // Hero
  heroCard: {
    marginBottom: 16,
    backgroundColor: '#ffffff',
    borderLeftWidth: 4,
    borderLeftColor: '#0e6e5c',
  },
  heroBadgeRow: { flexDirection: 'row', marginBottom: 8 },
  previewChip: { backgroundColor: '#d5e9e3', alignSelf: 'flex-start' },
  previewChipText: { color: '#0b584a', fontSize: 12 },
  heroValue: {
    fontSize: 36,
    fontWeight: '800',
    color: '#1a237e',
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  heroBody: { color: '#555', lineHeight: 20 },

  // KPIs
  kpiRow: { flexDirection: 'row', marginBottom: 12 },
  kpiCard: { flex: 1, marginHorizontal: 4, backgroundColor: '#ffffff' },
  kpiCardDanger: {
    backgroundColor: '#fff3e0',
    borderLeftWidth: 4,
    borderLeftColor: '#ef6c00',
  },
  kpiLabel: { color: '#888', marginBottom: 4 },
  kpiNumber: { fontWeight: 'bold', color: '#333' },
  kpiHint: { color: '#aaa', fontSize: 11, marginTop: 4 },
  kpiHintDanger: { color: '#bf360c' },
  warn: { color: '#ef6c00' },
  danger: { color: '#d32f2f' },

  // Low-stock alert section
  alertCard: {
    marginTop: 8,
    marginBottom: 16,
    backgroundColor: '#ffebee',
    borderLeftWidth: 4,
    borderLeftColor: '#d32f2f',
  },
  alertCardCalm: {
    backgroundColor: '#e8f5e9',
    borderLeftColor: '#2e7d32',
  },
  alertHeaderRow: { flexDirection: 'row', marginBottom: 8 },
  alertChip: { backgroundColor: '#ffcdd2', alignSelf: 'flex-start' },
  alertChipText: { color: '#b71c1c', fontSize: 12, fontWeight: '600' },
  alertChipCalm: { backgroundColor: '#c8e6c9' },
  alertChipTextCalm: { color: '#1b5e20' },
  alertTitle: { fontWeight: '700', color: '#222', marginBottom: 8 },
  alertEmptyText: { color: '#444', lineHeight: 20 },

  alertDivider: { marginVertical: 8, backgroundColor: '#ef9a9a' },
  alertRow: { flexDirection: 'row', alignItems: 'center' },
  alertRowMain: { flex: 1, marginRight: 12 },
  alertProductName: { fontWeight: '700', color: '#222', fontSize: 15 },
  alertProductMeta: { color: '#6d4c41', fontSize: 12, marginTop: 2 },
  alertRowQty: { alignItems: 'flex-end' },
  alertQtyValue: { fontWeight: '800', fontSize: 22, color: '#b71c1c' },
  alertQtyUnit: { color: '#b71c1c', fontSize: 11 },

  footerNote: {
    textAlign: 'center',
    color: '#888',
    fontSize: 12,
    marginTop: 8,
  },

  // ─── Sprint 5B: Today's mini-bar ───
  todayCard: {
    marginBottom: 16,
    backgroundColor: '#ffffff',
    borderLeftWidth: 4,
    borderLeftColor: '#1565c0',
  },
  todayHeader: { flexDirection: 'row', marginBottom: 8 },
  todayChip: { backgroundColor: '#bbdefb', alignSelf: 'flex-start' },
  todayChipText: { color: '#0d47a1', fontSize: 12, fontWeight: '600' },
  todayRow: { flexDirection: 'row', justifyContent: 'space-around', marginVertical: 4 },
  todayCell: { flex: 1, alignItems: 'center' },
  todayValueGood: { fontSize: 18, fontWeight: '800', color: '#1b5e20' },
  todayValueBad: { fontSize: 18, fontWeight: '800', color: '#b71c1c' },
  todayValueNeutral: { fontSize: 22, fontWeight: '800', color: '#1a237e' },
  todayLabel: { color: '#444', fontSize: 11, marginTop: 2 },
  todaySub: { color: '#999', fontSize: 10 },
  todayDivider: { marginVertical: 8 },
  weekRow: { flexDirection: 'row', justifyContent: 'center' },
  weekText: { color: '#555', fontSize: 12 },
  weekTextGood: { color: '#1b5e20', fontWeight: '700' },
  weekTextBad: { color: '#b71c1c', fontWeight: '700' },

  // ─── Sprint 5B: Recommendations ───
  recommendationsBlock: { marginBottom: 16 },
  recHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  recHeading: { fontWeight: '700', fontSize: 16, color: '#222' },
  recCountRow: { flexDirection: 'row' },
  recCountDanger: { backgroundColor: '#ffcdd2' },
  recCountDangerText: { color: '#b71c1c', fontSize: 11, fontWeight: '600' },
  recCountWarn: { backgroundColor: '#ffe0b2' },
  recCountWarnText: { color: '#bf360c', fontSize: 11, fontWeight: '600' },

  recCard: {
    marginBottom: 8,
    borderLeftWidth: 4,
  },
  recCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  recSeverityChip: { alignSelf: 'flex-start' },
  recSeverityChipText: { fontSize: 10, fontWeight: '700' },
  recDays: { color: '#666', fontSize: 11, fontWeight: '600' },
  recTitle: { fontWeight: '700', color: '#222', fontSize: 14, marginBottom: 4 },
  recBody: { color: '#444', fontSize: 12, lineHeight: 17 },

  recEmptyCard: {
    backgroundColor: '#e8f5e9',
    borderLeftWidth: 4,
    borderLeftColor: '#2e7d32',
  },
  recEmptyRow: { flexDirection: 'row', marginBottom: 6 },
  recEmptyChip: { backgroundColor: '#c8e6c9', alignSelf: 'flex-start' },
  recEmptyChipText: { color: '#1b5e20', fontSize: 12, fontWeight: '600' },
  recEmptyText: { color: '#444', lineHeight: 19, fontSize: 13 },
});
