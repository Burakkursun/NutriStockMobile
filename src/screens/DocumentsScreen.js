import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View, StyleSheet, FlatList, RefreshControl, ScrollView, TouchableOpacity,
} from 'react-native';
import {
  Appbar, Searchbar, Chip, Card, Text, ActivityIndicator,
  IconButton, Divider, FAB, Snackbar,
} from 'react-native-paper';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { documentsApi } from '../api/client';

// ─────────────────────────────────────────────────────────────────
// Sprint 10 — DocumentsScreen
//
// Lists irsaliye / satış / iade / sayım belgelerini. Search by DocumentNo
// or notes, filter by type, infinite scroll. Tapping a card opens
// DocumentDetailScreen (placeholder for now — Sprint 11). FAB → new.
// ─────────────────────────────────────────────────────────────────

const PAGE_SIZE = 25;
const DEBOUNCE_MS = 300;

const TYPE_LABEL = {
  PurchaseIn: 'İrsaliye Girişi',
  Sale:       'Satış',
  Return:     'İade',
  Adjustment: 'Sayım Düzelt.',
};

const TYPE_COLOR = {
  PurchaseIn: { bg: '#e3f2fd', fg: '#0d47a1', border: '#1565c0' },
  Sale:       { bg: '#e8f5e9', fg: '#1b5e20', border: '#2e7d32' },
  Return:     { bg: '#fff3e0', fg: '#bf360c', border: '#ef6c00' },
  Adjustment: { bg: '#d5e9e3', fg: '#0b584a', border: '#2a806c' },
};

const FILTERS = [
  { id: 'all',        label: 'Tümü',          icon: 'view-list' },
  { id: 'PurchaseIn', label: 'Girişler',      icon: 'truck-delivery' },
  { id: 'Sale',       label: 'Satışlar',      icon: 'cart-arrow-up' },
  { id: 'Return',     label: 'İadeler',       icon: 'undo-variant' },
  { id: 'Adjustment', label: 'Sayım',         icon: 'clipboard-check' },
];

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

