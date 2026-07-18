import React, { useState, useCallback } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import { Appbar, Card, Text, TextInput, Button, Chip, ActivityIndicator, Snackbar, Divider } from 'react-native-paper';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import { purchaseOrdersApi } from '../api/client';
import { usePermissions } from '../auth/permissions';
import { unitLabel } from '../utils/units';
import { COLORS } from '../theme/theme';

// ─────────────────────────────────────────────────────────────────
// Faz 3A — Sipariş Detayı + Mal Kabul (mobil). Web detay sayfasının eşi.
// ─────────────────────────────────────────────────────────────────

const STATUS = {
  Draft:             { label: 'Taslak',        bg: COLORS.ink100,   fg: COLORS.ink700 },
  Sent:              { label: 'Gönderildi',    bg: COLORS.brand100, fg: COLORS.brand700 },
  PartiallyReceived: { label: 'Kısmi Teslim',  bg: COLORS.warnSoft, fg: COLORS.warn },
  Received:          { label: 'Teslim Alındı', bg: COLORS.okSoft,   fg: COLORS.ok },
  Cancelled:         { label: 'İptal',         bg: COLORS.critSoft, fg: COLORS.crit },
};

function money(v) {
  try { return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(v || 0); }
  catch (e) { return (v || 0) + ' ₺'; }
}
function num(v) { return (v || 0).toLocaleString('tr-TR'); }

