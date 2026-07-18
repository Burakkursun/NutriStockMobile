import React, { useState, useCallback, useEffect } from 'react';
import {
  View, StyleSheet, ScrollView, Alert, TouchableOpacity, KeyboardAvoidingView, Platform,
} from 'react-native';
import {
  Appbar, TextInput, Button, Chip, Card, Text,
  ActivityIndicator, IconButton, Divider, Snackbar, Portal, Modal,
} from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { documentsApi, partiesApi, api as inventoryApi } from '../api/client';

// ─────────────────────────────────────────────────────────────────
// Sprint 10 — NewDocumentScreen
//
// Belge oluşturma akışı:
//   1) Belge tipi seç (İrsaliye Girişi / Satış / İade / Sayım Düzelt.)
//   2) Tedarikçi/Müşteri seç (modal) — opsiyonel
//   3) Belge no + tarih + not
//   4) Kalemleri ekle: ürün ara → seç → miktar + birim fiyat
//   5) "Kaydet"
// ─────────────────────────────────────────────────────────────────

const DOC_TYPES = [
  { id: 'PurchaseIn', label: 'İrsaliye Girişi', icon: 'truck-delivery',  color: '#1565c0' },
  { id: 'Sale',       label: 'Satış',           icon: 'cart-arrow-up',   color: '#2e7d32' },
  { id: 'Return',     label: 'İade',            icon: 'undo-variant',    color: '#ef6c00' },
  { id: 'Adjustment', label: 'Sayım Düzelt.',   icon: 'clipboard-check', color: '#2a806c' },
];

