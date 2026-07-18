import React, { useState, useEffect, useCallback, useRef } from 'react';
import { StyleSheet, View, FlatList, RefreshControl, Alert, ScrollView, TouchableOpacity } from 'react-native';
import {
  Appbar,
  Card,
  Text,
  ActivityIndicator,
  Snackbar,
  Chip,
  Divider,
  IconButton,
  Searchbar,
  Portal,
  Modal,
  TextInput,
  Button,
} from 'react-native-paper';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { api, API_URL, API_ROOT } from '../api/client';
import { CameraView, Camera } from 'expo-camera';
import QuantityAdjustSheet from '../components/QuantityAdjustSheet';
import InventoryTable from '../components/InventoryTable';
import ExcelImportSheet from '../components/ExcelImportSheet';
import ProductPhotoSheet from '../components/ProductPhotoSheet';

// ───────────────────────────────────────────────────────────────────
// InventoryScreen — Sprint 5C revamp
//
// New capabilities:
//   • Searchbar (debounced 300ms) → server-side name/barcode search
//   • Filter chip row: Tümü / Düşük Stok / SKT 7 gün / SKT 3 gün
//   • Infinite scroll with pageSize=30 (footer spinner while loading more)
//   • Header subtitle shows "X / Y ürün" so 250+ catalogs are obvious
//   • FlatList tuned: removeClippedSubviews, initialNumToRender, windowSize
//
// Backend now returns { items, totalCount, page, pageSize, totalPages, hasMore }
// instead of a raw array. Old fallback path kept for older backends just in case.
// ───────────────────────────────────────────────────────────────────

const PAGE_SIZE = 30;
const DEBOUNCE_MS = 300;

const FILTER_OPTIONS = [
  { id: 'all',        label: 'Tümü',          icon: 'view-list' },
  { id: 'low',        label: 'Düşük Stok',    icon: 'alert-circle-outline' },
  { id: 'expiring7',  label: 'SKT 7 gün',     icon: 'calendar-clock' },
  { id: 'expiring3',  label: 'SKT 3 gün',     icon: 'alarm-light' },
];

function buildParams(searchText, filterMode, page) {
  var p = {
    page: page,
    pageSize: PAGE_SIZE,
    sortBy: 'name',
    sortDir: 'asc',
  };
  if (searchText && searchText.trim()) {
    p.search = searchText.trim();
  }
  if (filterMode === 'low') {
    p.lowStockOnly = true;
  } else if (filterMode === 'expiring7') {
    p.expiringWithinDays = 7;
  } else if (filterMode === 'expiring3') {
    p.expiringWithinDays = 3;
  }
  return p;
}

