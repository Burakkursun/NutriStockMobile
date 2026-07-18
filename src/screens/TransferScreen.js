import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, KeyboardAvoidingView, Platform } from 'react-native';
import {
  Appbar, Card, Text, TextInput, Button, Chip, Divider,
  ActivityIndicator, Snackbar, RadioButton, HelperText,
} from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { api, warehousesApi } from '../api/client';

// ─────────────────────────────────────────────────────────────────
// Faz 1 (Sprint 1B) — TransferScreen: raflar/depolar arası stok taşıma.
//
// Akış (tek ekranda 4 adım, sırayla açılır):
//   1. Ürün ara ve seç (isim/barkod)
//   2. Kaynak raf seç — ürünün gerçek dağılımından (depo/raf/miktar)
//   3. Hedef depo → raf seç
//   4. Miktar + opsiyonel not → Transfer Et
//
// Backend FEFO dilimleriyle taşır (SKT + maliyet korunur) ve Reason=Transfer
// iki hareket yazar; raporlar bunu satış/fire saymaz.
// ─────────────────────────────────────────────────────────────────

export default function TransferScreen() {
  const navigation = useNavigation();

  // 1 — ürün arama
  const [searchText, setSearchText] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [product, setProduct] = useState(null);
  const searchTimer = useRef(null);

  // 2 — kaynak raf
  const [sourceShelves, setSourceShelves] = useState([]);
  const [sourceLoading, setSourceLoading] = useState(false);
  const [fromShelf, setFromShelf] = useState(null); // ProductShelfDto

  // 3 — hedef
  const [warehouses, setWarehouses] = useState([]);
  const [toWarehouse, setToWarehouse] = useState(null);
  const [targetShelves, setTargetShelves] = useState([]);
  const [targetLoading, setTargetLoading] = useState(false);
  const [toShelf, setToShelf] = useState(null); // ShelfDto

  // 4 — miktar + gönder
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [snack, setSnack] = useState('');
  const [done, setDone] = useState(null); // başarı mesajı

  // Depolar bir kez yüklenir.
  useEffect(function () {
    (async function () {
      try {
        var res = await warehousesApi.get('/');
        if (res && res.data && res.data.success) setWarehouses(res.data.warehouses || []);
      } catch (e) { /* snack'e gerek yok; hedef adımında görülür */ }
    })();
  }, []);

  // ── 1. adım: debounce'lu ürün arama ─────────────────────────────
  useEffect(function () {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    if (!searchText || searchText.trim().length < 2 || product) {
      setResults([]);
      return;
    }
    searchTimer.current = setTimeout(async function () {
      setSearching(true);
      try {
        var res = await api.get('', { params: { search: searchText.trim(), pageSize: 8 } });
        setResults((res && res.data && res.data.items) || []);
      } catch (e) {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 350);
    return function () { if (searchTimer.current) clearTimeout(searchTimer.current); };
  }, [searchText, product]);

  const pickProduct = useCallback(async function (p) {
    setProduct(p);
    setResults([]);
    setSearchText(p.name);
    setFromShelf(null);
    setToWarehouse(null);
    setToShelf(null);
    setDone(null);
    setSourceLoading(true);
    try {
      var res = await api.get('/' + p.id + '/shelves');
      setSourceShelves((res && res.data && res.data.shelves) || []);
    } catch (e) {
      setSourceShelves([]);
    } finally {
      setSourceLoading(false);
    }
  }, []);

  function resetProduct() {
    setProduct(null);
    setSearchText('');
    setSourceShelves([]);
    setFromShelf(null);
    setToWarehouse(null);
    setToShelf(null);
    setQuantity('');
    setDone(null);
  }

  // ── 3. adım: hedef depo seçilince rafları getir ──────────────────
  async function pickTargetWarehouse(w) {
    setToWarehouse(w);
    setToShelf(null);
    setTargetLoading(true);
    try {
      var res = await warehousesApi.get('/' + w.id + '/shelves');
      setTargetShelves((res && res.data && res.data.shelves) || []);
    } catch (e) {
      setTargetShelves([]);
    } finally {
      setTargetLoading(false);
    }
  }

  // ── 4. adım: gönder ───────────────────────────────────────────────
  var qty = parseFloat((quantity || '').replace(',', '.'));
  var qtyValid = !isNaN(qty) && qty > 0 && fromShelf && qty <= Number(fromShelf.quantity);
  var sameShelf = fromShelf && toShelf && fromShelf.shelfId === toShelf.id;
  var canSubmit = product && fromShelf && toShelf && qtyValid && !sameShelf && !busy;

  async function submit() {
    if (!canSubmit) return;
    setBusy(true);
    setDone(null);
    try {
      var res = await api.post('/transfer', {
        productId: product.id,
        fromShelfId: fromShelf.shelfId,
        toShelfId: toShelf.id,
        quantity: qty,
        note: note.trim() || null,
      });
      if (res && res.data && res.data.success) {
        setDone(res.data.message || 'Transfer tamamlandı.');
        // Dağılımı tazele — arka arkaya transfer yapılabilsin.
        var fresh = await api.get('/' + product.id + '/shelves');
        setSourceShelves((fresh && fresh.data && fresh.data.shelves) || []);
        setFromShelf(null);
        setToShelf(null);
        setQuantity('');
        setNote('');
      } else {
        setSnack((res && res.data && res.data.message) || 'Transfer başarısız.');
      }
    } catch (e) {
      setSnack((e && e.response && e.response.data && e.response.data.message) || 'Sunucu hatası.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation.goBack(); }} />
        <Appbar.Content title="Stok Transferi" subtitle="Raflar / depolar arası taşıma" />
      </Appbar.Header>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

          {/* ── 1. Ürün ── */}
          <Card style={styles.card}>
            <Card.Content>
              <Text style={styles.stepLabel}>1 · ÜRÜN</Text>
              <TextInput
                mode="outlined"
                label="Ürün adı veya barkod"
                value={searchText}
                onChangeText={function (t) { setSearchText(t); if (product) setProduct(null); }}
                style={styles.input}
                right={product
                  ? <TextInput.Icon icon="close" onPress={resetProduct} />
                  : (searching ? <TextInput.Icon icon="magnify" /> : null)}
              />
              {results.map(function (r) {
                return (
                  <TouchableOpacity key={r.id} onPress={function () { pickProduct(r); }}>
                    <View style={styles.resultRow}>
                      <Text style={styles.resultName}>{r.name}</Text>
                      <Text style={styles.resultMeta}>
                        {r.totalQuantity} {r.unit} · {r.warehouseName}/{r.shelfCode}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </Card.Content>
          </Card>

          {/* ── 2. Kaynak raf ── */}
          {product && (
            <Card style={styles.card}>
              <Card.Content>
                <Text style={styles.stepLabel}>2 · NEREDEN</Text>
                {sourceLoading ? <ActivityIndicator style={{ margin: 12 }} /> : (
                  sourceShelves.length === 0 ? (
                    <Text style={styles.emptyNote}>Bu ürünün hiçbir rafta stoğu yok.</Text>
                  ) : (
                    sourceShelves.map(function (s) {
                      var sel = fromShelf && fromShelf.shelfId === s.shelfId;
                      return (
                        <TouchableOpacity key={s.shelfId} onPress={function () { setFromShelf(s); setDone(null); }}>
                          <View style={[styles.shelfPick, sel && styles.shelfPickSel]}>
                            <RadioButton
                              value={s.shelfId}
                              status={sel ? 'checked' : 'unchecked'}
                              onPress={function () { setFromShelf(s); setDone(null); }}
                            />
                            <View style={{ flex: 1 }}>
                              <Text style={styles.shelfPickTitle}>{s.warehouseName} / {s.shelfCode}</Text>
                              <Text style={styles.shelfPickMeta}>{Number(s.quantity).toLocaleString('tr-TR')} birim mevcut</Text>
                            </View>
                          </View>
                        </TouchableOpacity>
                      );
                    })
                  )
                )}
              </Card.Content>
            </Card>
          )}

          {/* ── 3. Hedef ── */}
          {fromShelf && (
            <Card style={styles.card}>
              <Card.Content>
                <Text style={styles.stepLabel}>3 · NEREYE</Text>
                <Text style={styles.miniLabel}>Depo</Text>
                <View style={styles.chipWrap}>
                  {warehouses.map(function (w) {
                    var sel = toWarehouse && toWarehouse.id === w.id;
                    return (
                      <Chip key={w.id} compact selected={sel}
                        onPress={function () { pickTargetWarehouse(w); }}
                        style={[styles.selChip, sel && styles.selChipOn]}
                        textStyle={sel ? styles.selChipTextOn : null}>
                        {w.name}
                      </Chip>
                    );
                  })}
                </View>

                {toWarehouse && (
                  <>
                    <Text style={styles.miniLabel}>Raf</Text>
                    {targetLoading ? <ActivityIndicator style={{ margin: 10 }} /> : (
                      targetShelves.length === 0 ? (
                        <Text style={styles.emptyNote}>
                          Bu depoda raf yok — Depo Yönetimi'nden raf ekleyin.
                        </Text>
                      ) : (
                        <View style={styles.chipWrap}>
                          {targetShelves.map(function (s) {
                            var sel = toShelf && toShelf.id === s.id;
                            var disabled = fromShelf.shelfId === s.id;
                            return (
                              <Chip key={s.id} compact selected={sel} disabled={disabled}
                                onPress={function () { setToShelf(s); setDone(null); }}
                                style={[styles.selChip, sel && styles.selChipOn]}
                                textStyle={sel ? styles.selChipTextOn : null}>
                                {s.shelfCode}
                              </Chip>
                            );
                          })}
                        </View>
                      )
                    )}
                  </>
                )}
              </Card.Content>
            </Card>
          )}

          {/* ── 4. Miktar + gönder ── */}
          {fromShelf && toShelf && (
            <Card style={styles.card}>
              <Card.Content>
                <Text style={styles.stepLabel}>4 · MİKTAR</Text>
                <TextInput
                  mode="outlined"
                  label={'Miktar (mevcut: ' + Number(fromShelf.quantity).toLocaleString('tr-TR') + ')'}
                  value={quantity}
                  onChangeText={setQuantity}
                  keyboardType="numeric"
                  style={styles.input}
                  disabled={busy}
                />
                {quantity.length > 0 && !qtyValid && (
                  <HelperText type="error" visible={true}>
                    0'dan büyük ve mevcut stoktan ({Number(fromShelf.quantity).toLocaleString('tr-TR')}) küçük/eşit olmalı.
                  </HelperText>
                )}
                <TextInput
                  mode="outlined"
                  label="Not (opsiyonel)"
                  value={note}
                  onChangeText={setNote}
                  style={styles.input}
                  disabled={busy}
                />
                <Button
                  mode="contained"
                  icon="swap-horizontal"
                  onPress={submit}
                  loading={busy}
                  disabled={!canSubmit}
                  style={styles.submitBtn}
                >
                  Transfer Et
                </Button>
              </Card.Content>
            </Card>
          )}

          {done && (
            <Card style={[styles.card, styles.doneCard]}>
              <Card.Content>
                <Text style={styles.doneText}>✓ {done}</Text>
              </Card.Content>
            </Card>
          )}

        </ScrollView>
      </KeyboardAvoidingView>

      <Snackbar visible={!!snack} onDismiss={function () { setSnack(''); }} duration={2500}>
        {snack}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f7' },
  scroll: { padding: 12, paddingBottom: 40 },

  card: { backgroundColor: 'white', borderRadius: 12, marginBottom: 12 },
  stepLabel: { color: '#0e6e5c', fontWeight: '800', fontSize: 11, letterSpacing: 0.8, marginBottom: 6 },
  input: { marginTop: 6, backgroundColor: 'white' },
  miniLabel: { color: '#888', fontSize: 11, marginTop: 10, marginBottom: 4 },

  resultRow: { paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#e5e5e5' },
  resultName: { fontSize: 14.5, fontWeight: '600', color: '#222' },
  resultMeta: { fontSize: 12, color: '#888', marginTop: 1 },

  emptyNote: { color: '#999', fontSize: 13, fontStyle: 'italic', marginVertical: 8 },

  shelfPick: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, paddingVertical: 4, paddingRight: 8 },
  shelfPickSel: { backgroundColor: '#ecf5f2' },
  shelfPickTitle: { fontSize: 14, fontWeight: '600', color: '#222' },
  shelfPickMeta: { fontSize: 12, color: '#888' },

  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  selChip: { backgroundColor: '#f1f1f1' },
  selChipOn: { backgroundColor: '#0e6e5c' },
  selChipTextOn: { color: 'white' },

  submitBtn: { marginTop: 14, borderRadius: 10, paddingVertical: 4 },

  doneCard: { backgroundColor: '#e8f5e9' },
  doneText: { color: '#2e7d32', fontWeight: '700' },
});
