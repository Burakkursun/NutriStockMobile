import React, { useState, useCallback } from 'react';
import { View, StyleSheet, FlatList, RefreshControl, TouchableOpacity, ScrollView } from 'react-native';
import { Appbar, Card, Text, Chip, ActivityIndicator, Snackbar, FAB } from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { useFocusEffect } from '@react-navigation/native';
import { purchaseOrdersApi } from '../api/client';
import { usePermissions } from '../auth/permissions';
import { COLORS } from '../theme/theme';

// ─────────────────────────────────────────────────────────────────
// Faz 3A — Satın Alma Siparişleri listesi (mobil).
// Web PurchaseOrdersPage ile aynı yetenek (parite kuralı).
// ─────────────────────────────────────────────────────────────────

const STATUS = {
  Draft:             { label: 'Taslak',        bg: COLORS.ink100,   fg: COLORS.ink700 },
  Sent:              { label: 'Gönderildi',    bg: COLORS.brand100, fg: COLORS.brand700 },
  PartiallyReceived: { label: 'Kısmi Teslim',  bg: COLORS.warnSoft, fg: COLORS.warn },
  Received:          { label: 'Teslim Alındı', bg: COLORS.okSoft,   fg: COLORS.ok },
  Cancelled:         { label: 'İptal',         bg: COLORS.critSoft, fg: COLORS.crit },
};
const FILTERS = ['', 'Draft', 'Sent', 'PartiallyReceived', 'Received'];

function money(v) {
  try { return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(v || 0); }
  catch (e) { return (v || 0) + ' ₺'; }
}

export default function PurchaseOrdersScreen() {
  const navigation = useNavigation();
  const { canOperate } = usePermissions();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [status, setStatus] = useState('');
  const [snack, setSnack] = useState('');

  const load = useCallback(async function () {
    try {
      var res = await purchaseOrdersApi.get('/', { params: { status: status || undefined, pageSize: 100 } });
      if (res && res.data && res.data.success) setItems(res.data.items || []);
    } catch (e) {
      setSnack('Siparişler yüklenemedi: ' + ((e && e.message) || 'bağlantı hatası'));
    } finally {
      setLoading(false); setRefreshing(false);
    }
  }, [status]);

  useFocusEffect(useCallback(function () { load(); }, [load]));

  function renderItem({ item }) {
    var st = STATUS[item.status] || STATUS.Draft;
    return (
      <TouchableOpacity onPress={function () { navigation.navigate('PurchaseOrderDetail', { id: item.id }); }}>
        <Card style={styles.card}>
          <Card.Content>
            <View style={styles.rowTop}>
              <Text style={styles.orderNo}>{item.orderNo}</Text>
              <Chip compact style={{ backgroundColor: st.bg }} textStyle={{ color: st.fg, fontSize: 12, fontWeight: '700' }}>
                {st.label}
              </Chip>
            </View>
            <Text style={styles.party}>{item.partyName || 'Tedarikçi seçilmedi'}</Text>
            <View style={styles.rowBottom}>
              <View style={styles.progressWrap}>
                <View style={styles.progressBg}>
                  <View style={[styles.progressFill, { width: (item.receivedPercent || 0) + '%' }]} />
                </View>
                <Text style={styles.progressText}>%{item.receivedPercent || 0}</Text>
              </View>
              <Text style={styles.amount}>{money(item.totalAmount)}</Text>
            </View>
          </Card.Content>
        </Card>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation.goBack(); }} />
        <Appbar.Content title="Satın Alma" subtitle={items.length + ' sipariş'} />
        <Appbar.Action icon="refresh" onPress={load} />
      </Appbar.Header>

      <View style={styles.filterBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {FILTERS.map(function (f) {
            var active = status === f;
            return (
              <Chip key={f || 'all'} compact selected={active}
                onPress={function () { setStatus(f); }}
                style={[styles.filterChip, active && styles.filterChipOn]}
                textStyle={active ? styles.filterChipTextOn : null}>
                {f ? (STATUS[f] ? STATUS[f].label : f) : 'Tümü'}
              </Chip>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator /></View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={function (i) { return i.id; }}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={function () { setRefreshing(true); load(); }} />}
          ListEmptyComponent={<Text style={styles.empty}>Sipariş yok.</Text>}
        />
      )}

      {canOperate && (
        <FAB icon="plus" label="Yeni Sipariş" style={styles.fab}
          onPress={function () { navigation.navigate('NewPurchaseOrder'); }} />
      )}

      <Snackbar visible={!!snack} onDismiss={function () { setSnack(''); }} duration={2500}>{snack}</Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.ink50 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  filterBar: { backgroundColor: COLORS.white, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.ink200 },
  chipRow: { gap: 6, paddingHorizontal: 12, paddingVertical: 10 },
  filterChip: { backgroundColor: COLORS.ink100 },
  filterChipOn: { backgroundColor: COLORS.brand600 },
  filterChipTextOn: { color: COLORS.white },
  list: { padding: 12, paddingBottom: 90 },
  card: { backgroundColor: COLORS.white, borderRadius: 12, marginBottom: 10 },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  orderNo: { fontSize: 15, fontWeight: '700', color: COLORS.ink900 },
  party: { fontSize: 13, color: COLORS.ink500, marginTop: 3 },
  rowBottom: { flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 12 },
  progressWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  progressBg: { flex: 1, height: 6, borderRadius: 3, backgroundColor: COLORS.ink100, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 3, backgroundColor: COLORS.brand500 },
  progressText: { fontSize: 12, color: COLORS.ink500, width: 36, textAlign: 'right' },
  amount: { fontSize: 14, fontWeight: '700', color: COLORS.ink900 },
  fab: { position: 'absolute', right: 16, bottom: 24, backgroundColor: COLORS.brand600 },
  empty: { textAlign: 'center', color: COLORS.ink400, marginTop: 40 },
});
