import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, StyleSheet, FlatList, RefreshControl, ScrollView } from 'react-native';
import {
  Appbar, Card, Text, Chip, Searchbar, ActivityIndicator, Snackbar,
} from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { auditApi } from '../api/client';

// ─────────────────────────────────────────────────────────────────
// Faz 1 (Sprint 1D) — AuditLogScreen (yalnız Admin).
//
// "Kim, ne zaman, nereden, ne yaptı?" — her komut otomatik loglanır
// (backend AuditBehavior), bu ekran o izi okur:
//   • Arama (kullanıcı adı / işlem / detay / IP)
//   • İşlem türü çipleri (+ "Başarısız" süzgeci)
//   • Sonsuz kaydırma, en yeni üstte
// ─────────────────────────────────────────────────────────────────

const ACTION_LABELS = {
  Login: 'Giriş',
  Logout: 'Çıkış',
  ChangePassword: 'Parola Değişimi',
  Register: 'Kullanıcı Kaydı',
  UpdateUser: 'Kullanıcı Güncelleme',
  ResetPassword: 'Parola Reset',
  AddStock: 'Stok Girişi',
  UpdateStockQuantity: 'Stok Düzeltme',
  ConsumeInventory: 'Stok Tüketimi',
  WithdrawStock: 'Stok Çıkışı',
  DeleteProduct: 'Ürün Silme',
  TransferStock: 'Transfer',
  WipeInventory: 'Toplu Silme',
  ImportInventory: 'Excel İçe Aktarım',
  SetProductImage: 'Ürün Fotoğrafı',
  CreateDocument: 'Belge Oluşturma',
  DeleteDocument: 'Belge Silme',
  CreateParty: 'Cari Kartı',
  CreatePayment: 'Ödeme',
  UpsertCompanyProfile: 'Firma Profili',
  CreateWarehouse: 'Depo Açma',
  UpdateWarehouse: 'Depo Güncelleme',
  DeleteWarehouse: 'Depo Silme',
  CreateShelf: 'Raf Ekleme',
  DeleteShelf: 'Raf Silme',
  RenameCategory: 'Kategori Adlandırma',
  ClearCategory: 'Kategori Kaldırma',
  SyncPrices: 'Fiyat Eşitleme',
};

const ACTION_ICONS = {
  Login: 'login', Logout: 'logout',
  ChangePassword: 'lock-reset', Register: 'account-plus',
  UpdateUser: 'account-edit', ResetPassword: 'lock-alert',
  AddStock: 'package-down', UpdateStockQuantity: 'pencil',
  DeleteProduct: 'trash-can', TransferStock: 'swap-horizontal',
  WipeInventory: 'delete-sweep', ImportInventory: 'file-excel',
  SetProductImage: 'camera', CreateDocument: 'file-document',
  DeleteDocument: 'file-remove', CreateParty: 'domain',
  CreatePayment: 'cash', UpsertCompanyProfile: 'office-building',
  CreateWarehouse: 'warehouse', DeleteWarehouse: 'warehouse',
  CreateShelf: 'bookshelf', DeleteShelf: 'bookshelf',
};

function actionLabel(a) { return ACTION_LABELS[a] || a; }

function formatWhen(iso) {
  try {
    var d = new Date(iso);
    var now = new Date();
    var mins = Math.floor((now - d) / 60000);
    if (mins < 1) return 'Az önce';
    if (mins < 60) return mins + ' dk önce';
    var hours = Math.floor(mins / 60);
    if (hours < 24) return hours + ' saat önce';
    return d.toLocaleDateString('tr-TR') + ' ' +
      d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  } catch (e) { return iso; }
}

// Detail JSON'unu insan-okur kısa metne çevir: null/*** alanlar atlanır.
function summarizeDetail(detail) {
  if (!detail) return '';
  try {
    var obj = JSON.parse(detail);
    var parts = [];
    Object.keys(obj).forEach(function (k) {
      var v = obj[k];
      if (v === null || v === '' || v === '***') return;
      if (typeof v === 'string' && v.length > 40) v = v.slice(0, 40) + '…';
      parts.push(k + ': ' + v);
    });
    return parts.slice(0, 4).join(' · ');
  } catch (e) {
    return '';
  }
}

