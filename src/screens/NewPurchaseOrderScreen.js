import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, KeyboardAvoidingView, Platform } from 'react-native';
import { Appbar, Card, Text, TextInput, Button, ActivityIndicator, Snackbar, IconButton } from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { api, purchaseOrdersApi } from '../api/client';
import { unitLabel } from '../utils/units';
import { COLORS } from '../theme/theme';

// ─────────────────────────────────────────────────────────────────
// Faz 3A — Yeni Satın Alma Siparişi (mobil). Web NewPurchaseOrderPage eşi.
// ─────────────────────────────────────────────────────────────────

function money(v) {
  try { return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(v || 0); }
  catch (e) { return (v || 0) + ' ₺'; }
}

export default function NewPurchaseOrderScreen() {
  const navigation = useNavigation();
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState([]);
  const [busy, setBusy] = useState(false);
  const [snack, setSnack] = useState('');

  const [search, setSearch] = useState('');
  const [hits, setHits] = useState([]);
  const timer = useRef(null);

  useEffect(function () {
    if (timer.current) clearTimeout(timer.current);
    if (!search || search.trim().length < 2) { setHits([]); return; }
    timer.current = setTimeout(async function () {
      try {
        var r = await api.get('', { params: { search: search.trim(), pageSize: 8 } });
        setHits((r && r.data && r.data.items) || []);
      } catch (e) { setHits([]); }
    }, 300);
    return function () { if (timer.current) clearTimeout(timer.current); };
  }, [search]);

  function addLine(p) {
    if (!lines.some(function (l) { return l.productId === p.id; })) {
      setLines(lines.concat([{ productId: p.id, name: p.name, unit: p.unit, quantity: '1', unitPrice: '', shelfCode: '' }]));
    }
    setSearch(''); setHits([]);
  }
  function upd(id, patch) { setLines(lines.map(function (l) { return l.productId === id ? Object.assign({}, l, patch) : l; })); }
  function rm(id) { setLines(lines.filter(function (l) { return l.productId !== id; })); }

  var total = lines.reduce(function (s, l) {
    return s + (parseFloat((l.quantity || '').replace(',', '.')) || 0) * (parseFloat((l.unitPrice || '').replace(',', '.')) || 0);
  }, 0);
  var canSubmit = lines.length > 0 && lines.every(function (l) { return (parseFloat((l.quantity || '').replace(',', '.')) || 0) > 0; }) && !busy;

  async function submit() {
    if (!canSubmit) { setSnack('En az bir kalem ekleyin, miktar 0’dan büyük olsun.'); return; }
    setBusy(true);
    try {
      var r = await purchaseOrdersApi.post('/', {
        notes: notes.trim() || null,
        lines: lines.map(function (l) {
          return {
            productId: l.productId,
            quantity: parseFloat((l.quantity || '').replace(',', '.')) || 0,
            unitPrice: parseFloat((l.unitPrice || '').replace(',', '.')) || 0,
            shelfCode: l.shelfCode.trim() || null,
          };
        }),
      });
      if (r && r.data && r.data.success) {
        navigation.replace('PurchaseOrderDetail', { id: r.data.id });
      } else {
        setSnack((r && r.data && r.data.message) || 'Sipariş oluşturulamadı.');
      }
    } catch (e) {
      setSnack((e && e.response && e.response.data && e.response.data.message) || 'Sunucu hatası.');
    } finally { setBusy(false); }
  }

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation.goBack(); }} />
        <Appbar.Content title="Yeni Sipariş" subtitle="Stok mal kabulde girer" />
      </Appbar.Header>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Card style={styles.card}>
            <Card.Content>
              <Text style={styles.label}>Ürün Ekle</Text>
              <TextInput mode="outlined" value={search} onChangeText={setSearch}
                placeholder="İsim veya barkod ara…" style={styles.input} />
              {hits.map(function (h) {
                return (
                  <TouchableOpacity key={h.id} onPress={function () { addLine(h); }}>
                    <View style={styles.hitRow}>
                      <Text style={styles.hitName}>{h.name}</Text>
                      <Text style={styles.hitMeta}>{h.barcode} · stok: {h.totalQuantity} {unitLabel(h.unit)}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </Card.Content>
          </Card>

          {lines.map(function (l) {
            var q = parseFloat((l.quantity || '').replace(',', '.')) || 0;
            var pr = parseFloat((l.unitPrice || '').replace(',', '.')) || 0;
            return (
              <Card key={l.productId} style={styles.card}>
                <Card.Content>
                  <View style={styles.lineHead}>
                    <Text style={styles.lineName}>{l.name}</Text>
                    <IconButton icon="close" size={18} onPress={function () { rm(l.productId); }} />
                  </View>
                  <View style={styles.lineInputs}>
                    <TextInput mode="outlined" dense label="Miktar" value={l.quantity} keyboardType="numeric"
                      onChangeText={function (t) { upd(l.productId, { quantity: t }); }} style={styles.lineInput} />
                    <TextInput mode="outlined" dense label="Birim Fiyat" value={l.unitPrice} keyboardType="numeric"
                      onChangeText={function (t) { upd(l.productId, { unitPrice: t }); }} style={styles.lineInput} />
                  </View>
                  <TextInput mode="outlined" dense label="Hedef Raf (opsiyonel)" value={l.shelfCode}
                    onChangeText={function (t) { upd(l.productId, { shelfCode: t }); }} style={styles.input} />
                  <Text style={styles.lineTotal}>Tutar: {money(q * pr)}</Text>
                </Card.Content>
              </Card>
            );
          })}

          {lines.length > 0 && (
            <Card style={styles.card}>
              <Card.Content>
                <TextInput mode="outlined" label="Not (opsiyonel)" value={notes} onChangeText={setNotes} style={styles.input} />
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Toplam</Text>
                  <Text style={styles.totalValue}>{money(total)}</Text>
                </View>
                <Button mode="contained" onPress={submit} loading={busy} disabled={!canSubmit} style={styles.submitBtn}>
                  Siparişi Oluştur
                </Button>
              </Card.Content>
            </Card>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <Snackbar visible={!!snack} onDismiss={function () { setSnack(''); }} duration={2500}>{snack}</Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.ink50 },
  scroll: { padding: 12, paddingBottom: 40 },
  card: { backgroundColor: COLORS.white, borderRadius: 12, marginBottom: 12 },
  label: { color: COLORS.ink500, fontWeight: '700', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  input: { marginTop: 6, backgroundColor: COLORS.white },
  hitRow: { paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.ink200 },
  hitName: { fontSize: 14, fontWeight: '600', color: COLORS.ink800 },
  hitMeta: { fontSize: 12, color: COLORS.ink400 },
  lineHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  lineName: { flex: 1, fontSize: 15, fontWeight: '700', color: COLORS.ink900 },
  lineInputs: { flexDirection: 'row', gap: 10 },
  lineInput: { flex: 1, backgroundColor: COLORS.white, marginTop: 6 },
  lineTotal: { marginTop: 8, color: COLORS.ink600, fontWeight: '600' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  totalLabel: { fontSize: 14, fontWeight: '600', color: COLORS.ink600 },
  totalValue: { fontSize: 18, fontWeight: '800', color: COLORS.ink900 },
  submitBtn: { marginTop: 14, borderRadius: 10, paddingVertical: 4 },
});