export default function NewDocumentScreen() {
  const navigation = useNavigation();

  const [docType, setDocType]       = useState('PurchaseIn');
  const [docNo, setDocNo]           = useState('');
  const [notes, setNotes]           = useState('');
  const [partyId, setPartyId]       = useState(null);
  const [partyName, setPartyName]   = useState('');
  const [lines, setLines]           = useState([]); // [{ productId, productName, sku, quantity, unitPrice }]
  const [busy, setBusy]             = useState(false);

  const [partyPickerVisible, setPartyPickerVisible]     = useState(false);
  const [productPickerVisible, setProductPickerVisible] = useState(false);

  const [snackText, setSnackText] = useState('');

  const total = lines.reduce(function (sum, l) {
    return sum + (Number(l.quantity || 0) * Number(l.unitPrice || 0));
  }, 0);
  const totalQty = lines.reduce(function (sum, l) {
    return sum + Number(l.quantity || 0);
  }, 0);

  const addLine = useCallback(function (product) {
    setLines(function (prev) {
      return prev.concat([{
        productId: product.id,
        productName: product.name,
        sku:     product.sku || '',
        barcode: product.barcode || '',
        unit:    product.unit || '',
        quantity: 1,
        unitPrice: Number(product.unitPrice) > 0 ? Number(product.unitPrice) : 0,
        // Sprint 11 — issue tracking per line
        recipient: '',
        requester: '',
        destinationZone: '',
        showDetails: false,
      }]);
    });
    setProductPickerVisible(false);
  }, []);

  const updateLine = useCallback(function (idx, patch) {
    setLines(function (prev) {
      var next = prev.slice();
      next[idx] = Object.assign({}, next[idx], patch);
      return next;
    });
  }, []);

  const removeLine = useCallback(function (idx) {
    setLines(function (prev) {
      var next = prev.slice();
      next.splice(idx, 1);
      return next;
    });
  }, []);

  async function save() {
    if (lines.length === 0) {
      Alert.alert('Hata', 'En az 1 kalem ekle.');
      return;
    }
    setBusy(true);
    try {
      var body = {
        documentType: docType,
        documentNo:   docNo.trim() || null,
        partyId:      partyId,
        notes:        notes.trim() || null,
        lines: lines.map(function (l) {
          return {
            productId: l.productId,
            quantity:  Number(l.quantity) || 0,
            unitPrice: Number(l.unitPrice) || 0,
            // Sprint 11 — forward issue tracking only if user typed something
            recipient:       (l.recipient       && l.recipient.trim())       ? l.recipient.trim()       : null,
            requester:       (l.requester       && l.requester.trim())       ? l.requester.trim()       : null,
            destinationZone: (l.destinationZone && l.destinationZone.trim()) ? l.destinationZone.trim() : null,
          };
        }),
      };
      var res = await documentsApi.post('', body);
      if (res && res.data && res.data.success) {
        setSnackText('Belge kaydedildi.');
        setTimeout(function () {
          if (navigation && navigation.goBack) navigation.goBack();
        }, 600);
      } else {
        Alert.alert('Hata', (res && res.data && res.data.message) || 'Belge kaydedilemedi.');
      }
    } catch (err) {
      var msg = (err && err.response && err.response.data && err.response.data.message)
            || (err && err.message)
            || 'Sunucu hatası.';
      Alert.alert('Hata', msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation && navigation.goBack && navigation.goBack(); }} />
        <Appbar.Content title="Yeni Belge" />
        <Appbar.Action
          icon="content-save"
          onPress={save}
          disabled={busy || lines.length === 0}
        />
      </Appbar.Header>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

          {/* 1. Belge tipi */}
          <Text style={styles.sectionLabel}>Belge Tipi</Text>
          <View style={styles.typeRow}>
            {DOC_TYPES.map(function (t) {
              var active = docType === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  onPress={function () { setDocType(t.id); }}
                  style={[styles.typeBtn, active && { backgroundColor: t.color }]}
                  disabled={busy}
                >
                  <Text style={[styles.typeBtnText, active && { color: 'white' }]}>{t.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* 2. Party */}
          <Text style={styles.sectionLabel}>
            {docType === 'PurchaseIn' || docType === 'Return' ? 'Tedarikçi' : 'Müşteri'}
            <Text style={styles.optionalHint}> (opsiyonel)</Text>
          </Text>
          <TouchableOpacity onPress={function () { setPartyPickerVisible(true); }} disabled={busy}>
            <View style={styles.partyBox}>
              {partyId ? (
                <>
                  <Text style={styles.partyName}>🏢 {partyName}</Text>
                  <IconButton
                    icon="close"
                    size={18}
                    onPress={function () { setPartyId(null); setPartyName(''); }}
                  />
                </>
              ) : (
                <Text style={styles.partyPlaceholder}>+ Firma seç veya yeni ekle</Text>
              )}
            </View>
          </TouchableOpacity>

          {/* 3. Belge no + not */}
          <TextInput
            mode="outlined"
            label="Belge No (örn. İrsaliye 1662)"
            value={docNo}
            onChangeText={setDocNo}
            style={styles.input}
            disabled={busy}
          />
          <TextInput
            mode="outlined"
            label="Not"
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={2}
            style={styles.input}
            disabled={busy}
          />

          {/* 4. Kalemler */}
          <View style={styles.linesHeader}>
            <Text style={styles.sectionLabel}>Kalemler ({lines.length})</Text>
            <Button
              mode="contained-tonal"
              icon="plus"
              onPress={function () { setProductPickerVisible(true); }}
              disabled={busy}
              compact
            >
              Kalem ekle
            </Button>
          </View>

          {lines.length === 0 ? (
            <View style={styles.emptyLines}>
              <Text style={styles.dim}>Henüz kalem yok. "Kalem ekle" ile başla.</Text>
            </View>
          ) : (
            lines.map(function (l, idx) {
              var lineTotal = (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0);
              return (
                <Card key={idx} style={styles.lineCard}>
                  <Card.Content>
                    <View style={styles.lineHeader}>
                      <Text style={styles.lineName} numberOfLines={1}>{l.productName}</Text>
                      <IconButton icon="trash-can-outline" size={18} onPress={function () { removeLine(idx); }} />
                    </View>
                    {l.sku || l.barcode ? (
                      <Text style={styles.lineSub}>
                        {l.sku ? 'SKU: ' + l.sku : ''}{l.sku && l.barcode ? ' · ' : ''}{l.barcode ? '#' + l.barcode : ''}
                      </Text>
                    ) : null}
                    <View style={styles.lineInputs}>
                      <TextInput
                        mode="outlined"
                        label="Miktar"
                        value={String(l.quantity)}
                        onChangeText={function (v) { updateLine(idx, { quantity: v.replace(',', '.') }); }}
                        keyboardType="numeric"
                        style={styles.lineQty}
                        dense
                        disabled={busy}
                      />
                      <TextInput
                        mode="outlined"
                        label="Birim ₺"
                        value={String(l.unitPrice)}
                        onChangeText={function (v) { updateLine(idx, { unitPrice: v.replace(',', '.') }); }}
                        keyboardType="numeric"
                        style={styles.linePrice}
                        dense
                        disabled={busy}
                      />
                    </View>

                    {/* Sprint 11 — per-line issue tracking toggle */}
                    <TouchableOpacity
                      onPress={function () { updateLine(idx, { showDetails: !l.showDetails }); }}
                      style={styles.lineDetailToggle}
                      disabled={busy}
                    >
                      <Text style={styles.lineDetailToggleText}>
                        {l.showDetails ? '− Detayları gizle' : '+ Alan kişi / İsteyen / Bölge'}
                      </Text>
                    </TouchableOpacity>

                    {l.showDetails ? (
                      <View style={styles.lineDetailBlock}>
                        <TextInput
                          mode="outlined"
                          label="Alan kişi"
                          value={l.recipient || ''}
                          onChangeText={function (v) { updateLine(idx, { recipient: v }); }}
                          style={styles.lineDetailInput}
                          maxLength={128}
                          dense
                          disabled={busy}
                        />
                        <TextInput
                          mode="outlined"
                          label="İsteyen formen"
                          value={l.requester || ''}
                          onChangeText={function (v) { updateLine(idx, { requester: v }); }}
                          style={styles.lineDetailInput}
                          maxLength={128}
                          dense
                          disabled={busy}
                        />
                        <TextInput
                          mode="outlined"
                          label="Kullanılan Bölge"
                          value={l.destinationZone || ''}
                          onChangeText={function (v) { updateLine(idx, { destinationZone: v }); }}
                          style={styles.lineDetailInput}
                          maxLength={128}
                          autoCapitalize="characters"
                          dense
                          disabled={busy}
                        />
                      </View>
                    ) : null}

                    <Text style={styles.lineTotal}>= ₺{lineTotal.toFixed(2)}</Text>
                  </Card.Content>
                </Card>
              );
            })
          )}

          {/* 5. Totaller */}
          <Divider style={styles.divider} />
          <View style={styles.totalsRow}>
            <View>
              <Text style={styles.totalsLabel}>Toplam Adet</Text>
              <Text style={styles.totalsValue}>{totalQty.toFixed(0)}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.totalsLabel}>Toplam Tutar</Text>
              <Text style={[styles.totalsValue, styles.totalAmt]}>₺{total.toFixed(2)}</Text>
            </View>
          </View>

          <Button
            mode="contained"
            icon="content-save"
            onPress={save}
            disabled={busy || lines.length === 0}
            loading={busy}
            style={styles.saveBtn}
          >
            Belgeyi Kaydet
          </Button>

        </ScrollView>
      </KeyboardAvoidingView>

      {/* Party picker */}
      <PartyPicker
        visible={partyPickerVisible}
        onClose={function () { setPartyPickerVisible(false); }}
        defaultType={docType === 'Sale' ? 'Customer' : 'Supplier'}
        onPick={function (p) {
          setPartyId(p.id);
          setPartyName(p.name);
          setPartyPickerVisible(false);
        }}
      />

      {/* Product picker */}
      <ProductPicker
        visible={productPickerVisible}
        onClose={function () { setProductPickerVisible(false); }}
        onPick={addLine}
      />

      <Snackbar visible={!!snackText} onDismiss={function () { setSnackText(''); }} duration={1200}>
        {snackText}
      </Snackbar>
    </View>
  );
}

// ─── PartyPicker (inline component) ───
function PartyPicker(props) {
  const [text, setText] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');

  useEffect(function () {
    if (!props.visible) return;
    var t = setTimeout(async function () {
      setLoading(true);
      try {
        var res = await partiesApi.get('', { params: { search: text || undefined, partyType: props.defaultType } });
        setItems((res && res.data && res.data.items) || []);
      } catch (e) { /* swallow — UI shows empty */ }
      finally { setLoading(false); }
    }, 250);
    return function () { clearTimeout(t); };
  }, [text, props.visible, props.defaultType]);

  async function createParty() {
    if (!newName.trim()) return;
    setLoading(true);
    try {
      var res = await partiesApi.post('', { name: newName.trim(), partyType: props.defaultType });
      if (res && res.data && res.data.success && res.data.party) {
        props.onPick(res.data.party);
        setNewName('');
        setCreating(false);
      }
    } catch (e) {
      Alert.alert('Hata', 'Firma oluşturulamadı.');
    } finally { setLoading(false); }
  }

  return (
    <Portal>
      <Modal visible={props.visible} onDismiss={props.onClose} contentContainerStyle={styles.modal}>
        <View style={styles.modalHeader}>
          <Text variant="titleMedium" style={styles.modalTitle}>Firma Seç</Text>
          <IconButton icon="close" onPress={props.onClose} />
        </View>
        <TextInput
          mode="outlined"
          placeholder="Ara veya yeni ekle..."
          value={text}
          onChangeText={setText}
          style={styles.modalInput}
          left={<TextInput.Icon icon="magnify" />}
        />
        {loading ? (
          <ActivityIndicator style={{ marginTop: 12 }} />
        ) : (
          <ScrollView style={styles.modalList}>
            {items.map(function (p) {
              return (
                <TouchableOpacity key={p.id} onPress={function () { props.onPick(p); }} style={styles.modalItem}>
                  <Text style={styles.modalItemPrimary}>{p.name}</Text>
                  <Text style={styles.modalItemSub}>
                    {p.partyType}{p.city ? ' · ' + p.city : ''}{p.taxNo ? ' · VKN: ' + p.taxNo : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
            {items.length === 0 ? (
              <Text style={[styles.dim, { textAlign: 'center', paddingVertical: 24 }]}>
                Sonuç yok. Aşağıdan yeni ekleyebilirsin.
              </Text>
            ) : null}
          </ScrollView>
        )}
        <Divider />
        {creating ? (
          <View style={{ padding: 12 }}>
            <TextInput
              mode="outlined"
              label="Firma adı"
              value={newName}
              onChangeText={setNewName}
              style={{ marginBottom: 8 }}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
              <Button onPress={function () { setCreating(false); }}>Vazgeç</Button>
              <Button mode="contained" onPress={createParty} loading={loading}>Kaydet</Button>
            </View>
          </View>
        ) : (
          <Button mode="text" icon="plus" onPress={function () { setCreating(true); }}>
            Yeni firma ekle
          </Button>
        )}
      </Modal>
    </Portal>
  );
}

// ─── ProductPicker (inline component) ───
function ProductPicker(props) {
  const [text, setText] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(function () {
    if (!props.visible) return;
    var t = setTimeout(async function () {
      setLoading(true);
      try {
        var res = await inventoryApi.get('', { params: { search: text || undefined, pageSize: 30 } });
        var rows = (res && res.data && res.data.items) || [];
        setItems(rows);
      } catch (e) { /* swallow */ }
      finally { setLoading(false); }
    }, 250);
    return function () { clearTimeout(t); };
  }, [text, props.visible]);

  return (
    <Portal>
      <Modal visible={props.visible} onDismiss={props.onClose} contentContainerStyle={styles.modal}>
        <View style={styles.modalHeader}>
          <Text variant="titleMedium" style={styles.modalTitle}>Ürün Seç</Text>
          <IconButton icon="close" onPress={props.onClose} />
        </View>
        <TextInput
          mode="outlined"
          placeholder="Ürün adı / barkod / SKU..."
          value={text}
          onChangeText={setText}
          style={styles.modalInput}
          left={<TextInput.Icon icon="magnify" />}
        />
        {loading ? (
          <ActivityIndicator style={{ marginTop: 12 }} />
        ) : (
          <ScrollView style={styles.modalList}>
            {items.map(function (p) {
              return (
                <TouchableOpacity key={p.id} onPress={function () { props.onPick(p); }} style={styles.modalItem}>
                  <Text style={styles.modalItemPrimary}>{p.name}</Text>
                  <Text style={styles.modalItemSub}>
                    {p.sku ? 'SKU: ' + p.sku + ' · ' : ''}#{p.barcode}{p.unit ? ' · ' + p.unit : ''}{' · stok: ' + (p.totalQuantity || 0)}
                  </Text>
                </TouchableOpacity>
              );
            })}
            {items.length === 0 ? (
              <Text style={[styles.dim, { textAlign: 'center', paddingVertical: 24 }]}>
                Sonuç yok.
              </Text>
            ) : null}
          </ScrollView>
        )}
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f4f4' },
  scroll: { padding: 16, paddingBottom: 48 },

  sectionLabel: { color: '#666', fontWeight: '700', textTransform: 'uppercase', fontSize: 11, letterSpacing: 0.5, marginTop: 12, marginBottom: 6 },
  optionalHint: { color: '#999', fontSize: 10, fontWeight: '400' },

  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeBtn: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#d5e9e3' },
  typeBtnText: { color: '#0b584a', fontWeight: '700', fontSize: 12 },

  partyBox: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: 'white', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12,
    borderWidth: 1, borderColor: '#ddd', marginBottom: 4,
  },
  partyName: { fontWeight: '600', flex: 1 },
  partyPlaceholder: { color: '#888' },

  input: { marginTop: 6, backgroundColor: 'white' },

  linesHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  emptyLines: { backgroundColor: 'white', padding: 16, borderRadius: 10, alignItems: 'center', marginTop: 6 },
  dim: { color: '#888', fontSize: 12 },

  lineCard: { marginTop: 8, backgroundColor: 'white' },
  lineHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  lineName: { flex: 1, fontWeight: '700' },
  lineSub: { color: '#888', fontSize: 11, marginBottom: 4 },
  lineInputs: { flexDirection: 'row', gap: 8, marginTop: 4 },
  lineQty:   { flex: 1, backgroundColor: 'white' },
  linePrice: { flex: 1, backgroundColor: 'white' },
  lineTotal: { marginTop: 6, color: '#0b584a', fontWeight: '700' },

  // Sprint 11
  lineDetailToggle: { marginTop: 6 },
  lineDetailToggleText: { color: '#2a806c', fontSize: 11, fontWeight: '700' },
  lineDetailBlock: {
    marginTop: 6,
    backgroundColor: '#faf7ff',
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e6dffc',
  },
  lineDetailInput: { backgroundColor: 'white', marginBottom: 6 },

  divider: { marginVertical: 12 },
  totalsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  totalsLabel: { fontSize: 10, color: '#666', textTransform: 'uppercase', letterSpacing: 0.3 },
  totalsValue: { fontSize: 20, fontWeight: '800', color: '#1a1a1a' },
  totalAmt: { color: '#2e7d32' },

  saveBtn: { marginTop: 14, borderRadius: 10, paddingVertical: 4 },

  // modal styles
  modal: { backgroundColor: 'white', marginHorizontal: 12, marginTop: 60, marginBottom: 12, borderRadius: 12, padding: 12, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontWeight: '700' },
  modalInput: { backgroundColor: 'white', marginVertical: 8 },
  modalList: { maxHeight: 320 },
  modalItem: { paddingVertical: 10, paddingHorizontal: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#eee' },
  modalItemPrimary: { fontWeight: '600' },
  modalItemSub: { color: '#888', fontSize: 11, marginTop: 2 },
});