export default function AuditLogScreen() {
  const navigation = useNavigation();

  const [items, setItems] = useState([]);
  const [actions, setActions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [snack, setSnack] = useState('');

  const [searchText, setSearchText] = useState('');
  const [actionFilter, setActionFilter] = useState(null);
  const [failedOnly, setFailedOnly] = useState(false);
  const searchTimer = useRef(null);
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(function () {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(function () {
      setDebouncedSearch(searchText.trim());
    }, 350);
    return function () { if (searchTimer.current) clearTimeout(searchTimer.current); };
  }, [searchText]);

  const load = useCallback(async function (pageToLoad, replace) {
    try {
      var res = await auditApi.get('', {
        params: {
          search: debouncedSearch || undefined,
          action: actionFilter || undefined,
          failedOnly: failedOnly || undefined,
          page: pageToLoad,
          pageSize: 30,
        },
      });
      var data = res && res.data;
      if (data && data.items) {
        setItems(function (prev) {
          return replace ? data.items : prev.concat(data.items);
        });
        setHasMore(!!data.hasMore);
        setPage(pageToLoad);
      }
    } catch (e) {
      setSnack('Log yüklenemedi: ' + ((e && e.message) || 'bağlantı hatası'));
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [debouncedSearch, actionFilter, failedOnly]);

  // Filtre değişince baştan yükle.
  useEffect(function () {
    setLoading(true);
    load(1, true);
  }, [load]);

  // İşlem adları bir kez.
  useEffect(function () {
    (async function () {
      try {
        var res = await auditApi.get('/actions');
        if (res && res.data && res.data.success) setActions(res.data.actions || []);
      } catch (e) { /* çipler opsiyonel */ }
    })();
  }, []);

  function onRefresh() {
    setRefreshing(true);
    load(1, true);
  }

  function onEndReached() {
    if (hasMore && !loadingMore && !loading) {
      setLoadingMore(true);
      load(page + 1, false);
    }
  }

  function renderLog({ item }) {
    return (
      <Card style={[styles.logCard, !item.success && styles.logCardFailed]}>
        <View style={styles.logRow}>
          <View style={styles.logHead}>
            <Chip
              compact
              icon={ACTION_ICONS[item.action] || 'flash'}
              style={[styles.actionChip, !item.success && styles.actionChipFailed]}
              textStyle={[styles.actionChipText, !item.success && styles.actionChipTextFailed]}
            >
              {actionLabel(item.action)}
            </Chip>
            {!item.success && (
              <Text style={styles.failedTag}>BAŞARISIZ</Text>
            )}
            <Text style={styles.when}>{formatWhen(item.createdAtUtc)}</Text>
          </View>
          <Text style={styles.who}>
            {item.username ? '@' + item.username : '(anonim)'}
            {item.ipAddress ? '  ·  ' + item.ipAddress : ''}
          </Text>
          {!!summarizeDetail(item.detail) && (
            <Text style={styles.detail} numberOfLines={2}>{summarizeDetail(item.detail)}</Text>
          )}
        </View>
      </Card>
    );
  }

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation.goBack(); }} />
        <Appbar.Content title="Denetim İzi" subtitle="Kim, ne zaman, ne yaptı" />
        <Appbar.Action icon="refresh" onPress={onRefresh} />
      </Appbar.Header>

      <View style={styles.controls}>
        <Searchbar
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Kullanıcı, işlem, IP, detay..."
          style={styles.searchbar}
          inputStyle={styles.searchInput}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <Chip
            compact
            selected={failedOnly}
            icon="alert-circle"
            onPress={function () { setFailedOnly(!failedOnly); }}
            style={[styles.filterChip, failedOnly && styles.failedChipOn]}
            textStyle={failedOnly ? styles.filterChipTextOn : null}
          >
            Başarısız
          </Chip>
          <Chip
            compact
            selected={!actionFilter}
            onPress={function () { setActionFilter(null); }}
            style={[styles.filterChip, !actionFilter && styles.filterChipOn]}
            textStyle={!actionFilter ? styles.filterChipTextOn : null}
          >
            Tümü
          </Chip>
          {actions.map(function (a) {
            var sel = actionFilter === a;
            return (
              <Chip
                key={a}
                compact
                selected={sel}
                onPress={function () { setActionFilter(sel ? null : a); }}
                style={[styles.filterChip, sel && styles.filterChipOn]}
                textStyle={sel ? styles.filterChipTextOn : null}
              >
                {actionLabel(a)}
              </Chip>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator /></View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={function (l) { return l.id; }}
          renderItem={renderLog}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.4}
          ListFooterComponent={loadingMore ? <ActivityIndicator style={{ margin: 12 }} /> : null}
          ListEmptyComponent={
            <Text style={styles.empty}>Filtreye uyan kayıt yok.</Text>
          }
        />
      )}

      <Snackbar visible={!!snack} onDismiss={function () { setSnack(''); }} duration={2500}>
        {snack}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f7' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  controls: { paddingHorizontal: 12, paddingTop: 10 },
  searchbar: { borderRadius: 12, backgroundColor: 'white', height: 44 },
  searchInput: { fontSize: 14, minHeight: 0 },
  chipRow: { gap: 6, paddingVertical: 10 },
  filterChip: { backgroundColor: '#eee' },
  filterChipOn: { backgroundColor: '#0e6e5c' },
  failedChipOn: { backgroundColor: '#b3261e' },
  filterChipTextOn: { color: 'white' },

  list: { padding: 12, paddingTop: 2, paddingBottom: 40 },
  logCard: { backgroundColor: 'white', borderRadius: 12, marginBottom: 8 },
  logCardFailed: { borderLeftWidth: 4, borderLeftColor: '#b3261e' },
  logRow: { padding: 12 },
  logHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actionChip: { backgroundColor: '#d5e9e3', height: 28 },
  actionChipFailed: { backgroundColor: '#fdecea' },
  actionChipText: { fontSize: 12, fontWeight: '700', color: '#0b584a' },
  actionChipTextFailed: { color: '#b3261e' },
  failedTag: { fontSize: 10, fontWeight: '800', color: '#b3261e', letterSpacing: 0.5 },
  when: { marginLeft: 'auto', fontSize: 11.5, color: '#999' },
  who: { fontSize: 13, color: '#444', marginTop: 6, fontWeight: '600' },
  detail: { fontSize: 12, color: '#888', marginTop: 3, lineHeight: 17 },
  empty: { textAlign: 'center', color: '#888', marginTop: 40 },
});