function formatMoney(value) {
  if (value == null || !Number.isFinite(Number(value))) return '₺0,00';
  try {
    return '₺' + Number(value).toLocaleString('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  } catch (e) { return '₺' + Number(value).toFixed(2); }
}

export default function DocumentsScreen() {
  const navigation = useNavigation();

  const [items, setItems] = useState([]);
  const [page, setPage]   = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const [searchText, setSearchText]         = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filterMode, setFilterMode]         = useState('all');

  const [loading, setLoading]       = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing]   = useState(false);

  const [errorVisible, setErrorVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const requestSeq = useRef(0);

  // Debounce search input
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
      var params = {
        page: targetPage,
        pageSize: PAGE_SIZE,
      };
      if (debouncedSearch) params.search = debouncedSearch;
      if (filterMode !== 'all') params.documentType = filterMode;

      var res = await documentsApi.get('', { params });
      if (seq !== requestSeq.current) return; // stale

      var data = res && res.data;
      var rows = (data && data.items) || [];
      var more = rows.length === PAGE_SIZE;

      setItems(function (prev) {
        if (targetPage === 1) return rows;
        return prev.concat(rows);
      });
      setPage(targetPage);
      setHasMore(more);
    } catch (err) {
      var msg = (err && err.response && err.response.data && err.response.data.message)
            || (err && err.message)
            || 'Belge listesi alınamadı.';
      setErrorMessage(msg);
      setErrorVisible(true);
    } finally {
      if (seq === requestSeq.current) {
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    }
  }, [debouncedSearch, filterMode]);

  useEffect(function () { fetchPage(1, false); }, [debouncedSearch, filterMode, fetchPage]);

  useFocusEffect(useCallback(function () { fetchPage(1, false); }, [fetchPage]));

  const onRefresh = useCallback(function () { fetchPage(1, true); }, [fetchPage]);
  const onEndReached = useCallback(function () {
    if (!loadingMore && !loading && hasMore) fetchPage(page + 1, false);
  }, [loadingMore, loading, hasMore, page, fetchPage]);

  const renderItem = useCallback(function (info) {
    var item = info.item;
    var tcol = TYPE_COLOR[item.documentType] || TYPE_COLOR.PurchaseIn;
    return (
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={function () {
          if (navigation && navigation.navigate) {
            navigation.navigate('DocumentDetail', { id: item.id });
          }
        }}
      >
        <Card style={[styles.card, { borderLeftColor: tcol.border }]}>
          <Card.Content>
            <View style={styles.headerRow}>
              <Chip
                style={[styles.typeChip, { backgroundColor: tcol.bg }]}
                textStyle={{ color: tcol.fg, fontWeight: '700', fontSize: 11 }}
                compact
              >
                {TYPE_LABEL[item.documentType] || item.documentType}
              </Chip>
              <Text style={styles.dateText}>{formatDate(item.documentDate)}</Text>
            </View>

            <Text variant="titleMedium" style={styles.docNo}>#{item.documentNo}</Text>
            {item.partyName ? (
              <Text style={styles.party}>🏢 {item.partyName}</Text>
            ) : null}

            <Divider style={styles.divider} />

            <View style={styles.totalsRow}>
              <View style={styles.totalCol}>
                <Text style={styles.totalLabel}>KALEM</Text>
                <Text style={styles.totalValue}>{item.lineCount || 0}</Text>
              </View>
              <View style={styles.totalCol}>
                <Text style={styles.totalLabel}>ADET</Text>
                <Text style={styles.totalValue}>
                  {Number(item.totalQuantity || 0).toFixed(0)}
                </Text>
              </View>
              <View style={[styles.totalCol, styles.totalColMoney]}>
                <Text style={styles.totalLabel}>TUTAR</Text>
                <Text style={[styles.totalValue, { color: tcol.fg }]}>
                  {formatMoney(item.totalAmount)}
                </Text>
              </View>
            </View>

            {item.notes ? (
              <Text style={styles.notes} numberOfLines={2}>📝 {item.notes}</Text>
            ) : null}
          </Card.Content>
        </Card>
      </TouchableOpacity>
    );
  }, [navigation]);

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.Content
          title="Belgeler"
          subtitle={items.length + ' kayıt' + (debouncedSearch ? ' · arama' : '')}
        />
        {/* Sprint 19: Cari hesap kisayolu */}
        <Appbar.Action
          icon="cash-multiple"
          onPress={function () {
            if (navigation && navigation.navigate) {
              navigation.navigate('PartiesList');
            }
          }}
          accessibilityLabel="Cari hesaplar"
        />
        {/* Faz 3B: sayım oturumları (eski tek-seferlik Stocktake yerine) */}
        <Appbar.Action
          icon="clipboard-check"
          onPress={function () {
            if (navigation && navigation.navigate) {
              navigation.navigate('StocktakeSessions');
            }
          }}
          accessibilityLabel="Sayim oturumlari"
        />
        {/* Faz 1 (Sprint 1B): depolar arası transfer kısayolu */}
        <Appbar.Action
          icon="swap-horizontal"
          onPress={function () {
            if (navigation && navigation.navigate) {
              navigation.navigate('Transfer');
            }
          }}
          accessibilityLabel="Stok transferi"
        />
        {/* Faz 3A: satın alma siparişleri kısayolu */}
        <Appbar.Action
          icon="cart-arrow-down"
          onPress={function () {
            if (navigation && navigation.navigate) {
              navigation.navigate('PurchaseOrders');
            }
          }}
          accessibilityLabel="Satın alma siparişleri"
        />
        <Appbar.Action icon="refresh" onPress={onRefresh} />
      </Appbar.Header>

      <View style={styles.controlsBlock}>
        <Searchbar
          value={searchText}
          onChangeText={setSearchText}
          placeholder="İrsaliye no, firma, not..."
          style={styles.searchbar}
          inputStyle={styles.searchInput}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {FILTERS.map(function (f) {
            var active = filterMode === f.id;
            return (
              <Chip
                key={f.id}
                selected={active}
                icon={f.icon}
                onPress={function () { setFilterMode(f.id); }}
                style={[styles.filterChip, active && styles.filterChipActive]}
                textStyle={active ? styles.filterChipTextActive : styles.filterChipText}
                compact
              >
                {f.label}
              </Chip>
            );
          })}
        </ScrollView>
      </View>

      {loading && items.length === 0 ? (
        <View style={styles.centerContent}>
          <ActivityIndicator animating size="large" />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={function (i) { return String(i.id); }}
          renderItem={renderItem}
          contentContainerStyle={styles.listContainer}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.4}
          ListEmptyComponent={
            !loading ? (
              <Text style={styles.emptyText}>
                {debouncedSearch || filterMode !== 'all'
                  ? 'Filtreye uyan belge yok.'
                  : 'Henüz belge yok. + butonu ile yeni belge oluştur.'}
              </Text>
            ) : null
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" />
              </View>
            ) : null
          }
        />
      )}

      <FAB
        icon="plus"
        style={styles.fab}
        onPress={function () {
          if (navigation && navigation.navigate) {
            navigation.navigate('NewDocument');
          }
        }}
      />

      <Snackbar
        visible={errorVisible}
        onDismiss={function () { setErrorVisible(false); }}
        action={{ label: 'Tekrar', onPress: function () { fetchPage(1, true); } }}
      >
        {errorMessage}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f4f4' },
  centerContent: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContainer: { padding: 12, paddingBottom: 80 },

  controlsBlock: {
    backgroundColor: '#ffffff',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e0e0e0',
  },
  searchbar: { marginHorizontal: 12, marginBottom: 8, backgroundColor: '#f1f1f1', borderRadius: 12 },
  searchInput: { fontSize: 14 },

  chipRow: { paddingHorizontal: 12, paddingVertical: 4 },
  filterChip: { marginRight: 6, backgroundColor: '#f1f1f1' },
  filterChipActive: { backgroundColor: '#d5e9e3' },
  filterChipText: { fontSize: 12 },
  filterChipTextActive: { color: '#0b584a', fontWeight: '600' },

  card: {
    marginBottom: 12, backgroundColor: '#ffffff',
    borderLeftWidth: 4,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  typeChip: { alignSelf: 'flex-start' },
  dateText: { fontSize: 12, color: '#666' },

  docNo: { fontWeight: '700', color: '#1a1a1a' },
  party: { fontSize: 13, color: '#444', marginTop: 4 },

  divider: { marginVertical: 8 },

  totalsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  totalCol: { flex: 1 },
  totalColMoney: { alignItems: 'flex-end' },
  totalLabel: { fontSize: 10, color: '#888', textTransform: 'uppercase', letterSpacing: 0.3 },
  totalValue: { fontSize: 16, fontWeight: '700', color: '#1a1a1a', marginTop: 2 },

  notes: { marginTop: 8, color: '#666', fontStyle: 'italic', fontSize: 12 },

  emptyText: { textAlign: 'center', color: '#888', marginTop: 60, paddingHorizontal: 24 },

  footerLoader: { paddingVertical: 14, alignItems: 'center' },

  fab: {
    position: 'absolute',
    right: 16, bottom: 16,
    backgroundColor: '#0e6e5c',
  },
});
