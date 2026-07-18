import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, FlatList, RefreshControl, Alert, TouchableOpacity } from 'react-native';
import {
  Appbar, Card, Text, TextInput, Button, Chip, Divider,
  ActivityIndicator, Snackbar, Portal, Dialog, FAB, IconButton,
} from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { usePermissions } from '../auth/permissions';
import { warehousesApi } from '../api/client';

// ─────────────────────────────────────────────────────────────────
// Faz 1 (Sprint 1B) — WarehouseManagementScreen
//
// Herkes görebilir (depoda ne var bilgisi operasyonel), düzenleme
// butonları yalnız Yönetici+ (canManage). Backend policy'leri zaten
// zorluyor; arayüz Viewer/Personel'e düzenleme butonu hiç göstermez.
//
//   • Depo kartı: ad, sıcaklık tipi, raf/ürün/miktar özeti
//   • Karta dokun → raflar açılır (raf başına ürün/miktar)
//   • Raf ekleme inline; boş raf silme çöp ikonu
//   • FAB → yeni depo (ad + sıcaklık tipi)
// ─────────────────────────────────────────────────────────────────

const TEMP_LABELS = { Cold: 'Soğuk', Dry: 'Kuru', Frozen: 'Donuk' };
const TEMP_ICONS = { Cold: 'snowflake', Dry: 'weather-sunny', Frozen: 'snowflake-alert' };
const TEMP_COLORS = {
  Cold:   { bg: '#e3f2fd', fg: '#1565c0' },
  Dry:    { bg: '#fff3e0', fg: '#e65100' },
  Frozen: { bg: '#e8eaf6', fg: '#283593' },
};

