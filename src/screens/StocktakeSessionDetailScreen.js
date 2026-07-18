import React, { useState, useCallback, useRef, useEffect } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Appbar, Card, Text, TextInput, Button, Chip, ActivityIndicator, Snackbar, Divider, IconButton } from 'react-native-paper';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import { api, stocktakeApi } from '../api/client';
import { usePermissions } from '../auth/permissions';
import { unitLabel } from '../utils/units';
import { COLORS } from '../theme/theme';

// ─────────────────────────────────────────────────────────────────
// Faz 3B — Sayım Detayı + kalem say + fark + onayla (mobil).
// Web StocktakeDetailPage eşi.
// ─────────────────────────────────────────────────────────────────

const STATUS = {
  Open:      { label: 'Açık',       bg: COLORS.brand100, fg: COLORS.brand700 },
  Completed: { label: 'Tamamlandı', bg: COLORS.okSoft,   fg: COLORS.ok },
  Cancelled: { label: 'İptal',      bg: COLORS.critSoft, fg: COLORS.crit },
};
function num(v) { return (v || 0).toLocaleString('tr-TR'); }

export default function StocktakeSessionDetailScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const id = route.params && route.params.id;
  const { canManage } = usePermissions();

  const [session, setSession] = useState(null);
  const [busy, setBusy] = useState(false);
  const [snack, setSnack] = useState('');

  const [search, setSearch] = useState('');
  const [hits, setHits] = useState([]);
  const [selected, setSelected] = useState(null);
  const [countQty, setCountQty] = useState('');
  const timer = useRef(null);

  const load = useCallback(async function () {
    try {
      var r = await stocktakeApi.get('/' + id);
      if (r && r.data && r.data.success) setSession(r.data.session);
    } catch (e) { setSnack('Yüklenemedi.'); }
  }, [id]);
  useFocusEffect(useCallback(function () { load(); }, [load]));

  useEffect(function () {
    if (timer.current) clearTimeout(timer.current);
    if (selected || !search || search.trim().length < 2) { setHits([]); return; }
    timer.current = setTimeout(async function () {
      try { var r = await api.get('', { params: { search: search.trim(), pageSize: 8 } }); setHits((r && r.data && r.data.items) || []); }
      catch (e) { setHits([]); }
    }, 300);
    return function () { if (timer.current) clearTimeout(timer.current); };
  }, [search, selected]);

  async function submitCount() {
    if (!selected) { setSnack('Önce ürün seç.'); return; }
    var qty = parseFloat((countQty || '').replace(',', '.'));
    if (isNaN(qty) || qty < 0) { setSnack('Geçerli miktar gir.'); return; }
    setBusy(true);
    try {
      var r = await stocktakeApi.post('/' + id + '/count', { productId: selected.id, countedQuantity: qty });
      if (r && r.data && r.data.success) { setSelected(null); setSearch(''); setCountQty(''); setHits([]); setSnack(r.data.message || 'Sayıldı.'); load(); }
      else setSnack((r && r.data && r.data.message) || 'Eklenemedi.');
    } catch (e) { setSnack('Hata.'); } finally { setBusy(false); }
  }

  async function delCount(cid) {
    try { var r = await stocktakeApi.delete('/' + id + '/count/' + cid); if (r && r.data && r.data.success) load(); } catch (e) {}
  }

  function confirmComplete() {
    Alert.alert('Onayla', 'Sayım onaylanacak ve farklar stoğa uygulanacak. Emin misin?', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Onayla', onPress: async function () {
        setBusy(true);
        try { var r = await stocktakeApi.post('/' + id + '/complete'); if (r && r.data && r.data.success) { setSnack(r.data.message); load(); } else setSnack((r && r.data && r.data.message) || 'Onaylanamadı.'); }
        catch (e) { setSnack('Hata.'); } finally { setBusy(false); }
      } },
    ]);
  }
  function confirmCancel() {
    Alert.alert('İptal', 'Sayım iptal edilsin mi? (Stok değişmez)', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'İptal Et', style: 'destructive', onPress: async function () {
        setBusy(true);
        try { var r = await stocktakeApi.post('/' + id + '/cancel'); if (r && r.data && r.data.success) load(); } catch (e) {} finally { setBusy(false); }
      } },
    ]);
  }

  if (!session) {
    return (
      <View style={styles.container}>
        <Appbar.Header elevated><Appbar.BackAction onPress={function () { navigation.goBack(); }} /><Appbar.Content title="Sayım" /></Appbar.Header>
        <View style={styles.center}><ActivityIndicator /></View>
      </View>
    );
  }

  var st = STATUS[session.status] || STATUS.Open;
  var isOpen = session.status === 'Open';

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation.goBack(); }} />
        <Appbar.Content title={session.sessionNo} subtitle={session.countedItems + ' kalem · ' + session.varianceItems + ' farklı'} />
        <Appbar.Action icon="refresh" onPress={load} />
      </Appbar.Header>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Card style={styles.card}>
            <Card.Content>
              <View style={styles.statusRow}>
                <Chip compact style={{ backgroundColor: st.bg }} textStyle={{ color: st.fg, fontWeight: '700' }}>{st.label}</Chip>
                {isOpen && (
                  <View style={styles.actionRow}>
                    <Button mode="outlined" compact textColor={COLORS.crit} onPress={confirmCancel} disabled={busy} style={styles.actBtn}>İptal</Button>
                    {canManage && (
                      <Button mode="contained" compact onPress={confirmComplete} disabled={busy || session.countedItems === 0} style={styles.actBtn}>
                        Onayla
                      </Button>
                    )}
                  </View>
                )}
              </View>
            </Card.Content>
          </Card>

          {isOpen && (
            <Card style={styles.card}>
              <Card.Content>
                <Text style={styles.sectionTitle}>Ürün Say</Text>
                <TextInput mode="outlined" value={selected ? selected.name : search}
                  onChangeText={function (t) { setSelected(null); setSearch(t); }}
                  placeholder="İsim veya barkod ara…" style={styles.input}
                  right={selected ? <TextInput.Icon icon="close" onPress={function () { setSelected(null); setSearch(''); setCountQty(''); }} /> : null} />
                {!selected && hits.map(function (h) {
                  return (
                    <TouchableOpacity key={h.id} onPress={function () { setSelected(h); setHits([]); setCountQty(String(h.totalQuantity)); }}>
                      <View style={styles.hitRow}>
                        <Text style={styles.hitName}>{h.name}</Text>
                        <Text style={styles.hitMeta}>{h.barcode} · kitap: {h.totalQuantity} {unitLabel(h.unit)}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
                {selected && (
                  <View style={styles.countRow}>
                    <TextInput mode="outlined" dense label="Sayılan miktar" value={countQty} keyboardType="numeric"
                      onChangeText={setCountQty} style={styles.countInput} />
                    <Button mode="contained" onPress={submitCount} loading={busy} disabled={busy} style={styles.saveBtn}>Kaydet</Button>
                  </View>
                )}
              </Card.Content>
            </Card>
          )}

          <Card style={styles.card}>
            <Card.Content>
              <Text style={styles.sectionTitle}>Sayılan Kalemler</Text>
              {session.counts.length === 0 ? (
                <Text style={styles.empty}>Henüz kalem sayılmadı.</Text>
              ) : session.counts.map(function (c) {
                var vColor = c.variance === 0 ? COLORS.ink400 : (c.variance > 0 ? COLORS.ok : COLORS.crit);
                return (
                  <View key={c.id}>
                    <View style={styles.countItem}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cName}>{c.productName}</Text>
                        <Text style={styles.cMeta}>Sistem: {num(c.systemQuantityAtCount)} · Sayılan: {num(c.countedQuantity)} {unitLabel(c.unit)}</Text>
                      </View>
                      <Text style={[styles.variance, { color: vColor }]}>
                        {c.variance > 0 ? '+' : ''}{num(c.variance)}
                      </Text>
                      {isOpen && <IconButton icon="close" size={16} onPress={function () { delCount(c.id); }} />}
                    </View>
                    <Divider />
                  </View>
                );
              })}
            </Card.Content>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>

      <Snackbar visible={!!snack} onDismiss={function () { setSnack(''); }} duration={2800}>{snack}</Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.ink50 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 12, paddingBottom: 40 },
  card: { backgroundColor: COLORS.white, borderRadius: 12, marginBottom: 12 },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actionRow: { flexDirection: 'row', gap: 8 },
  actBtn: { borderRadius: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.ink900, marginBottom: 6 },
  input: { backgroundColor: COLORS.white },
  hitRow: { paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.ink200 },
  hitName: { fontSize: 14, fontWeight: '600', color: COLORS.ink800 },
  hitMeta: { fontSize: 12, color: COLORS.ink400 },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  countInput: { flex: 1, backgroundColor: COLORS.white },
  saveBtn: { borderRadius: 8 },
  countItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  cName: { fontSize: 14, fontWeight: '600', color: COLORS.ink900 },
  cMeta: { fontSize: 12, color: COLORS.ink500, marginTop: 2 },
  variance: { fontSize: 15, fontWeight: '800', minWidth: 44, textAlign: 'right' },
  empty: { color: COLORS.ink400, fontSize: 13, marginTop: 8 },
});
