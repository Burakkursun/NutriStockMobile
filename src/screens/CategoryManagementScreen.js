import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, FlatList, RefreshControl, Alert } from 'react-native';
import {
  Appbar, Card, Text, TextInput, Button,
  ActivityIndicator, Snackbar, Portal, Dialog, IconButton,
} from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { usePermissions } from '../auth/permissions';
import { categoriesApi } from '../api/client';

// ─────────────────────────────────────────────────────────────────
// Faz 1 (Sprint 1C) — CategoryManagementScreen.
//
// Kategoriler üründe serbest metin yaşar; bu ekran dağınıklığı toparlar:
//   • Liste — kategori + ürün sayısı (çoktan aza)
//   • Yeniden adlandır — hedef ad mevcutsa otomatik birleştirme
//   • Kaldır — kategorideki ürünleri kategorisiz bırakır
// Görüntüleme herkese; düzenleme Yönetici+ (backend de zorluyor).
// ─────────────────────────────────────────────────────────────────

export default function CategoryManagementScreen() {
  const navigation = useNavigation();
  const { canManage } = usePermissions();

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [snack, setSnack] = useState('');
  const [busy, setBusy] = useState(false);

  // Yeniden adlandırma dialogu
  const [renameFor, setRenameFor] = useState(null); // {name, productCount} | null
  const [renameTo, setRenameTo] = useState('');

  const load = useCallback(async function () {
    try {
      var res = await categoriesApi.get('/');
      if (res && res.data && res.data.success) {
        setCategories(res.data.categories || []);
      }
    } catch (e) {
      setSnack('Kategoriler yüklenemedi: ' + ((e && e.message) || 'bağlantı hatası'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(function () { load(); }, [load]);

  async function doRename() {
    if (!renameFor) return;
    var to = renameTo.trim();
    if (to.length === 0) { setSnack('Yeni ad boş olamaz.'); return; }
    setBusy(true);
    try {
      var res = await categoriesApi.post('/rename', { from: renameFor.name, to: to });
      if (res && res.data && res.data.success) {
        setSnack(res.data.message);
        setRenameFor(null);
        setRenameTo('');
        load();
      } else {
        setSnack((res && res.data && res.data.message) || 'Yeniden adlandırılamadı.');
      }
    } catch (e) {
      setSnack((e && e.response && e.response.data && e.response.data.message) || 'Sunucu hatası.');
    } finally {
      setBusy(false);
    }
  }

  function confirmClear(cat) {
    Alert.alert(
      'Kategoriyi Kaldır',
      "'" + cat.name + "' kategorisi " + cat.productCount +
      ' üründen kaldırılacak (ürünler silinmez, kategorisiz kalır). Emin misin?',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Kaldır', style: 'destructive',
          onPress: async function () {
            try {
              var res = await categoriesApi.post('/clear', { name: cat.name });
              if (res && res.data && res.data.success) {
                setSnack(res.data.message);
                load();
              }
            } catch (e) {
              setSnack((e && e.response && e.response.data && e.response.data.message) || 'Kaldırılamadı.');
            }
          },
        },
      ]
    );
  }

  function renderCategory({ item }) {
    return (
      <Card style={styles.catCard}>
        <View style={styles.catRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.catName}>{item.name}</Text>
            <Text style={styles.catCount}>{item.productCount} ürün</Text>
          </View>
          {canManage && (
            <>
              <IconButton icon="pencil-outline" size={20}
                onPress={function () { setRenameFor(item); setRenameTo(item.name); }} />
              <IconButton icon="tag-off-outline" size={20}
                onPress={function () { confirmClear(item); }} />
            </>
          )}
        </View>
      </Card>
    );
  }

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation.goBack(); }} />
        <Appbar.Content title="Kategori Yönetimi" />
        <Appbar.Action icon="refresh" onPress={load} />
      </Appbar.Header>

      {loading ? (
        <View style={styles.center}><ActivityIndicator /></View>
      ) : (
        <FlatList
          data={categories}
          keyExtractor={function (c) { return c.name; }}
          renderItem={renderCategory}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing}
              onRefresh={function () { setRefreshing(true); load(); }} />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>Henüz kategori yok</Text>
              <Text style={styles.emptyText}>
                Stok girişinde "Detaylar" bölümündeki Kategori alanını doldurdukça
                kategoriler burada birikir. Aynı adı bir kez yazmanız yeterli —
                sonraki girişlerde öneri çipi olarak çıkar.
              </Text>
            </View>
          }
        />
      )}

      <Portal>
        <Dialog visible={!!renameFor} onDismiss={function () { setRenameFor(null); }}>
          <Dialog.Title>Yeniden Adlandır</Dialog.Title>
          <Dialog.Content>
            <Text style={styles.renameInfo}>
              {renameFor ? "'" + renameFor.name + "' → yeni ad. Mevcut bir kategori adı yazarsan ikisi birleştirilir." : ''}
            </Text>
            <TextInput mode="outlined" label="Yeni ad" value={renameTo}
              onChangeText={setRenameTo} style={styles.input} disabled={busy}
              autoCapitalize="characters" maxLength={128} />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={function () { setRenameFor(null); }} disabled={busy}>Vazgeç</Button>
            <Button mode="contained" onPress={doRename} loading={busy} disabled={busy}>Uygula</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar visible={!!snack} onDismiss={function () { setSnack(''); }} duration={2500}>
        {snack}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f7' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 12, paddingBottom: 40 },

  catCard: { backgroundColor: 'white', borderRadius: 12, marginBottom: 8 },
  catRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 14 },
  catName: { fontSize: 15, fontWeight: '700', color: '#1a1a1a' },
  catCount: { fontSize: 12.5, color: '#888', marginTop: 2 },

  emptyBox: { alignItems: 'center', marginTop: 48, paddingHorizontal: 32 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#555' },
  emptyText: { fontSize: 13, color: '#999', textAlign: 'center', marginTop: 8, lineHeight: 19 },

  renameInfo: { fontSize: 13, color: '#555', marginBottom: 4, lineHeight: 18 },
  input: { marginTop: 8, backgroundColor: 'white' },
});