export default function WarehouseManagementScreen() {
  const navigation = useNavigation();
  const { canManage } = usePermissions();

  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [snack, setSnack] = useState('');
  const [busy, setBusy] = useState(false);

  // Açık depo (raf listesi görünür) + rafları
  const [openId, setOpenId] = useState(null);
  const [shelves, setShelves] = useState([]);
  const [shelvesLoading, setShelvesLoading] = useState(false);
  const [newShelfCode, setNewShelfCode] = useState('');

  // Yeni depo dialogu
  const [createOpen, setCreateOpen] = useState(false);
  const [wName, setWName] = useState('');
  const [wTemp, setWTemp] = useState('Dry');

  const load = useCallback(async function () {
    try {
      var res = await warehousesApi.get('/');
      if (res && res.data && res.data.success) {
        setWarehouses(res.data.warehouses || []);
      }
    } catch (e) {
      setSnack('Depolar yüklenemedi: ' + ((e && e.message) || 'bağlantı hatası'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(function () { load(); }, [load]);

  async function loadShelves(warehouseId) {
    setShelvesLoading(true);
    try {
      var res = await warehousesApi.get('/' + warehouseId + '/shelves');
      if (res && res.data && res.data.success) {
        setShelves(res.data.shelves || []);
      }
    } catch (e) {
      setShelves([]);
    } finally {
      setShelvesLoading(false);
    }
  }

  function toggleOpen(w) {
    if (openId === w.id) {
      setOpenId(null);
      setShelves([]);
    } else {
      setOpenId(w.id);
      setShelves([]);
      setNewShelfCode('');
      loadShelves(w.id);
    }
  }

  async function createWarehouse() {
    if (wName.trim().length < 2) { setSnack('Depo adı en az 2 karakter.'); return; }
    setBusy(true);
    try {
      var res = await warehousesApi.post('/', { name: wName.trim(), tempType: wTemp });
      if (res && res.data && res.data.success) {
        setSnack(res.data.message || 'Depo oluşturuldu.');
        setCreateOpen(false);
        setWName(''); setWTemp('Dry');
        load();
      } else {
        setSnack((res && res.data && res.data.message) || 'Oluşturulamadı.');
      }
    } catch (e) {
      setSnack((e && e.response && e.response.data && e.response.data.message) || 'Sunucu hatası.');
    } finally {
      setBusy(false);
    }
  }

  async function addShelf() {
    if (!openId) return;
    if (!newShelfCode.trim()) { setSnack('Raf kodu boş olamaz.'); return; }
    setBusy(true);
    try {
      var res = await warehousesApi.post('/' + openId + '/shelves', { shelfCode: newShelfCode.trim() });
      if (res && res.data && res.data.success) {
        setSnack(res.data.message || 'Raf eklendi.');
        setNewShelfCode('');
        loadShelves(openId);
        load();
      } else {
        setSnack((res && res.data && res.data.message) || 'Eklenemedi.');
      }
    } catch (e) {
      setSnack((e && e.response && e.response.data && e.response.data.message) || 'Sunucu hatası.');
    } finally {
      setBusy(false);
    }
  }

  function confirmDeleteShelf(shelf) {
    Alert.alert(
      'Rafı Sil',
      shelf.shelfCode + ' rafı silinecek. (Yalnız hiç stok kaydı olmayan raflar silinebilir.)',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil', style: 'destructive',
          onPress: async function () {
            try {
              var res = await warehousesApi.delete('/shelves/' + shelf.id);
              if (res && res.data && res.data.success) {
                setSnack('Raf silindi.');
                loadShelves(openId);
                load();
              }
            } catch (e) {
              setSnack((e && e.response && e.response.data && e.response.data.message) || 'Silinemedi.');
            }
          },
        },
      ]
    );
  }

  function renderWarehouse({ item }) {
    var colors = TEMP_COLORS[item.tempType] || TEMP_COLORS.Dry;
    var isOpen = openId === item.id;

    return (
      <Card style={styles.card}>
        <TouchableOpacity onPress={function () { toggleOpen(item); }} activeOpacity={0.7}>
          <View style={styles.cardHead}>
            <View style={{ flex: 1 }}>
              <Text style={styles.wName}>{item.name}</Text>
              <View style={styles.chipRow}>
                <Chip compact icon={TEMP_ICONS[item.tempType] || 'warehouse'}
                  style={[styles.tempChip, { backgroundColor: colors.bg }]}
                  textStyle={[styles.tempChipText, { color: colors.fg }]}>
                  {TEMP_LABELS[item.tempType] || item.tempType}
                </Chip>
              </View>
              <Text style={styles.summary}>
                {item.shelfCount} raf · {item.productCount} ürün · {Number(item.totalQuantity).toLocaleString('tr-TR')} birim
              </Text>
            </View>
            <IconButton icon={isOpen ? 'chevron-up' : 'chevron-down'} size={22} />
          </View>
        </TouchableOpacity>

        {isOpen && (
          <View style={styles.shelfArea}>
            <Divider />
            {shelvesLoading ? (
              <ActivityIndicator style={{ margin: 16 }} />
            ) : (
              <>
                {shelves.length === 0 && (
                  <Text style={styles.noShelf}>Bu depoda raf tanımlı değil.</Text>
                )}
                {shelves.map(function (s) {
                  return (
                    <View key={s.id} style={styles.shelfRow}>
                      <Text style={styles.shelfCode}>{s.shelfCode}</Text>
                      <Text style={styles.shelfMeta}>
                        {s.productCount} ürün · {Number(s.totalQuantity).toLocaleString('tr-TR')} birim
                      </Text>
                      {canManage && s.productCount === 0 && s.totalQuantity === 0 && (
                        <IconButton icon="delete-outline" size={18}
                          onPress={function () { confirmDeleteShelf(s); }} />
                      )}
                    </View>
                  );
                })}
                {canManage && (
                  <View style={styles.addShelfRow}>
                    <TextInput
                      mode="outlined"
                      dense
                      label="Yeni raf kodu (örn. B-2)"
                      value={newShelfCode}
                      onChangeText={setNewShelfCode}
                      style={styles.addShelfInput}
                      disabled={busy}
                    />
                    <Button mode="contained" compact onPress={addShelf} loading={busy}
                      disabled={busy} style={styles.addShelfBtn}>
                      Ekle
                    </Button>
                  </View>
                )}
              </>
            )}
          </View>
        )}
      </Card>
    );
  }

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation.goBack(); }} />
        <Appbar.Content title="Depo Yönetimi" />
        <Appbar.Action icon="swap-horizontal" accessibilityLabel="Transfer"
          onPress={function () { navigation.navigate('Transfer'); }} />
        <Appbar.Action icon="refresh" onPress={load} />
      </Appbar.Header>

      {loading ? (
        <View style={styles.center}><ActivityIndicator /></View>
      ) : (
        <FlatList
          data={warehouses}
          keyExtractor={function (w) { return w.id; }}
          renderItem={renderWarehouse}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing}
              onRefresh={function () { setRefreshing(true); load(); }} />
          }
        />
      )}

      {canManage && (
        <FAB icon="warehouse" label="Yeni Depo" style={styles.fab}
          onPress={function () { setCreateOpen(true); }} />
      )}

      <Portal>
        <Dialog visible={createOpen} onDismiss={function () { setCreateOpen(false); }}>
          <Dialog.Title>Yeni Depo</Dialog.Title>
          <Dialog.Content>
            <TextInput mode="outlined" label="Depo adı" value={wName}
              onChangeText={setWName} style={styles.input} disabled={busy} />
            <Text style={styles.miniLabel}>Sıcaklık tipi</Text>
            <View style={styles.tempSelectRow}>
              {['Cold', 'Dry', 'Frozen'].map(function (t) {
                var sel = wTemp === t;
                return (
                  <Chip key={t} compact selected={sel}
                    icon={TEMP_ICONS[t]}
                    onPress={function () { setWTemp(t); }}
                    style={[styles.selChip, sel && styles.selChipOn]}
                    textStyle={sel ? styles.selChipTextOn : null}
                    disabled={busy}>
                    {TEMP_LABELS[t]}
                  </Chip>
                );
              })}
            </View>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={function () { setCreateOpen(false); }} disabled={busy}>Vazgeç</Button>
            <Button mode="contained" onPress={createWarehouse} loading={busy} disabled={busy}>Oluştur</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar visible={!!snack} onDismiss={function () { setSnack(''); }} duration={2200}>
        {snack}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f7' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 12, paddingBottom: 96 },

  card: { backgroundColor: 'white', borderRadius: 12, marginBottom: 10 },
  cardHead: { flexDirection: 'row', alignItems: 'center', padding: 14, paddingBottom: 10 },
  wName: { fontSize: 16, fontWeight: '700', color: '#1a1a1a' },
  chipRow: { flexDirection: 'row', marginTop: 6 },
  tempChip: { height: 28 },
  tempChipText: { fontSize: 12, fontWeight: '700' },
  summary: { fontSize: 12.5, color: '#777', marginTop: 6 },

  shelfArea: { paddingHorizontal: 14, paddingBottom: 12 },
  noShelf: { color: '#999', fontSize: 13, marginVertical: 12, fontStyle: 'italic' },
  shelfRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  shelfCode: { fontWeight: '700', fontSize: 14, color: '#333', width: 90 },
  shelfMeta: { flex: 1, fontSize: 12.5, color: '#888' },
  addShelfRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  addShelfInput: { flex: 1, backgroundColor: 'white' },
  addShelfBtn: { borderRadius: 8 },

  fab: { position: 'absolute', right: 16, bottom: 24, backgroundColor: '#0e6e5c' },

  input: { marginTop: 8, backgroundColor: 'white' },
  miniLabel: { color: '#888', fontSize: 11, marginTop: 10, marginBottom: 4 },
  tempSelectRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  selChip: { backgroundColor: '#f1f1f1' },
  selChipOn: { backgroundColor: '#0e6e5c' },
  selChipTextOn: { color: 'white' },
});
