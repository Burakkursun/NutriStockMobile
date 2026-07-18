import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, StyleSheet, FlatList, RefreshControl, Alert,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import {
  Appbar, Searchbar, TextInput, Text, Card, Button,
  ActivityIndicator, Chip, Divider, Snackbar,
} from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { api as inventoryApi, documentsApi } from '../api/client';

// ─────────────────────────────────────────────────────────────────
// Sprint 12 — StocktakeScreen
//
// Fiziksel sayım modu. Operatör her ürün için sayım sonucunu girer;
// "Onayla"ya basınca system tek bir Adjustment belgesi oluşturur ve
// stok delta'larını otomatik uygular (yeni miktar < eskisi → OUT,
// yeni > eskisi → IN — backend zaten Adjustment ile yapıyor).
//
// Akış:
//   1) Ürünleri çek (paginated)
//   2) Her ürünün sağ tarafında "Sayım" input'u
//   3) Sayım girilen ürünler için fark renkli (yeşil/kırmızı)
//   4) "Onayla" → CreateDocumentCommand(Adjustment) tek payload
// ─────────────────────────────────────────────────────────────────

const PAGE_SIZE = 50;
const DEBOUNCE_MS = 300;

export default function StocktakeScreen() {
  const navigation = useNavigation();

  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({}); // { [productId]: "string" }
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [snackText, setSnackText] = useState('');
  const requestSeq = useRef(0);

  useEffect(function () {
    var t = setTimeout(function () { setDebouncedSearch(searchText.trim()); }, DEBOUNCE_MS);
    return function () { clearTimeout(t); };
  }, [searchText]);

  const fetchPage = useCallback(async function (targetPage, isRefresh) {
    var seq = ++requestSeq.current;
    if (targetPage === 1) {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
    } else {
      setLoadingMore(true);
    }
    try {
      var params = { page: targetPage, pageSize: PAGE_SIZE };
      if (debouncedSearch) params.search = debouncedSearch;
      var res = await inventoryApi.get('', { params });
      if (seq !== requestSeq.current) return;
      var rows = (res && res.data && res.data.items) || [];
      var more = rows.length === PAGE_SIZE;
      setItems(function (prev) { return targetPage === 1 ? rows : prev.concat(rows); });
      setPage(targetPage);
      setHasMore(more);
    } catch (e) {
      Alert.alert('Hata', (e && e.message) || 'Liste alınamadı.');
    } finally {
      if (seq === requestSeq.current) {
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    }
  }, [debouncedSearch]);

  useEffect(function () { fetchPage(1, false); }, [debouncedSearch, fetchPage]);

  const onRefresh = useCallback(function () { fetchPage(1, true); }, [fetchPage]);
  const onEndReached = useCallback(function () {
    if (!loadingMore && !loading && hasMore) fetchPage(page + 1, false);
  }, [loadingMore, loading, hasMore, page, fetchPage]);

  function parsedCount(productId, fallback) {
    var raw = counts[productId];
    if (raw == null || raw === '') return fallback;
    var n = Number(String(raw).replace(',', '.'));
    return Number.isFinite(n) ? n : fallback;
  }

  function diffOf(item) {
    var raw = counts[item.id];
    if (raw == null || raw === '') return null;
    var counted = parsedCount(item.id, 0);
    return counted - Number(item.totalQuantity || 0);
  }

  const setCount = useCallback(function (productId, value) {
    setCounts(function (prev) {
      var next = Object.assign({}, prev);
      if (value === '' || value == null) delete next[productId];
      else next[productId] = String(value);
      return next;
    });
  }, []);

  const linesToSubmit = (function () {
    var lines = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var raw = counts[it.id];
      if (raw == null || raw === '') continue;
      var counted = Number(String(raw).replace(',', '.'));
      if (!Number.isFinite(counted) || counted < 0) continue;
      if (counted === Number(it.totalQuantity || 0)) continue; // no diff
      lines.push({
        productId: it.id,
        quantity:  counted,
        unitPrice: Number(it.unitPrice) > 0 ? Number(it.unitPrice) : 0,
        note: 'Sayım sonucu: ' + counted + ' (eski: ' + (it.totalQuantity || 0) + ')',
      });
    }
    return lines;
  })();

  async function submit() {
    if (linesToSubmit.length === 0) {
      Alert.alert('Bilgi', 'Düzeltilecek bir kalem yok. Sayım sonucu mevcut stoktan farklı en az 1 ürün gerekli.');
      return;
    }
    setSubmitting(true);
    try {
      var res = await documentsApi.post('', {
        documentType: 'Adjustment',
        documentNo: 'SAYIM-' + new Date().toISOString().slice(0, 10),
        notes: 'Fiziksel sayım düzeltmeleri — ' + linesToSubmit.length + ' kalem',
        lines: linesToSubmit,
      });
      if (res && res.data && res.data.success) {
        setSnackText(linesToSubmit.length + ' kalem düzeltildi. Belge oluşturuldu.');
        setCounts({});
        setTimeout(function () {
          fetchPage(1, true);
        }, 500);
      } else {
        Alert.alert('Hata', (res && res.data && res.data.message) || 'Sayım kaydı oluşturulamadı.');
      }
    } catch (e) {
      var msg = (e && e.response && e.response.data && e.response.data.message)
            || (e && e.message)
            || 'Sunucu hatası.';
      Alert.alert('Hata', msg);
    } finally {
      setSubmitting(false);
    }
  }

  const renderItem = useCallback(function (info) {
    var item = info.item;
    var current = Number(item.totalQuantity || 0);
    var diff = diffOf(item);
    var hasDiff = diff != null && diff !== 0;
    var diffStyle = !hasDiff ? null : (diff > 0 ? styles.diffPos : styles.diffNeg);
    return (
      <Card style={[styles.card, hasDiff && styles.cardActive]}>
        <Card.Content>
          <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
          {(item.sku || item.barcode) ? (
            <Text style={styles.itemSub}>
              {item.sku ? 'SKU: ' + item.sku : ''}{item.sku && item.barcode ? ' · ' : ''}{item.barcode ? '#' + item.barcode : ''}
            </Text>
          ) : null}
          <View style={styles.row}>
            <View style={styles.col}>
              <Text style={styles.label}>BEKLENEN</Text>
              <Text style={styles.currentValue}>
                {current} {item.unit || ''}
              </Text>
            </View>
            <TextInput
              mode="outlined"
              label="Sayım"
              value={counts[item.id] != null ? String(counts[item.id]) : ''}
              onChangeText={function (v) { setCount(item.id, v); }}
              keyboardType="numeric"
              style={styles.countInput}
              dense
            />
            <View style={styles.col}>
              <Text style={styles.label}>FARK</Text>
              <Text style={[styles.diffValue, diffStyle]}>
                {diff == null ? '—' : (diff > 0 ? '+' + diff : String(diff))}
              </Text>
            </View>
          </View>
        </Card.Content>
      </Card>
    );
  }, [counts, setCount]);

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation && navigation.goBack && navigation.goBack(); }} />
        <Appbar.Content
          title="Fiziksel Sayım"
          subtitle={linesToSubmit.length + ' düzeltilecek · ' + items.length + ' yüklendi'}
        />
        <Appbar.Action icon="refresh" onPress={onRefresh} />
      </Appbar.Header>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.searchBlock}>
          <Searchbar
            value={searchText}
            onChangeText={setSearchText}
            placeholder="Ürün ara..."
            style={styles.searchbar}
            inputStyle={styles.searchInput}
          />
        </View>

        {loading && items.length === 0 ? (
          <View style={styles.center}><ActivityIndicator animating size="large" /></View>
        ) : (
          <FlatList
            data={items}
            keyExtractor={function (i) { return String(i.id); }}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            onEndReached={onEndReached}
            onEndReachedThreshold={0.5}
            ListFooterComponent={loadingMore ? (
              <View style={styles.footer}><ActivityIndicator size="small" /></View>
            ) : null}
            ListEmptyComponent={!loading ? (
              <Text style={styles.empty}>Ürün yok.</Text>
            ) : null}
          />
        )}

        <View style={styles.bottomBar}>
          <View style={styles.summary}>
            <Text style={styles.summaryLabel}>Düzeltilecek:</Text>
            <Chip
              icon="clipboard-check"
              style={styles.summaryChip}
              compact
            >
              {linesToSubmit.length} kalem
            </Chip>
          </View>
          <Button
            mode="contained"
            icon="content-save"
            onPress={submit}
            disabled={submitting || linesToSubmit.length === 0}
            loading={submitting}
            style={styles.submitBtn}
          >
            Onayla
          </Button>
        </View>
      </KeyboardAvoidingView>

      <Snackbar visible={!!snackText} onDismiss={function () { setSnackText(''); }} duration={1800}>
        {snackText}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f4f4' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  searchBlock: { backgroundColor: 'white', paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#e0e0e0' },
  searchbar: { marginHorizontal: 12, backgroundColor: '#f1f1f1', borderRadius: 12 },
  searchInput: { fontSize: 14 },

  listContent: { padding: 10, paddingBottom: 120 },

  card: { marginBottom: 8, backgroundColor: 'white' },
  cardActive: { backgroundColor: '#fff8e1' },

  itemName: { fontWeight: '700', color: '#1a1a1a' },
  itemSub: { color: '#888', fontSize: 11, marginTop: 2 },

  row: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 8 },
  col: { flex: 1 },
  label: { fontSize: 10, color: '#888', textTransform: 'uppercase', letterSpacing: 0.3 },
  currentValue: { fontSize: 16, fontWeight: '700', color: '#1a1a1a', marginTop: 2 },

  countInput: { flex: 1.2, backgroundColor: 'white' },

  diffValue: { fontSize: 16, fontWeight: '800', marginTop: 2, color: '#999', textAlign: 'right' },
  diffPos:   { color: '#2e7d32' },
  diffNeg:   { color: '#d32f2f' },

  footer: { padding: 14, alignItems: 'center' },
  empty:  { textAlign: 'center', color: '#888', marginTop: 60 },

  bottomBar: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    backgroundColor: 'white',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#ddd',
    padding: 12,
    paddingBottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  summary: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  summaryLabel: { color: '#666', fontSize: 12 },
  summaryChip: { backgroundColor: '#d5e9e3' },
  submitBtn: { borderRadius: 10 },
});