export default function PurchaseOrderDetailScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const id = route.params && route.params.id;
  const { canOperate, canManage } = usePermissions();

  const [po, setPo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [snack, setSnack] = useState('');
  const [receiveQty, setReceiveQty] = useState({});

  const load = useCallback(async function () {
    try {
      var r = await purchaseOrdersApi.get('/' + id);
      if (r && r.data && r.data.success) setPo(r.data.order);
    } catch (e) {
      setSnack('Sipariş yüklenemedi.');
    }
  }, [id]);

  useFocusEffect(useCallback(function () { load(); }, [load]));

  async function setStatus(status) {
    setBusy(true);
    try {
      var r = await purchaseOrdersApi.put('/' + id + '/status', { status: status });
      if (r && r.data && r.data.success) load(); else setSnack((r && r.data && r.data.message) || 'Güncellenemedi.');
    } catch (e) { setSnack('Hata.'); } finally { setBusy(false); }
  }

  function confirmCancel() {
    Alert.alert('İptal', 'Sipariş iptal edilsin mi?', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'İptal Et', style: 'destructive', onPress: async function () {
        setBusy(true);
        try {
          var r = await purchaseOrdersApi.post('/' + id + '/cancel');
          if (r && r.data && r.data.success) load(); else setSnack((r && r.data && r.data.message) || 'İptal edilemedi.');
        } catch (e) { setSnack('Hata.'); } finally { setBusy(false); }
      } },
    ]);
  }

  function fillAll() {
    if (!po) return;
    var next = {};
    po.lines.forEach(function (l) { if (l.remaining > 0) next[l.id] = String(l.remaining); });
    setReceiveQty(next);
  }

  async function receive() {
    var lines = Object.keys(receiveQty).map(function (lineId) {
      return { lineId: lineId, receiveQuantity: parseFloat((receiveQty[lineId] || '').replace(',', '.')) || 0 };
    }).filter(function (l) { return l.receiveQuantity > 0; });
    if (lines.length === 0) { setSnack('Teslim alınacak miktar girin.'); return; }
    setBusy(true);
    try {
      var r = await purchaseOrdersApi.post('/' + id + '/receive', { lines: lines });
      if (r && r.data && r.data.success) { setReceiveQty({}); load(); setSnack(r.data.message || 'Mal kabul yapıldı.'); }
      else setSnack((r && r.data && r.data.message) || 'Mal kabul başarısız.');
    } catch (e) {
      setSnack((e && e.response && e.response.data && e.response.data.message) || 'Hata.');
    } finally { setBusy(false); }
  }

  if (!po) {
    return (
      <View style={styles.container}>
        <Appbar.Header elevated>
          <Appbar.BackAction onPress={function () { navigation.goBack(); }} />
          <Appbar.Content title="Sipariş" />
        </Appbar.Header>
        <View style={styles.center}><ActivityIndicator /></View>
      </View>
    );
  }

  var st = STATUS[po.status] || STATUS.Draft;
  var canReceive = po.status === 'Sent' || po.status === 'PartiallyReceived';

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation.goBack(); }} />
        <Appbar.Content title={po.orderNo} subtitle={po.partyName || 'Tedarikçi seçilmedi'} />
        <Appbar.Action icon="refresh" onPress={load} />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Durum + işlemler */}
        <Card style={styles.card}>
          <Card.Content>
            <View style={styles.statusRow}>
              <Chip compact style={{ backgroundColor: st.bg }} textStyle={{ color: st.fg, fontWeight: '700' }}>{st.label}</Chip>
              <View style={styles.progressWrap}>
                <View style={styles.progressBg}>
                  <View style={[styles.progressFill, { width: (po.receivedPercent || 0) + '%' }]} />
                </View>
                <Text style={styles.progressText}>%{po.receivedPercent || 0}</Text>
              </View>
            </View>
            {po.notes ? <Text style={styles.notes}>Not: {po.notes}</Text> : null}
            <View style={styles.actionRow}>
              {canOperate && po.status === 'Draft' && (
                <Button mode="contained" compact onPress={function () { setStatus('Sent'); }} disabled={busy} style={styles.actionBtn}>
                  Tedarikçiye Gönder
                </Button>
              )}
              {canOperate && po.status === 'Sent' && (
                <Button mode="outlined" compact onPress={function () { setStatus('Draft'); }} disabled={busy} style={styles.actionBtn}>
                  Taslağa Al
                </Button>
              )}
              {canManage && (po.status === 'Draft' || po.status === 'Sent') && (
                <Button mode="outlined" compact textColor={COLORS.crit} onPress={confirmCancel} disabled={busy} style={styles.actionBtn}>
                  İptal
                </Button>
              )}
            </View>
          </Card.Content>
        </Card>

        {/* Kalemler */}
        <Card style={styles.card}>
          <Card.Content>
            <View style={styles.linesHead}>
              <Text style={styles.sectionTitle}>Kalemler</Text>
              {canReceive && <Button compact onPress={fillAll}>Kalanı doldur</Button>}
            </View>
            {po.lines.map(function (l) {
              return (
                <View key={l.id} style={styles.lineBox}>
                  <Text style={styles.lineName}>{l.productName}</Text>
                  <View style={styles.lineMeta}>
                    <Text style={styles.metaText}>Sipariş: {num(l.quantity)} {unitLabel(l.unit)}</Text>
                    <Text style={[styles.metaText, { color: COLORS.ok }]}>Teslim: {num(l.receivedQuantity)}</Text>
                    <Text style={[styles.metaText, { fontWeight: '700' }]}>Kalan: {num(l.remaining)}</Text>
                  </View>
                  {canReceive && l.remaining > 0 && (
                    <TextInput mode="outlined" dense label="Şimdi teslim al"
                      keyboardType="numeric"
                      value={receiveQty[l.id] || ''}
                      onChangeText={function (t) { setReceiveQty(Object.assign({}, receiveQty, { [l.id]: t })); }}
                      style={styles.recInput} />
                  )}
                  {l.remaining <= 0 && <Text style={styles.doneTag}>Tamamlandı ✓</Text>}
                  <Divider style={{ marginTop: 10 }} />
                </View>
              );
            })}
            {canReceive && (
              <Button mode="contained" onPress={receive} loading={busy} disabled={busy} style={styles.receiveBtn}>
                Mal Kabul Et → Stoğa İşle
              </Button>
            )}
          </Card.Content>
        </Card>
      </ScrollView>

      <Snackbar visible={!!snack} onDismiss={function () { setSnack(''); }} duration={2800}>{snack}</Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.ink50 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 12, paddingBottom: 40 },
  card: { backgroundColor: COLORS.white, borderRadius: 12, marginBottom: 12 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  progressWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  progressBg: { flex: 1, height: 6, borderRadius: 3, backgroundColor: COLORS.ink100, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 3, backgroundColor: COLORS.brand500 },
  progressText: { fontSize: 12, color: COLORS.ink500, width: 42, textAlign: 'right' },
  notes: { fontSize: 13, color: COLORS.ink500, marginTop: 10 },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 14, flexWrap: 'wrap' },
  actionBtn: { borderRadius: 8 },
  linesHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.ink900 },
  lineBox: { marginTop: 8 },
  lineName: { fontSize: 14, fontWeight: '600', color: COLORS.ink900 },
  lineMeta: { flexDirection: 'row', gap: 14, marginTop: 4, flexWrap: 'wrap' },
  metaText: { fontSize: 12.5, color: COLORS.ink600 },
  recInput: { marginTop: 8, backgroundColor: COLORS.white },
  doneTag: { marginTop: 6, color: COLORS.ok, fontSize: 12, fontWeight: '700' },
  receiveBtn: { marginTop: 16, borderRadius: 10, paddingVertical: 4 },
});
