import React, { useState, useEffect, useCallback } from 'react';
import { StyleSheet, View, ScrollView, RefreshControl } from 'react-native';
import { Appbar, Card, Text, ActivityIndicator, Divider } from 'react-native-paper';
import { reportsApi, partiesApi } from '../api/client';

// Faz 4G — Finans/Muhasebe özeti. Web FinansPage'in mobil eşi.
// GET /Reports/finance (nakit akışı) + /Parties/balances (alacak/borç).
export default function FinansScreen({ navigation }) {
  const [summary, setSummary] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async function () {
    try {
      var f = await reportsApi.get('/finance');
      setSummary((f && f.data && f.data.summary) || null);
    } catch (e) {}
    try {
      var c = await partiesApi.get('/balances', { params: { partyType: 'Customer', pageSize: 500 } });
      setCustomers((c && c.data && c.data.items) || []);
    } catch (e) {}
    try {
      var s = await partiesApi.get('/balances', { params: { partyType: 'Supplier', pageSize: 500 } });
      setSuppliers((s && s.data && s.data.items) || []);
    } catch (e) {}
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(function () { load(); }, [load]);

  function tl(n) {
    var v = Number(n || 0);
    return '₺' + v.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  var receivable = customers.reduce(function (s, p) { return s + (p.balance || 0); }, 0);
  var payable = suppliers.reduce(function (s, p) { return s + (p.balance || 0); }, 0);
  var net = receivable - payable;
  var topC = customers.slice().sort(function (a, b) { return Math.abs(b.balance) - Math.abs(a.balance); }).slice(0, 5);
  var topS = suppliers.slice().sort(function (a, b) { return Math.abs(b.balance) - Math.abs(a.balance); }).slice(0, 5);

  function Stat(props) {
    return (
      <View style={styles.stat}>
        <Text style={styles.statL}>{props.label}</Text>
        <Text style={[styles.statN, props.color ? { color: props.color } : null]}>{props.value}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation.goBack(); }} />
        <Appbar.Content title="Finans" />
      </Appbar.Header>
      {loading ? (
        <View style={styles.center}><ActivityIndicator /></View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={function () { setRefreshing(true); load(); }} />}
        >
          <View style={styles.statRow}>
            <Stat label="Toplam Alacak" value={tl(receivable)} color="#0e6e5c" />
            <Stat label="Toplam Borç" value={tl(payable)} color="#cf3f34" />
          </View>
          <View style={styles.statRow}>
            <Stat label="Net Pozisyon" value={tl(net)} color={net >= 0 ? '#0e6e5c' : '#cf3f34'} />
            <Stat label="Bu Ay Net Nakit" value={tl(summary ? summary.netMonth : 0)} color={(summary && summary.netMonth >= 0) ? '#0e6e5c' : '#cf3f34'} />
          </View>
          <View style={styles.statRow}>
            <Stat label="Bu Ay Tahsilat" value={tl(summary ? summary.cashInMonth : 0)} />
            <Stat label="Bu Ay Tediye" value={tl(summary ? summary.cashOutMonth : 0)} />
          </View>

          <Card style={styles.card}>
            <Card.Content>
              <Text variant="titleSmall" style={styles.h}>En Yüksek Alacaklar (müşteri)</Text>
              <Divider style={styles.div} />
              {topC.length === 0 ? <Text style={styles.empty}>Kayıt yok.</Text> : topC.map(function (p) {
                return (
                  <View key={p.id} style={styles.li}>
                    <Text style={styles.liName}>{p.name}</Text>
                    <Text style={[styles.liVal, { color: p.balance >= 0 ? '#0e6e5c' : '#cf3f34' }]}>{tl(p.balance)}</Text>
                  </View>
                );
              })}
            </Card.Content>
          </Card>

          <Card style={styles.card}>
            <Card.Content>
              <Text variant="titleSmall" style={styles.h}>En Yüksek Borçlar (tedarikçi)</Text>
              <Divider style={styles.div} />
              {topS.length === 0 ? <Text style={styles.empty}>Kayıt yok.</Text> : topS.map(function (p) {
                return (
                  <View key={p.id} style={styles.li}>
                    <Text style={styles.liName}>{p.name}</Text>
                    <Text style={[styles.liVal, { color: p.balance >= 0 ? '#cf3f34' : '#0e6e5c' }]}>{tl(p.balance)}</Text>
                  </View>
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
  scroll: { padding: 10 },
  statRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  stat: { flex: 1, backgroundColor: 'white', borderRadius: 12, padding: 14, elevation: 1 },
  statL: { fontSize: 11, color: '#708078', textTransform: 'uppercase', fontWeight: '700', letterSpacing: 0.4 },
  statN: { fontSize: 19, fontWeight: '800', color: '#16241f', marginTop: 4 },
  card: { marginTop: 4, marginBottom: 10, backgroundColor: 'white' },
  h: { fontWeight: '700' },
  div: { marginVertical: 8 },
  li: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7 },
  liName: { color: '#16241f', flex: 1 },
  liVal: { fontWeight: '700' },
  empty: { color: '#999', fontStyle: 'italic', paddingVertical: 6 },
});
