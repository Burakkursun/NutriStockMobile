import React, { useState, useEffect, useCallback } from 'react';
import { StyleSheet, View, ScrollView, Alert } from 'react-native';
import {
  Appbar, Card, Text, TextInput, Button, List, ActivityIndicator, Divider, SegmentedButtons,
} from 'react-native-paper';
import { apiKeysApi, webhooksApi } from '../api/client';

// ─────────────────────────────────────────────────────────────────
// Faz 4E — Entegrasyon (Open API + Webhook). Web EntegrasyonPage'in
// mobil eşi. Yalnız Admin erişir (menü SettingsScreen'de admin-gated).
// ─────────────────────────────────────────────────────────────────
export default function EntegrasyonScreen({ navigation }) {
  const [keys, setKeys] = useState([]);
  const [hooks, setHooks] = useState([]);
  const [loading, setLoading] = useState(true);

  const [keyName, setKeyName] = useState('');
  const [keyScope, setKeyScope] = useState('read');
  const [newRawKey, setNewRawKey] = useState('');

  const [whName, setWhName] = useState('');
  const [whUrl, setWhUrl] = useState('');
  const [whEvents, setWhEvents] = useState('*');

  const load = useCallback(async function () {
    try {
      var k = await apiKeysApi.get('/');
      setKeys((k && k.data && k.data.keys) || []);
    } catch (e) { /* sessiz */ }
    try {
      var w = await webhooksApi.get('/');
      setHooks((w && w.data && w.data.webhooks) || []);
    } catch (e) { /* sessiz */ }
    setLoading(false);
  }, []);

  useEffect(function () { load(); }, [load]);

  async function createKey() {
    if (!keyName.trim()) { Alert.alert('Eksik', 'Anahtar adı gerekli.'); return; }
    try {
      var r = await apiKeysApi.post('/', { name: keyName.trim(), scope: keyScope });
      if (r && r.data && r.data.success) {
        setNewRawKey(r.data.rawKey);
        setKeyName('');
        load();
      }
    } catch (e) {
      Alert.alert('Hata', (e && e.response && e.response.data && e.response.data.message) || 'Anahtar oluşturulamadı.');
    }
  }

  function revokeKey(id, name) {
    Alert.alert('Anahtarı İptal Et', '"' + name + '" iptal edilsin mi? Kullanan sistemler erişimini kaybeder.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'İptal Et', style: 'destructive', onPress: async function () {
        try { await apiKeysApi.delete('/' + id); load(); } catch (e) { Alert.alert('Hata', 'İptal edilemedi.'); }
      } },
    ]);
  }

  async function createHook() {
    if (!whName.trim() || !whUrl.trim()) { Alert.alert('Eksik', 'Webhook adı ve URL gerekli.'); return; }
    try {
      var r = await webhooksApi.post('/', { name: whName.trim(), url: whUrl.trim(), events: whEvents.trim() || '*' });
      if (r && r.data && r.data.success) { setWhName(''); setWhUrl(''); setWhEvents('*'); load(); }
    } catch (e) {
      Alert.alert('Hata', (e && e.response && e.response.data && e.response.data.message) || 'Webhook eklenemedi.');
    }
  }

  async function testHook(id) {
    try { await webhooksApi.post('/' + id + '/test', {}); setTimeout(load, 2500); Alert.alert('Gönderildi', 'Deneme olayı gönderildi.'); }
    catch (e) { Alert.alert('Hata', 'Test gönderilemedi.'); }
  }

  function deleteHook(id) {
    Alert.alert('Sil', 'Bu webhook silinsin mi?', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: async function () {
        try { await webhooksApi.delete('/' + id); load(); } catch (e) { Alert.alert('Hata', 'Silinemedi.'); }
      } },
    ]);
  }

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation.goBack(); }} />
        <Appbar.Content title="Entegrasyon" />
      </Appbar.Header>

      {loading ? (
        <View style={styles.center}><ActivityIndicator /></View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          {/* API Anahtarları */}
          <Card style={styles.card}>
            <Card.Content>
              <Text variant="titleMedium" style={styles.h}>API Anahtarları</Text>
              <Text style={styles.sub}>Dış sistemler X-Api-Key ile /api/public çağırır.</Text>

              {newRawKey ? (
                <View style={styles.reveal}>
                  <Text style={styles.revealLabel}>Yeni anahtar — yalnız şimdi görünür:</Text>
                  <Text selectable style={styles.rawKey}>{newRawKey}</Text>
                  <Button compact onPress={function () { setNewRawKey(''); }}>Tamam</Button>
                </View>
              ) : null}

              <TextInput label="Ad" value={keyName} onChangeText={setKeyName} mode="outlined" style={styles.input} dense />
              <SegmentedButtons
                value={keyScope}
                onValueChange={setKeyScope}
                buttons={[{ value: 'read', label: 'read' }, { value: 'write', label: 'write' }]}
                style={styles.seg}
              />
              <Button mode="contained" buttonColor="#0e6e5c" onPress={createKey} style={styles.btn}>Anahtar Oluştur</Button>

              <Divider style={styles.div} />
              {keys.length === 0 ? <Text style={styles.empty}>Henüz anahtar yok.</Text> : keys.map(function (k) {
                return (
                  <List.Item
                    key={k.id}
                    title={k.name}
                    description={k.prefix + '… · ' + k.scope}
                    right={function (props) { return <Button {...props} compact textColor="#d32f2f" onPress={function () { revokeKey(k.id, k.name); }}>İptal</Button>; }}
                  />
                );
              })}
            </Card.Content>
          </Card>

          {/* Webhook'lar */}
          <Card style={styles.card}>
            <Card.Content>
              <Text variant="titleMedium" style={styles.h}>Webhook'lar</Text>
              <Text style={styles.sub}>Stok olaylarında abone URL'lere HMAC imzalı POST.</Text>

              <TextInput label="Ad" value={whName} onChangeText={setWhName} mode="outlined" style={styles.input} dense />
              <TextInput label="URL (https://...)" value={whUrl} onChangeText={setWhUrl} mode="outlined" style={styles.input} dense autoCapitalize="none" keyboardType="url" />
              <TextInput label="Olaylar (* veya stock.added,...)" value={whEvents} onChangeText={setWhEvents} mode="outlined" style={styles.input} dense autoCapitalize="none" />
              <Button mode="contained" buttonColor="#0e6e5c" onPress={createHook} style={styles.btn}>Webhook Ekle</Button>

              <Divider style={styles.div} />
              {hooks.length === 0 ? <Text style={styles.empty}>Henüz webhook yok.</Text> : hooks.map(function (w) {
                var status = w.lastStatusCode != null ? ' · son: ' + w.lastStatusCode : '';
                return (
                  <List.Item
                    key={w.id}
                    title={w.name}
                    description={w.url + '\n' + w.events + status}
                    descriptionNumberOfLines={2}
                    right={function (props) {
                      return (
                        <View style={styles.rowBtns}>
                          <Button {...props} compact onPress={function () { testHook(w.id); }}>Test</Button>
                          <Button {...props} compact textColor="#d32f2f" onPress={function () { deleteHook(w.id); }}>Sil</Button>
                        </View>
                      );
                    }}
                  />
                );
              })}
            </Card.Content>
          </Card>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f4f4' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { padding: 12, paddingBottom: 40 },
  card: { marginBottom: 14, backgroundColor: 'white' },
  h: { fontWeight: '700' },
  sub: { color: '#777', fontSize: 12, marginBottom: 10 },
  input: { marginBottom: 8, backgroundColor: 'white' },
  seg: { marginBottom: 10 },
  btn: { marginTop: 2 },
  div: { marginVertical: 12 },
  empty: { color: '#999', fontStyle: 'italic', paddingVertical: 6 },
  reveal: { backgroundColor: '#e6f4ef', borderRadius: 8, padding: 10, marginBottom: 10 },
  revealLabel: { color: '#0e6e5c', fontSize: 12, fontWeight: '600', marginBottom: 4 },
  rawKey: { fontFamily: 'monospace', fontSize: 12, color: '#0e6e5c', marginBottom: 6 },
  rowBtns: { flexDirection: 'row', alignItems: 'center' },
});
