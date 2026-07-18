import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import {
  Appbar, Card, Text, Chip, Divider, ActivityIndicator, IconButton, Snackbar,
} from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { reportsApi } from '../api/client';

// ─────────────────────────────────────────────────────────────────
// Sprint 12 — ZoneReportScreen
//
// "Şu ay BODRUM'a ne kadar gönderdik?" — backend OUT-type Transaction'ları
// DestinationZone bazında topluyor. Bu ekran:
//
//   • Ay seçici (◀ ▶) header üstünde
//   • Üst hero: o ayın toplam çıkış adet+tutar
//   • Zone kartları (en pahalı zone başta): kalemler, adet, tutar
//   • Her zone içinde Top 5 ürün
//   • "Bölgesiz" bucket — alanı doldurulmayan eski hareketler için
// ─────────────────────────────────────────────────────────────────

const TR_MONTHS = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran',
                   'Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];

function formatMoney(v) {
  if (v == null || !Number.isFinite(Number(v))) return '₺0,00';
  try {
    return '₺' + Number(v).toLocaleString('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  } catch (e) { return '₺' + Number(v).toFixed(2); }
}

export default function ZoneReportScreen() {
  const navigation = useNavigation();
  const today = new Date();
  const [year, setYear]   = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1); // 1-12

  const [report, setReport]       = useState(null);
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorText, setErrorText] = useState('');

  const fetchReport = useCallback(async function (y, m) {
    try {
      var from = new Date(Date.UTC(y, m - 1, 1));
      var to   = new Date(Date.UTC(y, m,     1));
      var res = await reportsApi.get('/zones', {
        params: { from: from.toISOString(), to: to.toISOString() },
      });
      if (res && res.data && res.data.success && res.data.report) {
        setReport(res.data.report);
      } else {
        setReport(null);
      }
    } catch (e) {
      setErrorText((e && e.message) || 'Rapor alınamadı.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(function () {
    setLoading(true);
    fetchReport(year, month);
  }, [year, month, fetchReport]);

  function shiftMonth(delta) {
    var m = month + delta;
    var y = year;
    if (m < 1)  { m = 12; y--; }
    if (m > 12) { m = 1;  y++; }
    setMonth(m);
    setYear(y);
  }

  const totalZones = report && report.zones ? report.zones.length : 0;

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation && navigation.goBack && navigation.goBack(); }} />
        <Appbar.Content title="Şantiye / Bölge Raporu" />
        <Appbar.Action icon="refresh" onPress={function () { fetchReport(year, month); }} />
      </Appbar.Header>

      {/* Month picker */}
      <View style={styles.monthPicker}>
        <IconButton icon="chevron-left"  onPress={function () { shiftMonth(-1); }} />
        <Chip icon="calendar" style={styles.monthChip}>
          {TR_MONTHS[month - 1]} {year}
        </Chip>
        <IconButton icon="chevron-right" onPress={function () { shiftMonth(1); }} />
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator animating size="large" /></View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={function () { setRefreshing(true); fetchReport(year, month); }} />}
        >
          {/* Hero */}
          <Card style={styles.hero}>
            <Card.Content>
              <Text style={styles.heroLabel}>Bu Ay Bölgelere Dağılan Toplam</Text>
              <View style={styles.heroRow}>
                <View>
                  <Text style={styles.heroBig}>{formatMoney((report && report.totalAmount) || 0)}</Text>
                  <Text style={styles.heroSub}>
                    {(report && report.totalTransactions) || 0} hareket · {Number((report && report.totalQuantity) || 0).toFixed(0)} adet
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.heroBig}>{totalZones}</Text>
                  <Text style={styles.heroSub}>aktif bölge</Text>
                </View>
              </View>
            </Card.Content>
          </Card>

          {totalZones === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.dim}>
                Bu ay için bölgeye atanmış stok çıkışı yok.
              </Text>
              <Text style={[styles.dim, { fontSize: 11, marginTop: 8 }]}>
                Envanter → Hızlı ayar → Detaylar → "Kullanılan Bölge" alanı doldurulduğunda burada görünür.
              </Text>
            </View>
          ) : null}

          {(report && report.zones || []).map(function (z) {
            return (
              <Card key={z.zone} style={styles.zoneCard}>
                <Card.Content>
                  <View style={styles.zoneHeader}>
                    <Text style={styles.zoneName}>📍 {z.zone}</Text>
                    <Chip compact style={styles.zoneCount}>
                      {z.transactionCount} hareket
                    </Chip>
                  </View>
                  <View style={styles.zoneStats}>
                    <Text style={styles.zoneStat}>
                      {Number(z.quantity || 0).toFixed(0)} <Text style={styles.zoneStatLabel}>adet</Text>
                    </Text>
                    <Text style={[styles.zoneStat, styles.zoneStatAmount]}>
                      {formatMoney(z.amount)}
                    </Text>
                  </View>
                  {z.topProducts && z.topProducts.length > 0 ? (
                    <>
                      <Divider style={styles.zoneDivider} />
                      <Text style={styles.topLabel}>EN ÇOK GÖNDERİLEN</Text>
                      {z.topProducts.map(function (p) {
                        return (
                          <View key={p.productId} style={styles.topRow}>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.topName} numberOfLines={1}>{p.productName}</Text>
                              {p.sku ? <Text style={styles.topSku}>{p.sku}</Text> : null}
                            </View>
                            <Text style={styles.topQty}>
                              {Number(p.quantity || 0).toFixed(0)} {p.unit || ''}
                            </Text>
                            <Text style={styles.topAmt}>{formatMoney(p.amount)}</Text>
                          </View>
                        );
                      })}
                    </>
                  ) : null}
                </Card.Content>
              </Card>
            );
          })}

          {/* Unassigned bucket */}
          {(report && report.unassigned || []).map(function (u, i) {
            return (
              <Card key={'unassigned-' + i} style={styles.unassignedCard}>
                <Card.Content>
                  <Text style={styles.unassignedTitle}>⚠ Bölgesiz Hareketler</Text>
                  <Text style={styles.dim}>
                    {u.transactionCount} hareket · {Number(u.quantity || 0).toFixed(0)} adet · {formatMoney(u.amount)}
                  </Text>
                  <Text style={[styles.dim, { fontSize: 11, marginTop: 6 }]}>
                    Bu hareketlerde "Kullanılan Bölge" doldurulmamış. Yeni hareketlerde bu alanı doldurmanız önerilir.
                  </Text>
                </Card.Content>
              </Card>
            );
          })}
        </ScrollView>
      )}

      <Snackbar visible={!!errorText} onDismiss={function () { setErrorText(''); }} duration={3000}>
        {errorText}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f4f4' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 12, paddingBottom: 48 },

  monthPicker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'white',
    paddingVertical: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e0e0e0',
  },
  monthChip: { backgroundColor: '#d5e9e3' },

  hero: {
    marginBottom: 14,
    backgroundColor: 'white',
    borderLeftWidth: 4,
    borderLeftColor: '#0e6e5c',
  },
  heroLabel: { fontSize: 11, color: '#666', textTransform: 'uppercase', letterSpacing: 0.5 },
  heroRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 6 },
  heroBig: { fontSize: 22, fontWeight: '800', color: '#0b584a' },
  heroSub: { fontSize: 11, color: '#888', marginTop: 2 },

  empty: { backgroundColor: 'white', padding: 20, borderRadius: 10, alignItems: 'center' },
  dim: { color: '#888', fontSize: 13, textAlign: 'center' },

  zoneCard: { marginBottom: 12, backgroundColor: 'white' },
  zoneHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  zoneName: { fontWeight: '700', fontSize: 16, color: '#1a1a1a' },
  zoneCount: { backgroundColor: '#d5e9e3' },
  zoneStats: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  zoneStat: { fontSize: 18, fontWeight: '700', color: '#444' },
  zoneStatLabel: { fontSize: 11, color: '#888', fontWeight: '400' },
  zoneStatAmount: { color: '#2e7d32' },

  zoneDivider: { marginVertical: 10 },
  topLabel: { fontSize: 10, color: '#888', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },

  topRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, gap: 8 },
  topName: { fontWeight: '600', color: '#333' },
  topSku:  { color: '#888', fontSize: 10 },
  topQty:  { color: '#444', fontWeight: '600', width: 70, textAlign: 'right' },
  topAmt:  { color: '#2e7d32', fontWeight: '700', width: 90, textAlign: 'right' },

  unassignedCard: {
    backgroundColor: '#fff8e1',
    marginTop: 6,
    borderLeftWidth: 4,
    borderLeftColor: '#f57c00',
  },
  unassignedTitle: { fontWeight: '700', color: '#bf360c', marginBottom: 4 },
});
