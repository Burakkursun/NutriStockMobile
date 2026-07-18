import React, { useState, useEffect, useCallback } from 'react';
import {
  View, StyleSheet, ScrollView, Alert, Platform,
} from 'react-native';
import {
  Appbar, Card, Text, Chip, Divider, ActivityIndicator,
  Button, Snackbar,
} from 'react-native-paper';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import { documentsApi } from '../api/client';

// ─────────────────────────────────────────────────────────────────
// Sprint 13 — DocumentDetailScreen
//
// Belge detayı + PDF üretim/paylaşım. Backend zaten GET /Documents/{id}
// ile zengin payload veriyor (party + lines + totals). Bu ekran:
//
//   • Belge başlığı, tip, no, tarih (renk kodlu)
//   • Tedarikçi/Müşteri kartı (varsa: vergi no + tel + adres)
//   • Kalemler tablosu (sku/isim/adet/birim/tutar) + per-line not
//   • Toplam panel (adet + tutar)
//   • Sprint 11 alanları (recipient/requester/zone) — özet section
//
// "PDF olarak Paylaş" → HTML üretip expo-print ile dosyaya yazıyor,
// sonra expo-sharing OS share sheet'i açıyor (e-posta, WhatsApp,
// Google Drive, vs.). Tamamen client-side; backend tarafında bir PDF
// kütüphanesi zorunluluğu yok.
// ─────────────────────────────────────────────────────────────────

const TYPE_LABEL = {
  PurchaseIn: 'İrsaliye Girişi',
  Sale:       'Satış',
  Return:     'İade',
  Adjustment: 'Sayım Düzeltmesi',
};

const TYPE_COLOR = {
  PurchaseIn: { bg: '#e3f2fd', fg: '#0d47a1', border: '#1565c0' },
  Sale:       { bg: '#e8f5e9', fg: '#1b5e20', border: '#2e7d32' },
  Return:     { bg: '#fff3e0', fg: '#bf360c', border: '#ef6c00' },
  Adjustment: { bg: '#d5e9e3', fg: '#0b584a', border: '#2a806c' },
};

function formatDate(iso) {
  if (!iso) return '—';
  try {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return [
      String(d.getDate()).padStart(2, '0'),
      String(d.getMonth() + 1).padStart(2, '0'),
      d.getFullYear(),
    ].join('.');
  } catch (e) { return '—'; }
}