export default function InventoryScreen() {
  const navigation = useNavigation();
  // ─── Data state ───
  const [items, setItems] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  // ─── Search / filter state ───
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filterMode, setFilterMode] = useState('all');

  // ─── Loading state ───
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // ─── Error state ───
  const [errorVisible, setErrorVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Race-condition guard: when a search term changes mid-fetch we must
  // discard any in-flight response that was for the old term.
  const requestSeqRef = useRef(0);

  // ─── Debounce search keystrokes ───
  useEffect(function () {
    var t = setTimeout(function () {
      setDebouncedSearch(searchText);
    }, DEBOUNCE_MS);
    return function () { clearTimeout(t); };
  }, [searchText]);

  // ─── Fetch page (replace or append) ───
  const fetchPage = useCallback(async function (targetPage, replace) {
    var mySeq = ++requestSeqRef.current;
    if (replace) {
      if (targetPage === 1) {
        setLoading(true);
      }
    } else {
      setLoadingMore(true);
    }
    try {
      setErrorVisible(false);
      var params = buildParams(debouncedSearch, filterMode, targetPage);
      var res = await api.get('', { params: params });

      // A newer request fired while we were waiting → discard.
      if (mySeq !== requestSeqRef.current) return;

      var data = res && res.data ? res.data : {};
      // Accept both new paged shape AND legacy array shape (defensive).
      var pageItems, tc, hm;
      if (Array.isArray(data)) {
        pageItems = data;
        tc = data.length;
        hm = false;
      } else {
        pageItems = Array.isArray(data.items) ? data.items : [];
        tc = Number(data.totalCount || 0);
        hm = Boolean(data.hasMore);
      }

      setItems(function (prev) {
        return replace ? pageItems : prev.concat(pageItems);
      });
      setTotalCount(tc);
      setHasMore(hm);
      setPage(targetPage);
    } catch (err) {
      if (mySeq !== requestSeqRef.current) return;
      setErrorMessage(
        'Envanter alınamadı (' + API_URL + '). Aşağı çekerek tekrar dene.'
      );
      setErrorVisible(true);
    } finally {
      if (mySeq !== requestSeqRef.current) return;
      setLoading(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  }, [debouncedSearch, filterMode]);

  // ─── Reload first page whenever search/filter changes ───
  useEffect(function () {
    fetchPage(1, true);
  }, [debouncedSearch, filterMode, fetchPage]);

  // ─── Re-fetch first page when the tab regains focus (other tabs may
  //      have added/deleted/adjusted stock) ───
  useFocusEffect(
    useCallback(function () {
      fetchPage(1, true);
    }, [fetchPage])
  );

  const onRefresh = useCallback(function () {
    setRefreshing(true);
    fetchPage(1, true);
  }, [fetchPage]);

  const onEndReached = useCallback(function () {
    if (loadingMore || loading || !hasMore) return;
    fetchPage(page + 1, false);
  }, [loadingMore, loading, hasMore, page, fetchPage]);

  // ─── Sprint 6: Quick stock adjust ───
  // Now accepts an optional reason + note that get persisted on every
  // Transaction row (so the Z-Report / activity log can split "Sale" vs
  // "Waste" vs "Transfer" instead of treating every OUT row identically).
  // The +/- chevron buttons still call this with delta = ±1 and no reason
  // (the backend defaults to Sale / Initial which is backwards-compatible).
  const adjustQuantity = useCallback(async function (productId, delta, reason, note, extra) {
    try {
      var body = { delta: delta };
      if (reason)              body.reason = reason;
      if (note && note.trim()) body.note   = note.trim();

      // Sprint 11 — issue tracking forward
      if (extra) {
        if (extra.recipient       && extra.recipient.trim())       body.recipient       = extra.recipient.trim();
        if (extra.requester       && extra.requester.trim())       body.requester       = extra.requester.trim();
        if (extra.destinationZone && extra.destinationZone.trim()) body.destinationZone = extra.destinationZone.trim();
      }

      var res = await api.post('/' + productId + '/adjust', body);
      if (res && res.data && res.data.success === true) {
        setItems(function (prev) {
          return prev.map(function (p) {
            return p.id === productId
              ? Object.assign({}, p, { totalQuantity: Number(res.data.newTotal) })
              : p;
          });
        });
        return true;
      } else {
        throw new Error(
          (res && res.data && res.data.message) || 'Sunucu kaydı doğrulamadı.'
        );
      }
    } catch (err) {
      var status = err && err.response && err.response.status;
      var msg =
        (err && err.response && err.response.data && err.response.data.message) ||
        (err && err.message) ||
        'Stok güncellenemedi.';
      Alert.alert('Güncelleme Hatası', status ? 'HTTP ' + status + ': ' + msg : msg);
      throw err;
    }
  }, []);

  // ─── Sprint 6: Bulk-adjust sheet state ───
  // Single sheet instance reused across products — productSelected holds the
  // current target so we don't have to mount one sheet per row.
  const [adjustSheetVisible, setAdjustSheetVisible] = useState(false);
  const [adjustTarget, setAdjustTarget]             = useState(null);

  // ─── Faz 4D: ürün düzenleme (PUT /Inventory/{id}) ───
  // Web InventoryPage ile aynı yetenek; ad/min-stok/fiyat/kategori düzenlenir.
  const [editVisible, setEditVisible] = useState(false);
  const [editTarget, setEditTarget]   = useState(null);
  const [editName, setEditName]         = useState('');
  const [editMinStock, setEditMinStock] = useState('');
  const [editPrice, setEditPrice]       = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editBusy, setEditBusy]         = useState(false);

  const openEdit = useCallback(function (item) {
    setEditTarget(item);
    setEditName(item.name || '');
    setEditMinStock(String(item.minStockLevel != null ? item.minStockLevel : ''));
    setEditPrice(''); // fiyat listede yok → boş = değişmez
    setEditCategory(item.category || '');
    setEditVisible(true);
  }, []);

  const saveEdit = useCallback(async function () {
    if (!editTarget) return;
    if (!editName.trim()) { Alert.alert('Eksik bilgi', 'Ürün adı boş olamaz.'); return; }
    var body = {
      name: editName.trim(),
      minStockLevel: parseInt(editMinStock, 10) || 0,
      category: editCategory, // "" → backend alanı temizler
    };
    var price = parseFloat(String(editPrice).replace(',', '.'));
    if (String(editPrice).trim() && isFinite(price) && price >= 0) body.unitPrice = price;
    try {
      setEditBusy(true);
      var res = await api.put('/' + editTarget.id, body);
      if (res && res.data && res.data.success === true) {
        var id = editTarget.id;
        setItems(function (prev) {
          return prev.map(function (p) {
            return p.id === id
              ? Object.assign({}, p, {
                  name: body.name,
                  minStockLevel: body.minStockLevel,
                  category: body.category || null,
                })
              : p;
          });
        });
        setEditVisible(false);
        setEditTarget(null);
      } else {
        throw new Error((res && res.data && res.data.message) || 'Güncellenemedi.');
      }
    } catch (err) {
      var status = err && err.response && err.response.status;
      var msg = (err && err.response && err.response.data && err.response.data.message) ||
        (err && err.message) || 'Ürün güncellenemedi.';
      Alert.alert('Düzenleme Hatası', status ? 'HTTP ' + status + ': ' + msg : msg);
    } finally {
      setEditBusy(false);
    }
  }, [editTarget, editName, editMinStock, editPrice, editCategory]);

  // ─── Faz 1 (Sprint 1C): ürün fotoğrafı sheet'i ───
  const [photoTarget, setPhotoTarget] = useState(null);
  const openPhotoSheet = useCallback(function (product) {
    setPhotoTarget(product);
  }, []);
  const onPhotoChanged = useCallback(function (productId, hasImage) {
    // Liste durumunu yerinde güncelle — yeniden fetch gerekmez.
    setItems(function (prev) {
      return prev.map(function (p) {
        return p.id === productId ? Object.assign({}, p, { hasImage: hasImage }) : p;
      });
    });
    setPhotoTarget(function (t) {
      return t && t.id === productId ? Object.assign({}, t, { hasImage: hasImage }) : t;
    });
  }, []);

  // ─── Sprint 7: view mode (card vs Excel-style table) ───
  // Default to 'cards' on first launch — friendlier for new users.
  // The toggle button in the Appbar flips between the two views; both
  // share the exact same items / filter / pagination state, so the user
  // can switch back and forth without losing position.
  const [viewMode, setViewMode] = useState('cards');
  const toggleViewMode = useCallback(function () {
    setViewMode(function (v) { return v === 'cards' ? 'table' : 'cards'; });
  }, []);

  // ─── Sprint 9: Excel import sheet ───
  const [importVisible, setImportVisible] = useState(false);
  const openImport  = useCallback(function () { setImportVisible(true);  }, []);
  const closeImport = useCallback(function () { setImportVisible(false); }, []);
  const onImportComplete = useCallback(function () {
    // Hard refresh so the new/updated products show immediately.
    fetchPage(1, true);
  }, [fetchPage]);

  // ─── Sprint 14: barkod kamera tarama ───
  const [cameraVisible, setCameraVisible] = useState(false);
  const [hasCameraPermission, setHasCameraPermission] = useState(null);
  const scanCooldownRef = useRef(false);

  const openCamera = useCallback(async function () {
    try {
      var perm = await Camera.requestCameraPermissionsAsync();
      setHasCameraPermission(perm && perm.status === 'granted');
      if (perm && perm.status === 'granted') {
        scanCooldownRef.current = false;
        setCameraVisible(true);
      } else {
        Alert.alert('Kamera İzni', 'Barkod taraması için kamera erişimi gerekli.');
      }
    } catch (e) {
      Alert.alert('Hata', 'Kamera başlatılamadı.');
    }
  }, []);

  const onBarcodeScanned = useCallback(function (event) {
    // Throttle — CameraView fires onBarcodeScanned ~30x/sec; we only want one.
    if (scanCooldownRef.current) return;
    scanCooldownRef.current = true;
    var data = event && event.data ? String(event.data).trim() : '';
    setSearchText(data);
    setCameraVisible(false);
  }, []);

  // ─── Sprint 14: Excel export ───
  const [exporting, setExporting] = useState(false);
  const exportExcel = useCallback(async function () {
    setExporting(true);
    try {
      // Build the same filters we use for the on-screen list.
      var params = new URLSearchParams();
      if (debouncedSearch)              params.append('search', debouncedSearch);
      if (filterMode === 'lowStock')    params.append('lowStockOnly', 'true');
      if (filterMode === 'expSoon7')    params.append('expiringWithinDays', '7');
      if (filterMode === 'expSoon3')    params.append('expiringWithinDays', '3');

      var url = API_ROOT + '/Inventory/export.xlsx?' + params.toString();
      var auth = api.defaults.headers.common['Authorization'];

      var target = FileSystem.cacheDirectory + 'envanter-' + Date.now() + '.xlsx';
      var dl = await FileSystem.downloadAsync(url, target, {
        headers: auth ? { Authorization: auth } : undefined,
      });
      if (dl && dl.uri) {
        var canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(dl.uri, {
            mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            dialogTitle: 'Envanter Excel',
            UTI: 'org.openxmlformats.spreadsheetml.sheet',
          });
        } else {
          Alert.alert('Excel hazır', 'Cihazınızda paylaşım yok. Dosya: ' + dl.uri);
        }
      } else {
        Alert.alert('Hata', 'Excel indirilemedi.');
      }
    } catch (e) {
      Alert.alert('Hata', (e && e.message) || 'Excel oluşturulamadı.');
    } finally {
      setExporting(false);
    }
  }, [debouncedSearch, filterMode]);

  const openAdjustSheet = useCallback(function (product) {
    setAdjustTarget(product);
    setAdjustSheetVisible(true);
  }, []);

  const closeAdjustSheet = useCallback(function () {
    setAdjustSheetVisible(false);
    setAdjustTarget(null);
  }, []);

  const submitAdjust = useCallback(async function (payload) {
    if (!adjustTarget) return;
    return adjustQuantity(
      adjustTarget.id,
      payload.delta,
      payload.reason,
      payload.note,
      {
        recipient:       payload.recipient,
        requester:       payload.requester,
        destinationZone: payload.destinationZone,
      }
    );
  }, [adjustTarget, adjustQuantity]);

  const deleteProduct = useCallback(function (productId, productName) {
    Alert.alert(
      'Ürünü Sil',
      '"' + productName + '" ürününün TÜM stokları sıfırlanacak. Devam edilsin mi?',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: async function () {
            try {
              var res = await api.delete('/' + productId);
              if (res && res.data && res.data.success === true) {
                setItems(function (prev) { return prev.filter(function (p) { return p.id !== productId; }); });
                setTotalCount(function (n) { return Math.max(0, n - 1); });
              } else {
                throw new Error(
                  (res && res.data && res.data.message) || 'Sunucu kaydı doğrulamadı.'
                );
              }
            } catch (err) {
              var status = err && err.response && err.response.status;
              var m =
                (err && err.response && err.response.data && err.response.data.message) ||
                (err && err.message) ||
                'Silme işlemi başarısız.';
              Alert.alert('Silme Hatası', status ? 'HTTP ' + status + ': ' + m : m);
            }
          },
        },
      ]
    );
  }, []);

  // ─── UI helpers ───
  const isExpiringSoon = function (dateString) {
    if (!dateString) return false;
    var expDate = new Date(dateString);
    var today = new Date();
    var diff = expDate - today;
    var diffDays = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return diffDays <= 7 && diffDays >= 0;
  };

  const formatDate = function (dateString) {
    if (!dateString) return 'N/A';
    var d = new Date(dateString);
    return (
      d.getDate().toString().padStart(2, '0') + '.' +
      (d.getMonth() + 1).toString().padStart(2, '0') + '.' +
      d.getFullYear()
    );
  };

  const renderItem = useCallback(function (info) {
    var item = info.item;
    var isLowStock = Number(item.totalQuantity) < 10;
    var expiringSoon = isExpiringSoon(item.nearestExpirationDate);

    var locationLabel = item.shelfCode
      ? (item.warehouseName ? item.warehouseName + ' - ' : '') + item.shelfCode
      : (item.location || 'Konum atanmamış');

    return (
      <Card style={styles.card} mode="elevated">
        <Card.Content>
          <Text variant="titleLarge" style={styles.title}>{item.name}</Text>
          <Text variant="bodyMedium" style={styles.subtitle}>
            Barkod: {item.barcode || '-'}
          </Text>

          <View style={styles.locationRow}>
            <Chip
              icon="map-marker"
              compact
              style={styles.locationChip}
              textStyle={styles.locationChipText}
            >
              {locationLabel}
            </Chip>
            {item.batchCount > 1 ? (
              <Chip compact style={styles.batchChip} icon="layers">
                {item.batchCount + ' parti'}
              </Chip>
            ) : null}
          </View>

          <Divider style={styles.divider} />

          <View style={styles.row}>
            <View style={styles.column}>
              <Text variant="labelMedium" style={styles.label}>Toplam Stok</Text>
              <Text
                variant="headlineSmall"
                style={[styles.quantity, isLowStock && styles.redText]}
              >
                {item.totalQuantity} {item.unit}
              </Text>
            </View>
            <View style={styles.column}>
              <Text variant="labelMedium" style={styles.label}>En Yakın SKT</Text>
              <Text
                variant="titleMedium"
                style={[styles.date, expiringSoon && styles.alertBadge]}
              >
                {formatDate(item.nearestExpirationDate)}
              </Text>
            </View>
          </View>

          <View style={styles.actionRow}>
            <IconButton
              icon="minus-circle-outline"
              size={28}
              iconColor="#d32f2f"
              onPress={function () { adjustQuantity(item.id, -1); }}
              accessibilityLabel="Stoktan 1 dus"
            />
            <TouchableOpacity
              onPress={function () { openAdjustSheet(item); }}
              style={styles.bulkBtn}
              accessibilityLabel="Hizli ayar - cok adet"
            >
              <Text style={styles.bulkBtnText}>Hızlı ayar</Text>
              <Text style={styles.bulkBtnHint}>çoklu adet</Text>
            </TouchableOpacity>
            <IconButton
              icon="plus-circle-outline"
              size={28}
              iconColor="#2e7d32"
              onPress={function () { adjustQuantity(item.id, 1); }}
              accessibilityLabel="Stoga 1 ekle"
            />
            <View style={{ flex: 1 }} />
            <IconButton
              icon="pencil-outline"
              size={24}
              iconColor="#0e6e5c"
              onPress={function () { openEdit(item); }}
              accessibilityLabel="Urunu duzenle"
            />
            <IconButton
              icon="trash-can-outline"
              size={24}
              iconColor="#777"
              onPress={function () { deleteProduct(item.id, item.name); }}
              accessibilityLabel="Urunu sil"
            />
          </View>
        </Card.Content>
      </Card>
    );
  }, [adjustQuantity, deleteProduct, openAdjustSheet, openEdit]);

  var loadedCount = items.length;

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.Content
          title="Envanter"
          subtitle={
            totalCount > 0
              ? loadedCount + ' / ' + totalCount + ' ürün'
              : (loading ? 'Yükleniyor...' : 'Ürün yok')
          }
        />
        {/* Sprint 18: QR etiket yazdir */}
        <Appbar.Action
          icon="qrcode"
          onPress={function () {
            // Inventory tab içindeyiz; LabelPrint route Documents stack altında,
            // ana tab navigator'a çıkıp Documents stack'ine sıçramak gerek.
            if (navigation && navigation.getParent) {
              var parent = navigation.getParent();
              if (parent && parent.navigate) {
                parent.navigate('Documents', { screen: 'LabelPrint' });
                return;
              }
            }
          }}
          accessibilityLabel="QR etiket yazdir"
        />
        {/* Sprint 14: Excel olarak dışarı aktar */}
        <Appbar.Action
          icon="file-export-outline"
          onPress={exportExcel}
          disabled={exporting}
          accessibilityLabel="Excel olarak indir"
        />
        {/* Sprint 9: Excel'den içe aktar */}
        <Appbar.Action
          icon="file-excel"
          onPress={openImport}
          accessibilityLabel="Excel ile ice aktar"
        />
        {/* Sprint 7: Kart ↔ Tablo görünüm toggle */}
        <Appbar.Action
          icon={viewMode === 'cards' ? 'table' : 'view-grid-outline'}
          onPress={toggleViewMode}
          accessibilityLabel={viewMode === 'cards' ? 'Tablo gorunumune gec' : 'Kart gorunumune gec'}
        />
        <Appbar.Action icon="refresh" onPress={onRefresh} />
      </Appbar.Header>

      {/* Search + filter row */}
      <View style={styles.controlsBlock}>
        <View style={styles.searchRow}>
          <Searchbar
            placeholder="Ürün adı veya barkod ara..."
            value={searchText}
            onChangeText={setSearchText}
            style={[styles.searchbar, { flex: 1 }]}
            elevation={0}
            inputStyle={styles.searchInput}
          />
          <IconButton
            icon="barcode-scan"
            size={26}
            iconColor="#0e6e5c"
            onPress={openCamera}
            accessibilityLabel="Barkod tara"
            style={styles.scanIconBtn}
          />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {FILTER_OPTIONS.map(function (opt) {
            var selected = filterMode === opt.id;
            return (
              <Chip
                key={opt.id}
                icon={opt.icon}
                selected={selected}
                onPress={function () { setFilterMode(opt.id); }}
                style={[styles.filterChip, selected && styles.filterChipActive]}
                textStyle={[
                  styles.filterChipText,
                  selected && styles.filterChipTextActive,
                ]}
              >
                {opt.label}
              </Chip>
            );
          })}
        </ScrollView>
      </View>

      {loading && items.length === 0 ? (
        <View style={styles.centerContent}>
          <ActivityIndicator animating size="large" />
        </View>
      ) : viewMode === 'table' ? (
        <InventoryTable
          items={items}
          loading={loading}
          refreshing={refreshing}
          loadingMore={loadingMore}
          hasMore={hasMore}
          onRefresh={onRefresh}
          onEndReached={onEndReached}
          onIncrement={function (id) { adjustQuantity(id, 1); }}
          onDecrement={function (id) { adjustQuantity(id, -1); }}
          onBulkAdjust={openAdjustSheet}
          onDelete={deleteProduct}
          onPhoto={openPhotoSheet}
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={function (item) { return item.id.toString(); }}
          renderItem={renderItem}
          contentContainerStyle={styles.listContainer}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={['#0e6e5c']}
            />
          }
          onEndReached={onEndReached}
          onEndReachedThreshold={0.5}
          removeClippedSubviews
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={7}
          ListEmptyComponent={
            !loading && !errorVisible ? (
              <Text style={styles.emptyText}>
                {debouncedSearch || filterMode !== 'all'
                  ? 'Filtreye uyan ürün bulunamadı.'
                  : 'Envanter boş. Add Stock sekmesinden ürün ekleyebilirsin.'}
              </Text>
            ) : null
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator animating size="small" />
                <Text style={styles.footerText}>Daha fazla yükleniyor...</Text>
              </View>
            ) : (!hasMore && items.length > 0 ? (
              <Text style={styles.footerEnd}>
                — Listenin sonu —
              </Text>
            ) : null)
          }
        />
      )}

      <QuantityAdjustSheet
        visible={adjustSheetVisible}
        product={adjustTarget}
        onClose={closeAdjustSheet}
        onSubmit={submitAdjust}
      />

      {/* Faz 1 (Sprint 1C): ürün fotoğrafı */}
      <ProductPhotoSheet
        visible={!!photoTarget}
        product={photoTarget}
        onClose={function () { setPhotoTarget(null); }}
        onChanged={onPhotoChanged}
      />

      <ExcelImportSheet
        visible={importVisible}
        onClose={closeImport}
        onComplete={onImportComplete}
      />

      {/* Faz 4D: ürün düzenleme modalı */}
      <Portal>
        <Modal
          visible={editVisible}
          onDismiss={function () { if (!editBusy) setEditVisible(false); }}
          contentContainerStyle={styles.editModal}
        >
          <Text variant="titleLarge" style={styles.editTitle}>Ürünü Düzenle</Text>
          {editTarget ? (
            <Text style={styles.editBarcode}>Barkod: {editTarget.barcode} (değiştirilemez)</Text>
          ) : null}
          <TextInput
            label="Ürün Adı"
            value={editName}
            onChangeText={setEditName}
            mode="outlined"
            style={styles.editInput}
          />
          <TextInput
            label="Min. Stok"
            value={editMinStock}
            onChangeText={setEditMinStock}
            mode="outlined"
            keyboardType="numeric"
            style={styles.editInput}
          />
          <TextInput
            label="Satış Fiyatı (₺) — boş = değişmez"
            value={editPrice}
            onChangeText={setEditPrice}
            mode="outlined"
            keyboardType="decimal-pad"
            style={styles.editInput}
          />
          <TextInput
            label="Kategori"
            value={editCategory}
            onChangeText={setEditCategory}
            mode="outlined"
            style={styles.editInput}
          />
          <View style={styles.editActions}>
            <Button
              mode="text"
              onPress={function () { setEditVisible(false); }}
              disabled={editBusy}
            >
              İptal
            </Button>
            <Button
              mode="contained"
              onPress={saveEdit}
              loading={editBusy}
              disabled={editBusy}
              buttonColor="#0e6e5c"
            >
              Kaydet
            </Button>
          </View>
        </Modal>
      </Portal>

      {/* Sprint 14 — barkod kamera overlay */}
      {cameraVisible && hasCameraPermission ? (
        <View style={styles.cameraOverlay}>
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            onBarcodeScanned={onBarcodeScanned}
          />
          <View style={styles.cameraTopBar}>
            <Text style={styles.cameraHint}>Barkodu kameraya tut</Text>
          </View>
          <View style={styles.cameraBottomBar}>
            <IconButton
              icon="close"
              size={30}
              iconColor="white"
              onPress={function () { setCameraVisible(false); }}
            />
          </View>
        </View>
      ) : null}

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
  // Faz 4D: ürün düzenleme modalı
  editModal: {
    backgroundColor: 'white',
    marginHorizontal: 20,
    borderRadius: 14,
    padding: 20,
  },
  editTitle: { fontWeight: '700', marginBottom: 4 },
  editBarcode: { color: '#888', fontSize: 12, marginBottom: 12 },
  editInput: { marginBottom: 10, backgroundColor: 'white' },
  editActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 6 },
  centerContent: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContainer: { padding: 16, paddingBottom: 32 },

  controlsBlock: {
    backgroundColor: '#ffffff',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e0e0e0',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 4,
  },
  scanIconBtn: {
    marginRight: 6,
  },
  searchbar: {
    marginHorizontal: 12,
    marginBottom: 8,
    backgroundColor: '#f1f1f1',
    borderRadius: 12,
  },
  // Sprint 14: full-screen barcode camera overlay
  cameraOverlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'black',
    zIndex: 1000,
  },
  cameraTopBar: {
    position: 'absolute',
    top: 50, left: 0, right: 0,
    alignItems: 'center',
  },
  cameraHint: {
    color: 'white',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 20,
    fontSize: 13,
  },
  cameraBottomBar: {
    position: 'absolute',
    bottom: 40, left: 0, right: 0,
    alignItems: 'center',
  },
  searchInput: { fontSize: 14 },

  chipRow: { paddingHorizontal: 12, paddingVertical: 4 },
  filterChip: {
    marginRight: 6,
    backgroundColor: '#f1f1f1',
  },
  filterChipActive: { backgroundColor: '#d5e9e3' },
  filterChipText: { fontSize: 12 },
  filterChipTextActive: { color: '#0b584a', fontWeight: '600' },

  card: { marginBottom: 16, backgroundColor: '#ffffff' },
  title: { fontWeight: 'bold', marginBottom: 4 },
  subtitle: { color: '#666', marginBottom: 8 },

  locationRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 },
  locationChip: { backgroundColor: '#d5e9e3', alignSelf: 'flex-start', marginRight: 8 },
  locationChipText: { color: '#0b584a', fontSize: 12 },
  batchChip: { backgroundColor: '#e8f5e9', alignSelf: 'flex-start' },
  divider: { marginVertical: 8 },

  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  column: { flex: 1 },
  label: { color: '#888', marginBottom: 4 },
  quantity: { fontWeight: 'bold' },
  date: { fontWeight: '600' },
  redText: { color: '#d32f2f' },
  alertBadge: {
    color: '#d32f2f',
    backgroundColor: '#ffebee',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
    alignSelf: 'flex-start',
    fontWeight: 'bold',
  },
  emptyText: { textAlign: 'center', marginTop: 40, color: '#888', paddingHorizontal: 24, fontSize: 14 },

  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    marginHorizontal: -8,
  },
  actionHint: { color: '#999', fontSize: 11, marginHorizontal: 4 },

  // ─── Sprint 6: Hızlı ayar tıklanabilir butonu ───
  bulkBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#d5e9e3',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 4,
    minWidth: 78,
  },
  bulkBtnText: {
    color: '#0b584a',
    fontWeight: '700',
    fontSize: 12,
    lineHeight: 14,
  },
  bulkBtnHint: {
    color: '#7e57c2',
    fontSize: 9,
    lineHeight: 11,
    marginTop: 1,
  },

  footerLoader: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 14 },
  footerText: { color: '#999', fontSize: 12, marginLeft: 8 },
  footerEnd: { textAlign: 'center', color: '#bbb', fontSize: 11, paddingVertical: 14 },
});
