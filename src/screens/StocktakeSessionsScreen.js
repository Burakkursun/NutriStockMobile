import React, { useState, useCallback } from 'react';
import { View, StyleSheet, FlatList, RefreshControl, TouchableOpacity } from 'react-native';
import { Appbar, Card, Text, Chip, ActivityIndicator, Snackbar, FAB } from 'react-native-paper';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { stocktakeApi } from '../api/client';
import { usePermissions } from '../auth/permissions';
import { COLORS } from '../theme/theme';

// ─────────────────────────────────────────────────────────────────
// Faz 3B — Sayım Oturumları listesi (mobil). Web StocktakePage eşi.
// ─────────────────────────────────────────────────────────────────

const STATUS = {
  Open:      { label: 'Açık',        bg: COLORS.brand100, fg: COLORS.brand700 },
  Completed: { label: 'Tamamlandı',  bg: COLORS.okSoft,   fg: COLORS.ok },
  Cancelled: { label: 'İptal',       bg: COLORS.critSoft, fg: COLORS.crit },
};

function fmt(iso) {
  try { var d = new Date(iso); return d.toLocaleDateString('tr-TR') + ' ' + d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }); }
  catch (e) { return iso; }
}

export default function StocktakeSessionsScreen() {
  const navigation = useNavigation();
  const { canOperate } = usePermissions();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [snack, setSnack] = useState('');

  const load = useCallback(async function () {
    try {
      var r = await stocktakeApi.get('/', { params: { pageSize: 100 } });
      if (r && r.data && r.data.success) setItems(r.data.items || []);
    } catch (e) { setSnack('Yüklenemedi.'); } finally { setLoading(false); setRefreshing(false); }
  }, []);

  useFocusEffect(useCallback(function () { load(); }, [load]));

  async function start() {
    setBusy(true);
    try {
      var r = await stocktakeApi.post('/', {});
      if (r && r.data && r.data.success) navigation.navigate('StocktakeSessionDetail', { id: r.data.id });
      else setSnack((r && r.data && r.data.message) || 'Açılamadı.');
    } catch (e) { setSnack('Hata.'); } finally { setBusy(false); }
  }

  function renderItem({ item }) {
    var st = STATUS[item.status] || STATUS.Open;
    return (
      <TouchableOpacity onPress={function () { navigation.navigate('StocktakeSessionDetail', { id: item.id }); }}>
        <Card style={styles.card}>
          <Card.Content>
            <View style={styles.rowTop}>
              <Text style={styles.sessionNo}>{item.sessionNo}</Text>
              <Chip compact style={{ backgroundColor: st.bg }} textStyle={{ color: st.fg, fontSize: 12, fontWeight: '700' }}>{st.label}</Chip>
            </View>
            <Text style={styles.date}>{fmt(item.createdAt)}</Text>
            <Text style={styles.meta}>
              {item.countedItems} kalem sayıldı
              {item.varianceItems > 0 ? '  ·  ' : ''}
              {item.varianceItems > 0 ? <Text style={{ color: COLORS.warn, fontWeight: '700' }}>{item.varianceItems} farklı</Text> : null}
            </Text>
          </Card.Content>
        </Card>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation.goBack(); }} />
        <Appbar.Content title="Sayım Oturumları" subtitle={items.length + ' oturum'} />
        <Appbar.Action icon="refresh" onPress={load} />
      </Appbar.Header>

      {loading ? (
        <View style={styles.center}><ActivityIndicator /></View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={function (i) { return i.id; }}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={function () { setRefreshing(true); load(); }} />}
          ListEmptyComponent={<Text style={styles.empty}>Henüz sayım oturumu yok.</Text>}
        />
      )}

      {canOperate && (
        <FAB icon="plus" label="Yeni Sayım" style={styles.fab} loading={busy} disabled={busy} onPress={start} />
      )}

      <Snackbar visible={!!snack} onDismiss={function () { setSnack(''); }} duration={2500}>{snack}</Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.ink50 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 12, paddingBottom: 90 },
  card: { backgroundColor: COLORS.white, borderRadius: 12, marginBottom: 10 },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sessionNo: { fontSize: 15, fontWeight: '700', color: COLORS.ink900 },
  date: { fontSize: 12.5, color: COLORS.ink500, marginTop: 3 },
  meta: { fontSize: 13, color: COLORS.ink600, marginTop: 6 },
  fab: { position: 'absolute', right: 16, bottom: 24, backgroundColor: COLORS.brand600 },
  empty: { textAlign: 'center', color: COLORS.ink400, marginTop: 40 },
});
