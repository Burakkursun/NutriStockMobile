import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, StyleSheet, FlatList, RefreshControl, ScrollView, TouchableOpacity,
} from 'react-native';
import {
  Appbar, Searchbar, Chip, Card, Text, ActivityIndicator, Snackbar,
} from 'react-native-paper';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { partiesApi } from '../api/client';

// ─────────────────────────────────────────────────────────────────
// Sprint 19 — PartiesListScreen
//
// Cari hesap girişi. Liste her party için **bakiye** badge'i içerir:
//   + (yeşil) → party bize borçludur (alacaklıyız)
//   − (kırmızı) → biz party'ye borçluyuz
//   0 → eşit
//
// Tıklayınca PartyDetailScreen (ekstre + payment ekle) açılır.
// ─────────────────────────────────────────────────────────────────

const PAGE_SIZE = 50;
const FILTERS = [
  { id: 'all',      label: 'Tümü',         icon: 'view-list' },
  { id: 'Supplier', label: 'Tedarikçiler', icon: 'truck-delivery' },
  { id: 'Customer', label: 'Müşteriler',   icon: 'account-tie' },
];

function formatMoney(v) {
  if (v == null || !Number.isFinite(Number(v))) return '₺0,00';
  try {
    var n = Number(v);
    var sign = n < 0 ? '−' : (n > 0 ? '+' : '');
    return sign + '₺' + Math.abs(n).toLocaleString('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  } catch (e) { return '₺' + Number(v).toFixed(2); }
}

export default function PartiesListScreen() {
  const navigation = useNavigation();
  const [items, setItems] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filterMode, setFilterMode] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const seqRef = useRef(0);

  useEffect(function () {
    var t = setTimeout(function () { setDebouncedSearch(searchText.trim()); }, 300);
    return function () { clearTimeout(t); };
  }, [searchText]);

  const fetchList = useCallback(async function (isRefresh) {
    var seq = ++seqRef.current;
    if (isRefresh) setRefreshing(true); else setLoading(true);
    try {
      var params = { page: 1, pageSize: PAGE_SIZE };
      if (debouncedSearch) params.search = debouncedSearch;
      if (filterMode !== 'all') params.partyType = filterMode;
      var res = await partiesApi.get('/balances', { params });
      if (seq !== seqRef.current) return;
      setItems((res && res.data && res.data.items) || []);
    } catch (e) {
      var msg = (e && e.message) || 'Cari listesi alınamadı.';
      setError(msg);
    } finally {
      if (seq === seqRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [debouncedSearch, filterMode]);

  useEffect(function () { fetchList(false); }, [debouncedSearch, filterMode, fetchList]);
  useFocusEffect(useCallback(function () { fetchList(false); }, [fetchList]));

  const renderItem = useCallback(function (info) {
    var item = info.item;
    var bal = Number(item.balance || 0);
    var balStyle = bal > 0 ? styles.balPos : (bal < 0 ? styles.balNeg : styles.balZero);
    var balLabel = bal > 0 ? 'ALACAK' : (bal < 0 ? 'BORÇ' : 'NET');
    return (
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={function () {
          if (navigation && navigation.navigate) {
            navigation.navigate('PartyDetail', { id: item.id, name: item.name });
          }
        }}
      >
        <Card style={styles.card}>
          <Card.Content>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.sub} numberOfLines={1}>
                  {item.partyType}
                  {item.city ? ' · ' + item.city : ''}
                  {item.taxNo ? ' · VKN: ' + item.taxNo : ''}
                </Text>
              </View>
              <View style={styles.balBox}>
                <Text style={styles.balLabel}>{balLabel}</Text>
                <Text style={[styles.balValue, balStyle]} numberOfLines={1}>
                  {formatMoney(bal)}
                </Text>
              </View>
            </View>
          </Card.Content>
        </Card>
      </TouchableOpacity>
    );
  }, [navigation]);

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation && navigation.goBack && navigation.goBack(); }} />
        <Appbar.Content title="Cari Hesaplar" subtitle={items.length + ' firma'} />
        <Appbar.Action icon="refresh" onPress={function () { fetchList(true); }} />
      </Appbar.Header>

      <View style={styles.controls}>
        <Searchbar
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Firma adı / VKN..."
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
                style={[styles.chip, active && styles.chipActive]}
                textStyle={active ? styles.chipTextActive : null}
                compact
              >
                {f.label}
              </Chip>
            );
          })}
        </ScrollView>
      </View>

      {loading && items.length === 0 ? (
        <View style={styles.center}><ActivityIndicator animating size="large" /></View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={function (i) { return String(i.id); }}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={function () { fetchList(true); }} />}
          ListEmptyComponent={
            !loading ? (
              <Text style={styles.empty}>
                {debouncedSearch || filterMode !== 'all'
                  ? 'Filtreye uyan firma yok.'
                  : 'Henüz firma yok. Yeni belge oluştururken firma ekleyebilirsin.'}
              </Text>
            ) : null
          }
        />
      )}

      <Snackbar visible={!!error} onDismiss={function () { setError(''); }} duration={3000}>{error}</Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f4f4' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  controls: { backgroundColor: 'white', paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#e0e0e0' },
  searchbar: { marginHorizontal: 12, marginBottom: 8, backgroundColor: '#f1f1f1', borderRadius: 12 },
  searchInput: { fontSize: 14 },
  chipRow: { paddingHorizontal: 12, paddingVertical: 4 },
  chip: { marginRight: 6, backgroundColor: '#f1f1f1' },
  chipActive: { backgroundColor: '#d5e9e3' },
  chipTextActive: { color: '#0b584a', fontWeight: '600' },

  listContent: { padding: 12, paddingBottom: 32 },
  card: { marginBottom: 8, backgroundColor: 'white' },
  row: { flexDirection: 'row', alignItems: 'center' },
  name: { fontWeight: '700', color: '#1a1a1a' },
  sub: { color: '#888', fontSize: 11, marginTop: 2 },

  balBox: { alignItems: 'flex-end', minWidth: 100 },
  balLabel: { fontSize: 9, color: '#888', textTransform: 'uppercase', letterSpacing: 0.4 },
  balValue: { fontSize: 16, fontWeight: '800', marginTop: 2 },
  balPos: { color: '#2e7d32' },
  balNeg: { color: '#d32f2f' },
  balZero: { color: '#666' },

  empty: { textAlign: 'center', color: '#888', marginTop: 60, paddingHorizontal: 24 },
});
