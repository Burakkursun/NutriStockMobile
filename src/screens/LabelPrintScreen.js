import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, StyleSheet, ScrollView, Alert, TouchableOpacity, Platform,
} from 'react-native';
import {
  Appbar, Card, Text, TextInput, Button, IconButton,
  ActivityIndicator, Portal, Modal, Divider, Chip, Snackbar,
} from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { api as inventoryApi } from '../api/client';
import { qrSvgString } from '../utils/qrSvg';

// ─────────────────────────────────────────────────────────────────
// Sprint 18 — LabelPrintScreen
//
// Bir veya birden çok ürün için QR + ürün adı + SKU içeren etiketleri
// A4 sayfada grid olarak üretir. Default layout: 4×10 = 40 etiket/sayfa.
// Aynı ürünü N adet seçmek mümkün — A4'te ardışık 10 etiket basılır.
// Etiket QR kodu Sku'yu tercih eder, yoksa Barcode'a düşer.
// ─────────────────────────────────────────────────────────────────

const COLS = 4;
const ROWS = 10;
const LABELS_PER_PAGE = COLS * ROWS;

function escapeHtml(s) {
  if (s == null) return '';
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// HTML template: 4×10 etiket grid. mm bazlı boyut → printer-friendly.
function buildHtml(labels, companyName) {
  // Each label cell renders: QR (40mm), name (top), sku (bottom)
  var cells = labels.map(function (lbl) {
    return (
      '<div class="cell">' +
        '<div class="qr">' + lbl.qrSvg + '</div>' +
        '<div class="meta">' +
          '<div class="name">' + escapeHtml(lbl.name) + '</div>' +
          '<div class="sku">' + escapeHtml(lbl.subtitle) + '</div>' +
        '</div>' +
      '</div>'
    );
  }).join('');

  return (
    '<!DOCTYPE html><html><head><meta charset="utf-8"/>' +
    '<style>' +
    '@page { size: A4; margin: 8mm; }' +
    '* { box-sizing: border-box; font-family: -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; }' +
    'body { margin: 0; padding: 0; }' +
    '.grid {' +
      ' display: grid;' +
      ' grid-template-columns: repeat(' + COLS + ', 1fr);' +
      ' gap: 2mm;' +
    ' }' +
    '.cell {' +
      ' border: 0.5pt dashed #aaa;' +
      ' padding: 2mm;' +
      ' display: flex;' +
      ' align-items: center;' +
      ' gap: 2mm;' +
      ' page-break-inside: avoid;' +
      ' height: 25mm;' +
    ' }' +
    '.cell .qr { flex: 0 0 auto; width: 20mm; height: 20mm; }' +
    '.cell .qr svg { width: 100%; height: 100%; display: block; }' +
    '.cell .meta { flex: 1 1 auto; overflow: hidden; }' +
    '.cell .name { font-weight: 700; font-size: 8pt; line-height: 1.15; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }' +
    '.cell .sku { color: #0b584a; font-weight: 700; font-size: 7pt; margin-top: 1mm; letter-spacing: 0.2pt; }' +
    '.cell .brand { color: #888; font-size: 6pt; margin-top: 0.5mm; }' +
    '</style></head><body>' +
    '<div class="grid">' + cells + '</div>' +
    '</body></html>'
  );
}

export default function LabelPrintScreen() {
  const navigation = useNavigation();

  // Selected products as { id, name, sku, barcode, count }
  const [picks, setPicks] = useState([]);
  const [pickerVisible, setPickerVisible] = useState(false);

  const [busy, setBusy] = useState(false);
  const [snack, setSnack] = useState('');

  const totalLabels = useMemo(function () {
    return picks.reduce(function (n, p) { return n + (Number(p.count) || 0); }, 0);
  }, [picks]);

  const pages = Math.max(1, Math.ceil(totalLabels / LABELS_PER_PAGE));

  function addPick(prod) {
    setPicks(function (prev) {
      // If product already in list, just increment.
      for (var i = 0; i < prev.length; i++) {
        if (prev[i].id === prod.id) {
          var copy = prev.slice();
          copy[i] = Object.assign({}, copy[i], { count: (copy[i].count || 0) + 1 });
          return copy;
        }
      }
      return prev.concat([{
        id: prod.id,
        name: prod.name,
        sku: prod.sku || '',
        barcode: prod.barcode || '',
        count: 1,
      }]);
    });
    setPickerVisible(false);
  }

  function updateCount(idx, newCount) {
    var n = parseInt(newCount, 10);
    if (!Number.isFinite(n) || n < 0) n = 0;
    if (n > 999) n = 999;
    setPicks(function (prev) {
      var copy = prev.slice();
      copy[idx] = Object.assign({}, copy[idx], { count: n });
      return copy;
    });
  }

  function removePick(idx) {
    setPicks(function (prev) {
      var copy = prev.slice();
      copy.splice(idx, 1);
      return copy;
    });
  }

  async function generatePdf(asShare) {
    if (totalLabels === 0) {
      Alert.alert('Eksik', 'En az 1 etiket eklemelisin.');
      return;
    }
    setBusy(true);
    try {
      // Flatten: each pick expanded N times into the label list.
      var labels = [];
      for (var i = 0; i < picks.length; i++) {
        var p = picks[i];
        var payload = p.sku || p.barcode || p.name;
        var qr = qrSvgString(payload, 0, '#ffffff', '#000000');
        for (var k = 0; k < (p.count || 0); k++) {
          labels.push({
            qrSvg: qr,
            name: p.name,
            subtitle: p.sku ? p.sku : (p.barcode ? '#' + p.barcode : ''),
          });
        }
      }

      var html = buildHtml(labels);
      if (asShare) {
        var res = await Print.printToFileAsync({ html: html, base64: false });
        if (res && res.uri) {
          var canShare = await Sharing.isAvailableAsync();
          if (canShare) {
            await Sharing.shareAsync(res.uri, {
              mimeType: 'application/pdf',
              dialogTitle: 'Etiketleri Paylaş',
              UTI: 'com.adobe.pdf',
            });
          } else {
            setSnack('PDF: ' + res.uri);
          }
        }
      } else {
        await Print.printAsync({ html: html });
      }
    } catch (e) {
      Alert.alert('Hata', (e && e.message) || 'PDF oluşturulamadı.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation && navigation.goBack && navigation.goBack(); }} />
        <Appbar.Content
          title="QR Etiket Yazdır"
          subtitle={totalLabels + ' etiket · ' + pages + ' sayfa'}
        />
        <Appbar.Action
          icon="share-variant"
          onPress={function () { generatePdf(true); }}
          disabled={busy || totalLabels === 0}
          accessibilityLabel="PDF paylas"
        />
        <Appbar.Action
          icon="printer"
          onPress={function () { generatePdf(false); }}
          disabled={busy || totalLabels === 0}
          accessibilityLabel="Yazdir"
        />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.scroll}>
        <Card style={styles.card}>
          <Card.Content>
            <Text style={styles.sectionLabel}>Etiket Listesi</Text>
            <Text style={styles.hint}>
              A4 sayfada {COLS}×{ROWS} = {LABELS_PER_PAGE} etiket. Bir ürünü çoklu adetle ekleyebilirsin.
            </Text>

            {picks.length === 0 ? (
              <Text style={styles.empty}>Henüz ürün eklenmedi.</Text>
            ) : (
              picks.map(function (p, idx) {
                return (
                  <View key={p.id + '-' + idx} style={styles.lineRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.lineName} numberOfLines={1}>{p.name}</Text>
                      <Text style={styles.lineSub} numberOfLines={1}>
                        {p.sku ? 'SKU: ' + p.sku : (p.barcode ? '#' + p.barcode : '—')}
                      </Text>
                    </View>
                    <TextInput
                      mode="outlined"
                      value={String(p.count)}
                      onChangeText={function (v) { updateCount(idx, v); }}
                      keyboardType="numeric"
                      dense
                      style={styles.countInput}
                    />
                    <IconButton icon="trash-can-outline" onPress={function () { removePick(idx); }} />
                  </View>
                );
              })
            )}

            <Button
              mode="contained-tonal"
              icon="plus"
              onPress={function () { setPickerVisible(true); }}
              style={styles.addBtn}
              disabled={busy}
            >
              Ürün Ekle
            </Button>
          </Card.Content>
        </Card>

        <Card style={styles.card}>
          <Card.Content>
            <Text style={styles.sectionLabel}>Özet</Text>
            <View style={styles.summaryRow}>
              <View>
                <Text style={styles.summaryLabel}>Toplam Etiket</Text>
                <Text style={styles.summaryValue}>{totalLabels}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.summaryLabel}>A4 Sayfa</Text>
                <Text style={styles.summaryValue}>{pages}</Text>
              </View>
            </View>
          </Card.Content>
        </Card>

        <View style={styles.actionRow}>
          <Button
            mode="contained-tonal"
            icon="printer"
            onPress={function () { generatePdf(false); }}
            loading={busy}
            disabled={busy || totalLabels === 0}
            style={styles.actionBtn}
          >
            Yazdır
          </Button>
          <Button
            mode="contained"
            icon="share-variant"
            onPress={function () { generatePdf(true); }}
            loading={busy}
            disabled={busy || totalLabels === 0}
            style={[styles.actionBtn, styles.shareBtn]}
          >
            PDF Paylaş
          </Button>
        </View>
      </ScrollView>

      <ProductPicker
        visible={pickerVisible}
        onClose={function () { setPickerVisible(false); }}
        onPick={addPick}
      />

      <Snackbar visible={!!snack} onDismiss={function () { setSnack(''); }} duration={2400}>
        {snack}
      </Snackbar>
    </View>
  );
}

// ─── Inline ProductPicker (same shape we use in NewDocument) ───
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
        setItems((res && res.data && res.data.items) || []);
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
                    {p.sku ? 'SKU: ' + p.sku + ' · ' : ''}#{p.barcode}{p.unit ? ' · ' + p.unit : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
            {items.length === 0 ? (
              <Text style={[styles.empty, { textAlign: 'center', paddingVertical: 24 }]}>Sonuç yok.</Text>
            ) : null}
          </ScrollView>
        )}
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f4f4' },
  scroll: { padding: 12, paddingBottom: 32 },

  card: { marginBottom: 12, backgroundColor: 'white' },
  sectionLabel: { fontWeight: '700', color: '#666', textTransform: 'uppercase', fontSize: 11, letterSpacing: 0.5, marginBottom: 6 },
  hint: { color: '#888', fontSize: 12, marginBottom: 8 },

  empty: { color: '#888', fontSize: 12, paddingVertical: 12, textAlign: 'center' },

  lineRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#eee' },
  lineName: { fontWeight: '700' },
  lineSub: { color: '#888', fontSize: 12, marginTop: 2 },
  countInput: { width: 70, backgroundColor: 'white', marginHorizontal: 4 },

  addBtn: { marginTop: 8, borderRadius: 10, alignSelf: 'flex-start' },

  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  summaryLabel: { fontSize: 10, color: '#888', textTransform: 'uppercase' },
  summaryValue: { fontSize: 22, fontWeight: '800', color: '#0b584a' },

  actionRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  actionBtn: { flex: 1, borderRadius: 10 },
  shareBtn: { backgroundColor: '#0e6e5c' },

  modal: { backgroundColor: 'white', marginHorizontal: 12, marginTop: 60, marginBottom: 12, borderRadius: 12, padding: 12, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontWeight: '700' },
  modalInput: { backgroundColor: 'white', marginVertical: 8 },
  modalList: { maxHeight: 360 },
  modalItem: { paddingVertical: 10, paddingHorizontal: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#eee' },
  modalItemPrimary: { fontWeight: '600' },
  modalItemSub: { color: '#888', fontSize: 11, marginTop: 2 },
});
