import React, { useState, useCallback } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { Appbar, Card, Text, ActivityIndicator, Chip } from 'react-native-paper';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { reportsApi } from '../api/client';
import { unitLabel } from '../utils/units';
import { COLORS } from '../theme/theme';

// ─────────────────────────────────────────────────────────────────
// Faz 4A — Analiz özeti (mobil). Web AnalyticsPage'in özet karşılığı:
// ABC sınıf dağılımı + devir hızı özeti + değerleme kırılımı.
// ─────────────────────────────────────────────────────────────────

function money(v) {
  try { return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(v || 0); }
  catch (e) { return (v || 0) + ' ₺'; }
}
function num(v) { return (v || 0).toLocaleString('tr-TR'); }

const CLASS_COLOR = { A: COLORS.brand600, B: COLORS.ok, C: COLORS.ink400 };

export default function AnalyticsScreen() {
  const navigation = useNavigation();
  const [abc, setAbc] = useState(null);
  const [turnover, setTurnover] = useState(null);
  const [valuation, setValuation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async function () {
    try {
      var [a, t, v] = await Promise.all([
        reportsApi.get('/abc'),
        reportsApi.get('/turnover'),
        reportsApi.get('/valuation'),
      ]);
      if (a && a.data && a.data.success) setAbc(a.data.report);
      if (t && t.data && t.data.success) setTurnover(t.data.report);
      if (v && v.data && v.data.success) setValuation(v.data.report);
    } catch (e) { /* sessiz */ } finally { setLoading(false); setRefreshing(false); }
  }, []);

  useFocusEffect(useCallback(function () { load(); }, [load]));

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation.goBack(); }} />
        <Appbar.Content title="Analiz" subtitle="ABC · Devir · Değerleme" />
        <Appbar.Action icon="refresh" onPress={load} />
      </Appbar.Header>

      {loading ? (
        <View style={styles.center}><ActivityIndicator /></View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={function () { setRefreshing(true); load(); }} />}>

          {/* ABC */}
          {abc && (
            <Card style={styles.card}>
              <Card.Content>
                <Text style={styles.title}>ABC Analizi</Text>
                <View style={styles.abcRow}>
                  {[['A', abc.countA, abc.valueA], ['B', abc.countB, abc.valueB], ['C', abc.countC, abc.valueC]].map(function (x) {
                    var pct = abc.totalValue > 0 ? Math.round(x[2] / abc.totalValue * 100) : 0;
                    return (
                      <View key={x[0]} style={styles.abcTile}>
                        <View style={[styles.abcBadge, { backgroundColor: CLASS_COLOR[x[0]] }]}>
                          <Text style={styles.abcBadgeText}>{x[0]}</Text>
                        </View>
                        <Text style={styles.abcCount}>{x[1]} ürün</Text>
                        <Text style={styles.abcValue}>{money(x[2])}</Text>
                        <Text style={styles.abcPct}>%{pct}</Text>
                      </View>
                    );
                  })}
                </View>
                {abc.rows.slice(0, 5).map(function (r) {
                  return (
                    <View key={r.productId} style={styles.abcItem}>
                      <Chip compact style={{ backgroundColor: CLASS_COLOR[r.class] }} textStyle={styles.chipText}>{r.class}</Chip>
                      <Text style={styles.abcItemName} numberOfLines={1}>{r.productName}</Text>
                      <Text style={styles.abcItemVal}>{money(r.value)}</Text>
                    </View>
                  );
                })}
              </Card.Content>
            </Card>
          )}

          {/* Devir hızı */}
          {turnover && (
            <Card style={styles.card}>
              <Card.Content>
                <Text style={styles.title}>Stok Devir Hızı (son 30 gün)</Text>
                <View style={styles.metricGrid}>
                  <Metric label="Dönem Tüketimi" value={money(turnover.totalConsumptionValue)} />
                  <Metric label="Envanter Değeri" value={money(turnover.currentInventoryValue)} />
                  <Metric label="Devir Oranı" value={String(turnover.overallTurnover)} />
                  <Metric label="Tahmini Stok" value={num(turnover.daysOnHand) + ' gün'} />
                </View>
                {turnover.topMovers.slice(0, 4).map(function (r) {
                  return (
                    <View key={r.productId} style={styles.moverRow}>
                      <Text style={styles.moverName} numberOfLines={1}>{r.productName}</Text>
                      <Text style={styles.moverVal}>{num(r.consumedQuantity)} {unitLabel(r.unit)} · {money(r.consumedValue)}</Text>
                    </View>
                  );
                })}
              </Card.Content>
            </Card>
          )}

          {/* Değerleme */}
          {valuation && (
            <Card style={styles.card}>
              <Card.Content>
                <Text style={styles.title}>Envanter Değerlemesi</Text>
                <Text style={styles.bigValue}>{money(valuation.totalValue)}</Text>
                <Text style={styles.subLabel}>Kategoriye göre</Text>
                {valuation.byCategory.slice(0, 5).map(function (b) {
                  return (
                    <View key={b.label} style={styles.breakRow}>
                      <Text style={styles.breakLabel} numberOfLines={1}>{b.label}</Text>
                      <View style={styles.barBg}><View style={[styles.barFill, { width: Math.max(2, b.percent) + '%' }]} /></View>
                      <Text style={styles.breakVal}>%{b.percent}</Text>
                    </View>
                  );
                })}
              </Card.Content>
            </Card>
          )}

          <Text style={styles.footNote}>Tam tablo ve Excel dışa aktarım web panelinde (Analiz sayfası).</Text>
        </ScrollView>
      )}
    </View>
  );
}

