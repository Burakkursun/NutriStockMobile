import React, { useState, useEffect, useCallback } from 'react';
import { StyleSheet, View, FlatList } from 'react-native';
import { Appbar, Card, Text, ActivityIndicator, Searchbar, SegmentedButtons } from 'react-native-paper';
import { reportsApi } from '../api/client';

// Faz 4G — Parti / SKT (FEFO) raporu. Web SktRaporuPage'in mobil eşi.
// GET /Reports/expiry — GS1-128 lot verisini en yakın SKT önce listeler.
export default function SktRaporScreen({ navigation }) {
  const [rows, setRows] = useState([]);
  const [within, setWithin] = useState('30');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async function () {
    setLoading(true);
    try {
      var params = {};
      if (within) params.withinDays = within;
      if (search.trim()) params.search = search.trim();
      var r = await reportsApi.get('/expiry', { params: params });
      setRows((r && r.data && r.data.rows) || []);
    } catch (e) { setRows([]); }
    setLoading(false);
  }, [within, search]);

  useEffect(function () { var t = setTimeout(load, 300); return function () { clearTimeout(t); }; }, [load]);

  function fmt(iso) { try { return new Date(iso).toLocaleDateString('tr-TR'); } catch (e) { return '—'; } }
  function tone(d) { return d < 0 ? '#cf3f34' : d <= 7 ? '#c07d12' : '#45564f'; }

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation.goBack(); }} />
        <Appbar.Content title="Parti / SKT Raporu" />
      </Appbar.Header>
      <Searchbar placeholder="Ürün, barkod veya lot" value={search} onChangeText={setSearch} style={styles.search} />
      <SegmentedButtons
        value={within}
        onValueChange={setWithin}
        buttons={[{ value: '7', label: '7g' }, { value: '30', label: '30g' }, { value: '90', label: '90g' }, { value: '', label: 'Tümü' }]}
        style={styles.seg}
      />
      {loading ? (
        <View style={styles.center}><ActivityIndicator /></View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={function (_, i) { return String(i); }}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={styles.empty}>Kayıt yok.</Text>}
          renderItem={function (o) {
            var r = o.item;
            return (
              <Card style={styles.card}>
                <Card.Content>
                  <Text variant="titleSmall" style={styles.name}>{r.productName}</Text>
                  <Text style={styles.meta}>{r.barcode}{r.lotNumber ? '  ·  Lot: ' + r.lotNumber : ''}</Text>
                  <View style={styles.row}>
                    <Text style={styles.loc}>{r.warehouseName} / {r.shelfCode}</Text>
                    <Text style={styles.qty}>{r.quantity} {r.unit}</Text>
                  </View>
                  <View style={styles.row}>
                    <Text style={styles.skt}>SKT: {fmt(r.expirationDate)}</Text>
                    <Text style={[styles.days, { color: tone(r.daysToExpiry) }]}>
                      {r.daysToExpiry < 0 ? (-r.daysToExpiry) + ' gün geçti' : r.daysToExpiry + ' gün'}
                    </Text>
                  </View>
                </Card.Content>
              </Card>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f4f4' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  search: { margin: 10, marginBottom: 6 },
  seg: { marginHorizontal: 10, marginBottom: 6 },
  list: { padding: 10, paddingTop: 4 },
  card: { marginBottom: 8, backgroundColor: 'white' },
  name: { fontWeight: '700' },
  meta: { color: '#708078', fontSize: 12, marginTop: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  loc: { color: '#45564f', fontSize: 13 },
  qty: { fontWeight: '700', color: '#16241f' },
  skt: { color: '#45564f', fontSize: 13 },
  days: { fontWeight: '700', fontSize: 13 },
  empty: { textAlign: 'center', color: '#999', marginTop: 30, fontStyle: 'italic' },
});