function formatMoney(v) {
  if (v == null || !Number.isFinite(Number(v))) return '₺0,00';
  try {
    return '₺' + Number(v).toLocaleString('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  } catch (e) { return '₺' + Number(v).toFixed(2); }
}

function escapeHtml(s) {
  if (s == null) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ─── HTML template for PDF rendering ───
// Single self-contained string; expo-print converts it to a PDF file.
// Inline CSS keeps the file portable (no remote fonts/images).
function buildHtml(doc) {
  var typeLabel = TYPE_LABEL[doc.documentType] || doc.documentType;
  var partyBlock = '';
  if (doc.partyName) {
    partyBlock = '<div class="party"><strong>Karşı taraf:</strong> ' + escapeHtml(doc.partyName) + '</div>';
  }

  var rows = (doc.lines || []).map(function (l, idx) {
    return (
      '<tr>' +
        '<td>' + (idx + 1) + '</td>' +
        '<td>' + escapeHtml(l.sku || '—') + '</td>' +
        '<td>' + escapeHtml(l.productName || '—') + '</td>' +
        '<td class="num">' + Number(l.quantity || 0).toFixed(0) + '</td>' +
        '<td class="num">' + formatMoney(l.unitPrice) + '</td>' +
        '<td class="num">' + formatMoney(l.lineTotal) + '</td>' +
      '</tr>'
    );
  }).join('');

  return (
    '<!DOCTYPE html>' +
    '<html lang="tr"><head>' +
    '<meta charset="utf-8"/>' +
    '<style>' +
    '* { box-sizing: border-box; font-family: -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; }' +
    'body { padding: 24px; color: #222; }' +
    '.header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0e6e5c; padding-bottom: 12px; margin-bottom: 16px; }' +
    '.brand { font-size: 22px; font-weight: 800; color: #0e6e5c; }' +
    '.brand small { font-size: 11px; color: #888; font-weight: 400; display: block; }' +
    '.title { text-align: right; }' +
    '.title h1 { margin: 0; font-size: 18px; }' +
    '.title .type { display: inline-block; padding: 3px 8px; border-radius: 4px; background: #d5e9e3; color: #0b584a; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }' +
    '.meta { display: flex; gap: 32px; margin-bottom: 16px; font-size: 12px; }' +
    '.meta strong { color: #666; display: block; font-size: 10px; text-transform: uppercase; letter-spacing: 0.4px; margin-bottom: 2px; }' +
    '.party { background: #f5f5f5; padding: 10px 12px; border-radius: 6px; margin-bottom: 14px; font-size: 13px; }' +
    'table { width: 100%; border-collapse: collapse; margin-top: 8px; }' +
    'th, td { border: 1px solid #ddd; padding: 6px 8px; font-size: 12px; text-align: left; }' +
    'th { background: #f3effa; color: #0b584a; font-size: 11px; text-transform: uppercase; letter-spacing: 0.3px; }' +
    '.num { text-align: right; font-variant-numeric: tabular-nums; }' +
    '.totals { margin-top: 18px; display: flex; justify-content: flex-end; }' +
    '.totals-box { min-width: 250px; }' +
    '.totals-box .row { display: flex; justify-content: space-between; padding: 4px 0; font-size: 13px; }' +
    '.totals-box .grand { border-top: 2px solid #0e6e5c; margin-top: 6px; padding-top: 8px; font-weight: 800; color: #0b584a; font-size: 16px; }' +
    '.notes { margin-top: 16px; padding: 10px; background: #fff8e1; border-left: 3px solid #f57c00; font-size: 12px; color: #5d4037; }' +
    '.footer { margin-top: 32px; text-align: center; font-size: 10px; color: #999; }' +
    '</style></head><body>' +
    '<div class="header">' +
      '<div class="brand">NutriStock<small>Endüstriyel Stok Yönetimi</small></div>' +
      '<div class="title">' +
        '<span class="type">' + escapeHtml(typeLabel) + '</span>' +
        '<h1>#' + escapeHtml(doc.documentNo || '') + '</h1>' +
      '</div>' +
    '</div>' +
    '<div class="meta">' +
      '<div><strong>Tarih</strong>' + formatDate(doc.documentDate) + '</div>' +
      '<div><strong>Tip</strong>' + escapeHtml(typeLabel) + '</div>' +
      '<div><strong>Belge No</strong>' + escapeHtml(doc.documentNo || '—') + '</div>' +
    '</div>' +
    partyBlock +
    '<table>' +
      '<thead><tr>' +
        '<th>#</th><th>SKU</th><th>Ürün</th>' +
        '<th class="num">Adet</th><th class="num">Birim</th><th class="num">Tutar</th>' +
      '</tr></thead>' +
      '<tbody>' + rows + '</tbody>' +
    '</table>' +
    '<div class="totals"><div class="totals-box">' +
      '<div class="row"><span>Kalem sayısı</span><span>' + (doc.lineCount || (doc.lines||[]).length) + '</span></div>' +
      '<div class="row"><span>Toplam adet</span><span>' + Number(doc.totalQuantity || 0).toFixed(0) + '</span></div>' +
      '<div class="row grand"><span>Toplam tutar</span><span>' + formatMoney(doc.totalAmount) + '</span></div>' +
    '</div></div>' +
    (doc.notes ? '<div class="notes"><strong>Not:</strong> ' + escapeHtml(doc.notes) + '</div>' : '') +
    '<div class="footer">NutriStock tarafından ' + new Date().toLocaleString('tr-TR') + ' tarihinde oluşturuldu.</div>' +
    '</body></html>'
  );
}

export default function DocumentDetailScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const id = route.params && route.params.id;

  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [snack, setSnack] = useState('');

  useEffect(function () {
    if (!id) return;
    var cancelled = false;
    (async function () {
      try {
        var res = await documentsApi.get('/' + id);
        if (cancelled) return;
        if (res && res.data && res.data.success && res.data.document) {
          setDoc(res.data.document);
        } else {
          setError('Belge bulunamadı.');
        }
      } catch (e) {
        if (cancelled) return;
        setError((e && e.message) || 'Belge alınamadı.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return function () { cancelled = true; };
  }, [id]);

  // Sprint 14 — Cancel & delete this document (server reverses stock effects).
  const handleDelete = useCallback(function () {
    if (!doc) return;
    Alert.alert(
      'Belgeyi İptal Et',
      '#' + doc.documentNo + ' belgesi silinecek ve stok hareketleri geri alınacak. Emin misin?',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: async function () {
            setBusy(true);
            try {
              var res = await documentsApi.delete('/' + doc.id);
              if (res && res.data && res.data.success) {
                setSnack(res.data.message || 'Belge silindi.');
                setTimeout(function () {
                  if (navigation && navigation.goBack) navigation.goBack();
                }, 600);
              } else {
                Alert.alert('Hata', (res && res.data && res.data.message) || 'Belge silinemedi.');
              }
            } catch (e) {
              var msg = (e && e.response && e.response.data && e.response.data.message)
                    || (e && e.message)
                    || 'Sunucu hatası.';
              Alert.alert('Hata', msg);
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );
  }, [doc, navigation]);

  const generateAndShare = useCallback(async function (asShare) {
    if (!doc) return;
    setBusy(true);
    try {
      var html = buildHtml(doc);
      var res = await Print.printToFileAsync({
        html: html,
        base64: false,
      });
      var uri = res && res.uri;
      if (!uri) {
        Alert.alert('Hata', 'PDF oluşturulamadı.');
        return;
      }

      if (asShare) {
        var canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(uri, {
            mimeType: 'application/pdf',
            dialogTitle: 'Belgeyi Paylaş',
            UTI: 'com.adobe.pdf',
          });
        } else {
          setSnack('Paylaşım bu cihazda kullanılamıyor. PDF: ' + uri);
        }
      } else {
        // Print directly to system print sheet (iOS AirPrint / Android default)
        await Print.printAsync({ html: html });
      }
    } catch (e) {
      Alert.alert('Hata', (e && e.message) || 'PDF işlemi başarısız.');
    } finally {
      setBusy(false);
    }
  }, [doc]);

  // Faz 4B: e-İrsaliye (UBL-TR) XML'i indir + paylaş.
  const shareUbl = useCallback(async function () {
    if (!doc) return;
    setBusy(true);
    try {
      var res = await documentsApi.get('/' + doc.id + '/ubl.xml', { responseType: 'text' });
      var xml = res && res.data ? String(res.data) : '';
      if (!xml) { Alert.alert('Hata', 'XML alınamadı.'); return; }

      var fileName = 'eirsaliye-' + (doc.documentNo || doc.id.slice(0, 8)) + '.xml';
      var uri = FileSystem.cacheDirectory + fileName;
      await FileSystem.writeAsStringAsync(uri, xml, { encoding: FileSystem.EncodingType.UTF8 });

      var canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, { mimeType: 'application/xml', dialogTitle: 'e-İrsaliye XML' });
      } else {
        setSnack('Paylaşım kullanılamıyor. Dosya: ' + uri);
      }
    } catch (e) {
      Alert.alert('Hata', (e && e.message) || 'XML paylaşılamadı.');
    } finally {
      setBusy(false);
    }
  }, [doc]);

  // Faz 4H: e-Fatura (UBL Invoice) XML'i indir + paylaş.
  const shareEfatura = useCallback(async function () {
    if (!doc) return;
    setBusy(true);
    try {
      var res = await documentsApi.get('/' + doc.id + '/efatura.xml', { responseType: 'text' });
      var xml = res && res.data ? String(res.data) : '';
      if (!xml) { Alert.alert('Hata', 'XML alınamadı.'); return; }
      var fileName = 'efatura-' + (doc.documentNo || doc.id.slice(0, 8)) + '.xml';
      var uri = FileSystem.cacheDirectory + fileName;
      await FileSystem.writeAsStringAsync(uri, xml, { encoding: FileSystem.EncodingType.UTF8 });
      var canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, { mimeType: 'application/xml', dialogTitle: 'e-Fatura XML' });
      } else {
        setSnack('Paylaşım kullanılamıyor. Dosya: ' + uri);
      }
    } catch (e) {
      Alert.alert('Hata', (e && e.message) || 'XML paylaşılamadı.');
    } finally {
      setBusy(false);
    }
  }, [doc]);

  if (loading) {
    return (
      <View style={styles.container}>
        <Appbar.Header elevated>
          <Appbar.BackAction onPress={function () { navigation && navigation.goBack && navigation.goBack(); }} />
          <Appbar.Content title="Belge Detayı" />
        </Appbar.Header>
        <View style={styles.center}><ActivityIndicator animating size="large" /></View>
      </View>
    );
  }

  if (error || !doc) {
    return (
      <View style={styles.container}>
        <Appbar.Header elevated>
          <Appbar.BackAction onPress={function () { navigation && navigation.goBack && navigation.goBack(); }} />
          <Appbar.Content title="Belge Detayı" />
        </Appbar.Header>
        <View style={styles.center}>
          <Text style={styles.errorText}>{error || 'Belge yüklenemedi.'}</Text>
        </View>
      </View>
    );
  }

  var tcol = TYPE_COLOR[doc.documentType] || TYPE_COLOR.PurchaseIn;

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation && navigation.goBack && navigation.goBack(); }} />
        <Appbar.Content title={'Belge #' + (doc.documentNo || '')} subtitle={TYPE_LABEL[doc.documentType] || doc.documentType} />
        <Appbar.Action
          icon="share-variant"
          onPress={function () { generateAndShare(true); }}
          disabled={busy}
          accessibilityLabel="PDF paylas"
        />
        <Appbar.Action
          icon="printer"
          onPress={function () { generateAndShare(false); }}
          disabled={busy}
          accessibilityLabel="Yazdir"
        />
        <Appbar.Action
          icon="trash-can-outline"
          onPress={handleDelete}
          disabled={busy}
          accessibilityLabel="Belgeyi sil"
        />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Header card */}
        <Card style={[styles.headerCard, { borderLeftColor: tcol.border }]}>
          <Card.Content>
            <View style={styles.headerRow}>
              <Chip
                style={[styles.typeChip, { backgroundColor: tcol.bg }]}
                textStyle={{ color: tcol.fg, fontWeight: '700' }}
                compact
              >
                {TYPE_LABEL[doc.documentType] || doc.documentType}
              </Chip>
              <Text style={styles.dateText}>{formatDate(doc.documentDate)}</Text>
            </View>
            <Text style={styles.docNo}>#{doc.documentNo || '—'}</Text>
            {doc.partyName ? (
              <Text style={styles.party}>🏢 {doc.partyName}</Text>
            ) : null}
            {doc.notes ? (
              <View style={styles.notesBox}>
                <Text style={styles.notes}>📝 {doc.notes}</Text>
              </View>
            ) : null}
          </Card.Content>
        </Card>

        {/* Lines */}
        <Text style={styles.sectionLabel}>Kalemler ({(doc.lines || []).length})</Text>
        {(doc.lines || []).map(function (l, idx) {
          return (
            <Card key={l.id || idx} style={styles.lineCard}>
              <Card.Content>
                <View style={styles.lineHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.lineName} numberOfLines={1}>
                      {(idx + 1) + '. ' + (l.productName || '—')}
                    </Text>
                    {(l.sku || l.barcode) ? (
                      <Text style={styles.lineSub}>
                        {l.sku ? 'SKU: ' + l.sku : ''}{l.sku && l.barcode ? ' · ' : ''}{l.barcode ? '#' + l.barcode : ''}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={styles.lineTotal}>{formatMoney(l.lineTotal)}</Text>
                </View>
                <View style={styles.lineNumbers}>
                  <Text style={styles.lineDim}>
                    {Number(l.quantity || 0).toFixed(0)} × {formatMoney(l.unitPrice)}
                  </Text>
                  {l.note ? <Text style={styles.lineNote} numberOfLines={2}>📝 {l.note}</Text> : null}
                </View>
              </Card.Content>
            </Card>
          );
        })}

        {/* Totals */}
        <Card style={styles.totalsCard}>
          <Card.Content>
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>Toplam adet</Text>
              <Text style={styles.totalsValue}>{Number(doc.totalQuantity || 0).toFixed(0)}</Text>
            </View>
            <Divider style={styles.divider} />
            <View style={styles.totalsRow}>
              <Text style={styles.grandLabel}>TOPLAM TUTAR</Text>
              <Text style={styles.grandValue}>{formatMoney(doc.totalAmount)}</Text>
            </View>
          </Card.Content>
        </Card>

        {/* Actions */}
        <View style={styles.actionRow}>
          <Button
            mode="contained-tonal"
            icon="printer"
            onPress={function () { generateAndShare(false); }}
            loading={busy}
            disabled={busy}
            style={styles.actionBtn}
          >
            Yazdır
          </Button>
          <Button
            mode="contained"
            icon="share-variant"
            onPress={function () { generateAndShare(true); }}
            loading={busy}
            disabled={busy}
            style={[styles.actionBtn, styles.shareBtn]}
          >
            PDF Paylaş
          </Button>
        </View>
        {/* Faz 4B: e-İrsaliye XML */}
        <View style={styles.actionRow}>
          <Button
            mode="outlined"
            icon="file-xml-box"
            onPress={shareUbl}
            loading={busy}
            disabled={busy}
            style={styles.actionBtn}
          >
            e-İrsaliye XML
          </Button>
        </View>
        {/* Faz 4H: e-Fatura XML */}
        <View style={styles.actionRow}>
          <Button
            mode="outlined"
            icon="file-document-outline"
            onPress={shareEfatura}
            loading={busy}
            disabled={busy}
            style={styles.actionBtn}
            textColor="#0e6e5c"
          >
            e-Fatura (UBL) XML
          </Button>
        </View>
      </ScrollView>

      <Snackbar visible={!!snack} onDismiss={function () { setSnack(''); }} duration={3000}>
        {snack}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f4f4' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  errorText: { color: '#d32f2f', textAlign: 'center' },

  scroll: { padding: 12, paddingBottom: 32 },

  headerCard: {
    marginBottom: 14,
    backgroundColor: 'white',
    borderLeftWidth: 4,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  typeChip: { alignSelf: 'flex-start' },
  dateText: { color: '#666', fontSize: 12 },
  docNo: { fontSize: 22, fontWeight: '800', color: '#1a1a1a', marginTop: 4 },
  party: { fontSize: 14, marginTop: 6, color: '#333' },
  notesBox: { marginTop: 8, padding: 10, backgroundColor: '#fff8e1', borderRadius: 6 },
  notes: { color: '#5d4037', fontStyle: 'italic', fontSize: 12 },

  sectionLabel: {
    color: '#666',
    fontWeight: '700',
    textTransform: 'uppercase',
    fontSize: 11,
    letterSpacing: 0.5,
    marginTop: 8,
    marginBottom: 6,
    marginLeft: 4,
  },

  lineCard: { marginBottom: 8, backgroundColor: 'white' },
  lineHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  lineName: { fontWeight: '700', color: '#1a1a1a' },
  lineSub: { color: '#888', fontSize: 11, marginTop: 2 },
  lineTotal: { fontWeight: '700', color: '#0b584a', fontSize: 14 },
  lineNumbers: { marginTop: 6 },
  lineDim: { color: '#666', fontSize: 12 },
  lineNote: { color: '#666', fontSize: 11, fontStyle: 'italic', marginTop: 4 },

  totalsCard: {
    marginTop: 6,
    backgroundColor: 'white',
    borderTopWidth: 4,
    borderTopColor: '#0e6e5c',
  },
  totalsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  totalsLabel: { color: '#666', fontSize: 13 },
  totalsValue: { color: '#333', fontSize: 16, fontWeight: '700' },
  grandLabel: { color: '#666', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: '700' },
  grandValue: { color: '#0b584a', fontSize: 22, fontWeight: '800' },
  divider: { marginVertical: 8 },

  actionRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  actionBtn: { flex: 1, borderRadius: 10 },
  shareBtn: { backgroundColor: '#0e6e5c' },
});