function Metric({ label, value }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.ink50 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 12, paddingBottom: 40 },
  card: { backgroundColor: COLORS.white, borderRadius: 12, marginBottom: 12 },
  title: { fontSize: 15, fontWeight: '700', color: COLORS.ink900, marginBottom: 12 },

  abcRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  abcTile: { flex: 1, borderWidth: 1, borderColor: COLORS.ink100, borderRadius: 10, padding: 10 },
  abcBadge: { width: 26, height: 26, borderRadius: 7, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  abcBadgeText: { color: COLORS.white, fontWeight: '800', fontSize: 13 },
  abcCount: { fontSize: 11, color: COLORS.ink500 },
  abcValue: { fontSize: 13, fontWeight: '700', color: COLORS.ink900, marginTop: 2 },
  abcPct: { fontSize: 11, color: COLORS.ink400 },
  abcItem: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
  chipText: { color: COLORS.white, fontWeight: '700', fontSize: 12 },
  abcItemName: { flex: 1, fontSize: 13, color: COLORS.ink800 },
  abcItemVal: { fontSize: 13, fontWeight: '600', color: COLORS.ink900 },

  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  metric: { width: '47%', borderWidth: 1, borderColor: COLORS.ink100, borderRadius: 10, padding: 10 },
  metricLabel: { fontSize: 10.5, color: COLORS.ink400, textTransform: 'uppercase', fontWeight: '700' },
  metricValue: { fontSize: 15, fontWeight: '800', color: COLORS.ink900, marginTop: 3 },
  moverRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  moverName: { flex: 1, fontSize: 13, color: COLORS.ink700 },
  moverVal: { fontSize: 12, color: COLORS.ink500 },

  bigValue: { fontSize: 22, fontWeight: '800', color: COLORS.ink900, marginBottom: 12 },
  subLabel: { fontSize: 12, color: COLORS.ink500, fontWeight: '600', marginBottom: 6 },
  breakRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  breakLabel: { width: 90, fontSize: 12, color: COLORS.ink700 },
  barBg: { flex: 1, height: 6, borderRadius: 3, backgroundColor: COLORS.ink100, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3, backgroundColor: COLORS.brand500 },
  breakVal: { width: 42, textAlign: 'right', fontSize: 12, color: COLORS.ink500 },

  footNote: { fontSize: 12, color: COLORS.ink400, textAlign: 'center', marginTop: 4, fontStyle: 'italic' },
});
