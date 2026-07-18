import React, { useState, useCallback, useMemo } from 'react';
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
  IconButton,
} from 'react-native-paper';
import { useFocusEffect } from '@react-navigation/native';
import { reportsApi, API_URL } from '../api/client';

// ───────────────────────────────────────────────────────────────────
// ReportsScreen — Sprint 5A monthly Z-Report.
//
// Three sections the professor asked for, in this order:
//
//   1) Hero "Net Değişim"  — purchases minus consumption for the month.
//      Color-coded: green (net acquisition) vs. red (net depletion).
//
//   2) 3-up KPIs            — Alımlar / Tüketim / Mevcut envanter değeri.
//
//   3) Detail rows + tops   — batch counts, top 5 purchased, top 5
//                             consumed, low-stock + expiring-soon flags.
//
// Month navigator at the top of the scroll. Arrows step ±1 month, the
// current selection is shown as a Chip. Clicking the chip resets to
// "this month".
// ───────────────────────────────────────────────────────────────────

const TR_MONTHS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

function formatTRY(value) {
  if (value == null || !Number.isFinite(Number(value))) return '₺0,00';
  try {
    return (
      '₺' +
      Number(value).toLocaleString('tr-TR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    );
  } catch (e) {
    return '₺' + Number(value).toFixed(2);
  }
}

function formatInt(value) {
  if (value == null || !Number.isFinite(Number(value))) return '0';
  return Number(value).toLocaleString('tr-TR');
}

export default function ReportsScreen({ navigation }) {
  // Today's anchor (UTC) — used to default the picker and clamp Next button
  const today = useMemo(() => new Date(), []);

  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1);  // 1-12

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorVisible, setErrorVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const fetchReport = useCallback(async (y, m) => {
    try {
      setErrorVisible(false);
      const res = await reportsApi.get('/monthly', { params: { year: y, month: m } });
      setReport(res.data || null);
    } catch (err) {
      setErrorMessage(
        'Z-Raporu yüklenemedi (' + API_URL + '). Yenilemek için aşağı çekin.'
      );
      setErrorVisible(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchReport(year, month);
    }, [fetchReport, year, month])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchReport(year, month);
  }, [fetchReport, year, month]);

  // ─── Month navigation helpers ──────────────────────────────────────
  const goPrev = () => {
    setLoading(true);
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const goNext = () => {
    // Don't allow scrolling past the current month — no data exists there.
    const isCurrent =
      year === today.getFullYear() && month === today.getMonth() + 1;
    if (isCurrent) return;
    setLoading(true);
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const resetToCurrent = () => {
    setLoading(true);
    setYear(today.getFullYear());
    setMonth(today.getMonth() + 1);
  };

  // ─── Derived display values ────────────────────────────────────────
  const periodLabel =
    report?.periodLabel || (TR_MONTHS[month - 1] + ' ' + year);

  const totalPurchaseValue = report?.totalPurchaseValue ?? 0;
  const totalConsumptionValue = report?.totalConsumptionValue ?? 0;
  const currentInventoryValue = report?.currentInventoryValue ?? 0;
  const netValueChange = report?.netValueChange ?? 0;
  const purchaseBatchCount = report?.purchaseBatchCount ?? 0;
  const consumptionTxCount = report?.consumptionTransactionCount ?? 0;
  const totalPurchaseQty = report?.totalPurchaseQuantity ?? 0;
  const totalConsumptionQty = report?.totalConsumptionQuantity ?? 0;
  const lowStockCount = report?.lowStockProductCount ?? 0;
  const expiringSoonCount = report?.expiringSoonBatchCount ?? 0;
  const inStockCount = report?.inStockProductCount ?? 0;
  const totalProductCount = report?.totalProductCount ?? 0;

  const topPurchased = Array.isArray(report?.topPurchasedProducts)
    ? report.topPurchasedProducts
    : [];
  const topConsumed = Array.isArray(report?.topConsumedProducts)
    ? report.topConsumedProducts
    : [];

  const isNetPositive = netValueChange >= 0;
  const netIsZero = netValueChange === 0;

  const isCurrentMonth =
    year === today.getFullYear() && month === today.getMonth() + 1;

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.Content
          title="Aylık Z-Raporu"
          subtitle={report ? periodLabel : 'Yükleniyor...'}
        />
        {/* Faz 4A: ileri analiz (ABC/devir/değerleme) kısayolu */}
        <Appbar.Action
          icon="chart-box-outline"
          onPress={function () {
            if (navigation && navigation.navigate) {
              navigation.navigate('Analytics');
            }
          }}
          accessibilityLabel="Analiz"
        />
        {/* Sprint 12: Şantiye/Bölge raporu kısayolu */}
        <Appbar.Action
          icon="map-marker-multiple"
          onPress={function () {
            if (navigation && navigation.navigate) {
              navigation.navigate('ZoneReport');
            }
          }}
          accessibilityLabel="Santiye raporu"
        />
        <Appbar.Action icon="refresh" onPress={onRefresh} />
      </Appbar.Header>

      {/* ─── Month navigator ───────────────────────────────────────── */}
      <View style={styles.navRow}>
        <IconButton icon="chevron-left" mode="contained-tonal" onPress={goPrev} />
        <Chip
          icon="calendar-month"
          onPress={resetToCurrent}
          style={styles.monthChip}
          textStyle={styles.monthChipText}
        >
          {periodLabel}
        </Chip>
        <IconButton
          icon="chevron-right"
          mode="contained-tonal"
          onPress={goNext}
          disabled={isCurrentMonth}
        />
      </View>

      {loading && !report ? (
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
          {/* ─── Hero: Net value change ───────────────────────────── */}
          <Card
            style={[
              styles.heroCard,
              isNetPositive ? styles.heroPositive : styles.heroNegative,
            ]}
            mode="elevated"
          >
            <Card.Content>
              <View style={styles.heroBadgeRow}>
                <Chip
                  icon={
                    netIsZero
                      ? 'equal'
                      : isNetPositive
                      ? 'trending-up'
                      : 'trending-down'
                  }
                  compact
                  style={[
                    styles.heroChip,
                    isNetPositive ? styles.heroChipGood : styles.heroChipBad,
                  ]}
                  textStyle={[
                    styles.heroChipText,
                    isNetPositive
                      ? styles.heroChipTextGood
                      : styles.heroChipTextBad,
                  ]}
                >
                  {netIsZero
                    ? 'Hareket yok'
                    : isNetPositive
                    ? 'Net Alım'
                    : 'Net Tüketim'}
                </Chip>
              </View>
              <Text style={styles.heroLabel}>Net Değişim</Text>
              <Text
                style={[
                  styles.heroValue,
                  isNetPositive ? styles.textGood : styles.textBad,
                ]}
              >
                {isNetPositive ? '+' : ''}
                {formatTRY(netValueChange)}
              </Text>
              <Text style={styles.heroBody}>
                Bu ay aldıklarımızdan harcadıklarımızı çıkardığımızda kalan
                değişim. Pozitif değer dolaba para gönderdiğimizi, negatif
                değer raftan tüketildiğini gösterir.
              </Text>
            </Card.Content>
          </Card>

          {/* ─── Section heading: Ne aldık? ─────────────────────── */}
          <Text style={styles.sectionTitle}>Bu Ay Ne Aldık?</Text>
          <Card style={styles.detailCard} mode="elevated">
            <Card.Content>
              <View style={styles.bigMetricRow}>
                <View style={styles.bigMetric}>
                  <Text style={styles.bigMetricValue}>
                    {formatTRY(totalPurchaseValue)}
                  </Text>
                  <Text style={styles.bigMetricLabel}>Toplam Harcama</Text>
                </View>
                <View style={styles.smallMetric}>
                  <Text style={styles.smallMetricValue}>{formatInt(purchaseBatchCount)}</Text>
                  <Text style={styles.smallMetricLabel}>parti girişi</Text>
                </View>
                <View style={styles.smallMetric}>
                  <Text style={styles.smallMetricValue}>
                    {formatInt(totalPurchaseQty)}
                  </Text>
                  <Text style={styles.smallMetricLabel}>birim alındı</Text>
                </View>
              </View>

              <Divider style={styles.sectionDivider} />
              <Text style={styles.subSectionTitle}>En Çok Harcanan 5 Ürün</Text>
              {topPurchased.length === 0 ? (
                <Text style={styles.emptyText}>Bu ay alım yok.</Text>
              ) : (
                topPurchased.map((p, idx) => (
                  <View key={p.productId}>
                    {idx > 0 ? <Divider style={styles.rowDivider} /> : null}
                    <View style={styles.lineRow}>
                      <View style={styles.lineMain}>
                        <Text style={styles.lineName} numberOfLines={1}>
                          {p.productName}
                        </Text>
                        <Text style={styles.lineMeta}>
                          {formatInt(p.quantity)} {p.unit?.toLowerCase()}
                        </Text>
                      </View>
                      <Text style={styles.lineValueGood}>
                        {formatTRY(p.value)}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </Card.Content>
          </Card>

          {/* ─── Section heading: Ne harcadık? ────────────────────── */}
          <Text style={styles.sectionTitle}>Bu Ay Ne Harcadık?</Text>
          <Card style={styles.detailCard} mode="elevated">
            <Card.Content>
              <View style={styles.bigMetricRow}>
                <View style={styles.bigMetric}>
                  <Text style={styles.bigMetricValueBad}>
                    {formatTRY(totalConsumptionValue)}
                  </Text>
                  <Text style={styles.bigMetricLabel}>Toplam Tüketim Değeri</Text>
                </View>
                <View style={styles.smallMetric}>
                  <Text style={styles.smallMetricValue}>{formatInt(consumptionTxCount)}</Text>
                  <Text style={styles.smallMetricLabel}>çıkış kaydı</Text>
                </View>
                <View style={styles.smallMetric}>
                  <Text style={styles.smallMetricValue}>
                    {formatInt(totalConsumptionQty)}
                  </Text>
                  <Text style={styles.smallMetricLabel}>birim tüketildi</Text>
                </View>
              </View>

              <Divider style={styles.sectionDivider} />
              <Text style={styles.subSectionTitle}>En Çok Tüketilen 5 Ürün</Text>
              {topConsumed.length === 0 ? (
                <Text style={styles.emptyText}>Bu ay tüketim yok.</Text>
              ) : (
                topConsumed.map((p, idx) => (
                  <View key={p.productId}>
                    {idx > 0 ? <Divider style={styles.rowDivider} /> : null}
                    <View style={styles.lineRow}>
                      <View style={styles.lineMain}>
                        <Text style={styles.lineName} numberOfLines={1}>
                          {p.productName}
                        </Text>
                        <Text style={styles.lineMeta}>
                          {formatInt(p.quantity)} {p.unit?.toLowerCase()}
                        </Text>
                      </View>
                      <Text style={styles.lineValueBad}>
                        {formatTRY(p.value)}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </Card.Content>
          </Card>

          {/* ─── Section heading: Ne durumdayız? ──────────────────── */}
          <Text style={styles.sectionTitle}>Şu An Ne Durumdayız?</Text>
          <Card style={styles.detailCard} mode="elevated">
            <Card.Content>
              <View style={styles.bigMetricRow}>
                <View style={styles.bigMetric}>
                  <Text style={styles.bigMetricValueNeutral}>
                    {formatTRY(currentInventoryValue)}
                  </Text>
                  <Text style={styles.bigMetricLabel}>Mevcut Envanter Değeri</Text>
                </View>
              </View>

              <Divider style={styles.sectionDivider} />

              <View style={styles.statusGrid}>
                <View style={styles.statusBox}>
                  <Text style={styles.statusValue}>
                    {formatInt(inStockCount)}
                    <Text style={styles.statusValueDim}>
                      {' / ' + formatInt(totalProductCount)}
                    </Text>
                  </Text>
                  <Text style={styles.statusLabel}>stoğu olan ürün</Text>
                </View>

                <View
                  style={[
                    styles.statusBox,
                    lowStockCount > 0 && styles.statusBoxWarn,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusValue,
                      lowStockCount > 0 && styles.textWarn,
                    ]}
                  >
                    {formatInt(lowStockCount)}
                  </Text>
                  <Text style={styles.statusLabel}>düşük stok ({'< 10'})</Text>
                </View>

                <View
                  style={[
                    styles.statusBox,
                    expiringSoonCount > 0 && styles.statusBoxDanger,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusValue,
                      expiringSoonCount > 0 && styles.textBad,
                    ]}
                  >
                    {formatInt(expiringSoonCount)}
                  </Text>
                  <Text style={styles.statusLabel}>7 gün içinde son kullanma</Text>
                </View>
              </View>
            </Card.Content>
          </Card>

          <Text style={styles.footerNote}>
            Z-Raporu, ilgili ayın tüm IN/OUT işlemlerinden hesaplanır.
            Geçmiş aylar veri değişse bile yeniden hesaplanır.
          </Text>
        </ScrollView>
      )}

      <Snackbar
        visible={errorVisible}
        onDismiss={() => setErrorVisible(false)}
        action={{ label: 'Yeniden', onPress: () => fetchReport(year, month) }}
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

  // Month navigator
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: '#ffffff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e0e0e0',
  },
  monthChip: { backgroundColor: '#d5e9e3' },
  monthChipText: { color: '#0b584a', fontWeight: '600' },

  // Hero
  heroCard: {
    marginBottom: 16,
    backgroundColor: '#ffffff',
    borderLeftWidth: 4,
  },
  heroPositive: { borderLeftColor: '#2e7d32' },
  heroNegative: { borderLeftColor: '#d32f2f' },
  heroBadgeRow: { flexDirection: 'row', marginBottom: 8 },
  heroChip: { alignSelf: 'flex-start' },
  heroChipGood: { backgroundColor: '#c8e6c9' },
  heroChipBad: { backgroundColor: '#ffcdd2' },
  heroChipText: { fontSize: 12, fontWeight: '600' },
  heroChipTextGood: { color: '#1b5e20' },
  heroChipTextBad: { color: '#b71c1c' },
  heroLabel: { color: '#666', fontSize: 13, marginTop: 4 },
  heroValue: {
    fontSize: 36,
    fontWeight: '800',
    marginVertical: 4,
    letterSpacing: -0.5,
  },
  textGood: { color: '#1b5e20' },
  textBad: { color: '#b71c1c' },
  textWarn: { color: '#bf360c' },
  heroBody: { color: '#555', lineHeight: 20, fontSize: 13 },

  // Section
  sectionTitle: {
    fontWeight: '700',
    fontSize: 16,
    color: '#222',
    marginBottom: 8,
    marginTop: 4,
    paddingLeft: 4,
  },
  detailCard: { marginBottom: 16, backgroundColor: '#ffffff' },

  // Big + small metrics row
  bigMetricRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
  },
  bigMetric: { flex: 2, minWidth: 140 },
  bigMetricValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1b5e20',
  },
  bigMetricValueBad: {
    fontSize: 24,
    fontWeight: '800',
    color: '#b71c1c',
  },
  bigMetricValueNeutral: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1a237e',
  },
  bigMetricLabel: { color: '#666', fontSize: 12, marginTop: 2 },
  smallMetric: { flex: 1, alignItems: 'center', minWidth: 70 },
  smallMetricValue: { fontSize: 18, fontWeight: '700', color: '#333' },
  smallMetricLabel: { color: '#888', fontSize: 11, textAlign: 'center' },

  sectionDivider: { marginVertical: 12 },
  subSectionTitle: { fontWeight: '600', color: '#444', marginBottom: 8 },

  // Top-N rows
  lineRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  lineMain: { flex: 1, marginRight: 8 },
  lineName: { fontWeight: '600', color: '#222', fontSize: 14 },
  lineMeta: { color: '#888', fontSize: 12, marginTop: 1 },
  lineValueGood: { fontWeight: '700', color: '#1b5e20', fontSize: 14 },
  lineValueBad: { fontWeight: '700', color: '#b71c1c', fontSize: 14 },
  rowDivider: { backgroundColor: '#f0f0f0' },

  emptyText: { color: '#999', fontStyle: 'italic', paddingVertical: 8 },

  // Status grid
  statusGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  statusBox: {
    flex: 1,
    minWidth: 90,
    padding: 8,
    margin: 4,
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    alignItems: 'center',
  },
  statusBoxWarn: { backgroundColor: '#fff3e0' },
  statusBoxDanger: { backgroundColor: '#ffebee' },
  statusValue: { fontSize: 20, fontWeight: '800', color: '#333' },
  statusValueDim: { fontSize: 14, color: '#999', fontWeight: '500' },
  statusLabel: { fontSize: 11, color: '#666', textAlign: 'center', marginTop: 2 },

  footerNote: {
    textAlign: 'center',
    color: '#888',
    fontSize: 12,
    marginTop: 8,
  },
});
