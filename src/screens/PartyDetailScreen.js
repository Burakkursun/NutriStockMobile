import React, { useState, useEffect, useCallback } from 'react';
import {
  View, StyleSheet, FlatList, RefreshControl, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import {
  Appbar, Card, Text, ActivityIndicator, FAB, Portal, Modal,
  TextInput, Button, Chip, Divider, IconButton, Snackbar,
} from 'react-native-paper';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import { partiesApi } from '../api/client';

// ─────────────────────────────────────────────────────────────────
// Sprint 19 — PartyDetailScreen
//
// Tek bir cari (party) için ekstre ve ödeme girişi.
// Üst: bakiye hero kart (yeşil/kırmızı), alt: kronolojik ekstre kartları,
// FAB → ödeme ekleme modalı.
// ─────────────────────────────────────────────────────────────────

const KIND_STYLE = {
  Sale:       { label: 'Satış',       icon: '🟢', color: '#2e7d32' },
  PurchaseIn: { label: 'Alış',        icon: '🔵', color: '#1565c0' },
  Return:     { label: 'İade',        icon: '🟠', color: '#ef6c00' },
  Adjustment: { label: 'Sayım',       icon: '🟣', color: '#2a806c' },
  Incoming:   { label: 'Tahsilat',    icon: '⬇️', color: '#2e7d32' },
  Outgoing:   { label: 'Ödeme',       icon: '⬆️', color: '#d32f2f' },
};

const METHODS = [
  { id: 'Cash',  label: 'Nakit',     icon: 'cash' },
  { id: 'Bank',  label: 'Banka',     icon: 'bank' },
  { id: 'Card',  label: 'Kart',      icon: 'credit-card' },
  { id: 'Check', label: 'Çek',       icon: 'file-document' },
  { id: 'Other', label: 'Diğer',     icon: 'dots-horizontal' },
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

function formatMoney(v, withSign) {
  if (v == null || !Number.isFinite(Number(v))) return '₺0,00';
  var n = Number(v);
  var sign = '';
  if (withSign) sign = n < 0 ? '−' : (n > 0 ? '+' : '');
  return sign + '₺' + Math.abs(n).toLocaleString('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function PartyDetailScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const id = route.params && route.params.id;
  const initialName = route.params && route.params.name;

  const [ledger, setLedger] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [payModalVisible, setPayModalVisible] = useState(false);

  const fetchLedger = useCallback(async function (isRefresh) {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    try {
      var res = await partiesApi.get('/' + id + '/ledger', { params: { take: 100 } });
      if (res && res.data && res.data.success && res.data.ledger) {
        setLedger(res.data.ledger);
      } else {
        setError('Ekstre alınamadı.');
      }
    } catch (e) {
      setError((e && e.message) || 'Sunucu hatası.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useEffect(function () { fetchLedger(false); }, [fetchLedger]);
  useFocusEffect(useCallback(function () { fetchLedger(false); }, [fetchLedger]));

  const renderEntry = useCallback(function (info) {
    var e = info.item;
    var style = KIND_STYLE[e.subKind] || { label: e.subKind, icon: '•', color: '#666' };
    var isPos = Number(e.amount) > 0;
    return (
      <Card style={styles.entryCard}>
        <Card.Content>
          <View style={styles.entryHead}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.entryKind, { color: style.color }]}>
                {style.icon}  {style.label}
              </Text>
              {e.reference ? (
                <Text style={styles.entryRef} numberOfLines={1}>
                  #{e.reference}
                </Text>
              ) : null}
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[styles.entryAmount, isPos ? styles.amtPos : styles.amtNeg]}>
                {formatMoney(e.amount, true)}
              </Text>
              <Text style={styles.entryDate}>{formatDate(e.date)}</Text>
            </View>
          </View>
          {e.notes ? <Text style={styles.entryNotes} numberOfLines={2}>📝 {e.notes}</Text> : null}
          <View style={styles.runRow}>
            <Text style={styles.runLabel}>Bakiye</Text>
            <Text style={styles.runValue}>{formatMoney(e.runningBalance, false)}</Text>
          </View>
        </Card.Content>
      </Card>
    );
  }, []);

  if (loading && !ledger) {
    return (
      <View style={styles.container}>
        <Appbar.Header elevated>
          <Appbar.BackAction onPress={function () { navigation && navigation.goBack && navigation.goBack(); }} />
          <Appbar.Content title={initialName || 'Cari'} />
        </Appbar.Header>
        <View style={styles.center}><ActivityIndicator animating size="large" /></View>
      </View>
    );
  }

  if (!ledger) {
    return (
      <View style={styles.container}>
        <Appbar.Header elevated>
          <Appbar.BackAction onPress={function () { navigation && navigation.goBack && navigation.goBack(); }} />
          <Appbar.Content title={initialName || 'Cari'} />
        </Appbar.Header>
        <View style={styles.center}>
          <Text style={styles.errorText}>{error || 'Cari yüklenemedi.'}</Text>
        </View>
      </View>
    );
  }

  var bal = Number(ledger.balance || 0);
  var heroLabel = bal > 0 ? 'ALACAK' : (bal < 0 ? 'BORÇ' : 'NET');
  var heroStyle = bal > 0 ? styles.heroPos : (bal < 0 ? styles.heroNeg : styles.heroZero);

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation && navigation.goBack && navigation.goBack(); }} />
        <Appbar.Content title={ledger.partyName} subtitle={ledger.partyType} />
        <Appbar.Action icon="refresh" onPress={function () { fetchLedger(true); }} />
      </Appbar.Header>

      <FlatList
        data={ledger.entries || []}
        keyExtractor={function (e) { return e.kind + '-' + e.sourceId; }}
        renderItem={renderEntry}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={function () { fetchLedger(true); }} />}
        ListHeaderComponent={
          <View>
            <Card style={[styles.hero, heroStyle.heroBorder]}>
              <Card.Content>
                <Text style={styles.heroLabel}>{heroLabel}</Text>
                <Text style={[styles.heroValue, heroStyle.heroValue]}>
                  {formatMoney(bal, false)}
                </Text>
                <View style={styles.heroStats}>
                  <View style={styles.heroStatCol}>
                    <Text style={styles.statLabel}>Satış</Text>
                    <Text style={styles.statVal}>{formatMoney(ledger.totalSales)}</Text>
                  </View>
                  <View style={styles.heroStatCol}>
                    <Text style={styles.statLabel}>Alış</Text>
                    <Text style={styles.statVal}>{formatMoney(ledger.totalPurchases)}</Text>
                  </View>
                  <View style={styles.heroStatCol}>
                    <Text style={styles.statLabel}>Tahsilat</Text>
                    <Text style={styles.statVal}>{formatMoney(ledger.totalIncoming)}</Text>
                  </View>
                  <View style={styles.heroStatCol}>
                    <Text style={styles.statLabel}>Ödeme</Text>
                    <Text style={styles.statVal}>{formatMoney(ledger.totalOutgoing)}</Text>
                  </View>
                </View>
              </Card.Content>
            </Card>
            <Text style={styles.sectionLabel}>EKSTRE ({(ledger.entries || []).length})</Text>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={{ color: '#888' }}>Henüz hareket yok.</Text>
            <Text style={{ color: '#888', fontSize: 11, marginTop: 4 }}>
              Belge veya ödeme oluşturunca burada listelenir.
            </Text>
          </View>
        }
      />

      <FAB
        icon="cash-plus"
        label="Ödeme Ekle"
        style={styles.fab}
        onPress={function () { setPayModalVisible(true); }}
      />

      <PaymentSheet
        visible={payModalVisible}
        partyId={id}
        defaultDirection={ledger.partyType === 'Supplier' ? 'Outgoing' : 'Incoming'}
        onClose={function () { setPayModalVisible(false); }}
        onSaved={function () {
          setPayModalVisible(false);
          fetchLedger(true);
        }}
      />

      <Snackbar visible={!!error} onDismiss={function () { setError(''); }}>{error}</Snackbar>
    </View>
  );
}

// ─── Inline PaymentSheet modal ───
function PaymentSheet(props) {
  const [direction, setDirection] = useState(props.defaultDirection || 'Incoming');
  const [method, setMethod] = useState('Cash');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(function () {
    if (props.visible) {
      setDirection(props.defaultDirection || 'Incoming');
      setMethod('Cash');
      setAmount('');
      setReference('');
      setNotes('');
    }
  }, [props.visible, props.defaultDirection]);

  const parsedAmount = (function () {
    var n = Number(String(amount).replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? n : 0;
  })();
  const canSubmit = parsedAmount > 0 && !busy;

  async function save() {
    if (!canSubmit) return;
    setBusy(true);
    try {
      var res = await partiesApi.post('/' + props.partyId + '/payment', {
        partyId: props.partyId,
        direction: direction,
        method: method,
        amount: parsedAmount,
        reference: reference.trim() || null,
        notes: notes.trim() || null,
      });
      if (res && res.data && res.data.success) {
        props.onSaved && props.onSaved();
      } else {
        Alert.alert('Hata', (res && res.data && res.data.message) || 'Kaydedilemedi.');
      }
    } catch (e) {
      var msg = (e && e.response && e.response.data && e.response.data.message)
            || (e && e.message)
            || 'Sunucu hatası.';
      Alert.alert('Hata', msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Portal>
      <Modal visible={props.visible} onDismiss={props.onClose} contentContainerStyle={styles.modal}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Ödeme Hareketi</Text>
            <IconButton icon="close" onPress={props.onClose} disabled={busy} />
          </View>
          <Divider />

          <Text style={styles.modalLabel}>Yön</Text>
          <View style={styles.row}>
            <Button
              mode={direction === 'Incoming' ? 'contained' : 'outlined'}
              onPress={function () { setDirection('Incoming'); }}
              style={[styles.dirBtn, direction === 'Incoming' && styles.dirBtnIn]}
              icon="arrow-down-bold"
              disabled={busy}
            >
              Tahsilat
            </Button>
            <Button
              mode={direction === 'Outgoing' ? 'contained' : 'outlined'}
              onPress={function () { setDirection('Outgoing'); }}
              style={[styles.dirBtn, direction === 'Outgoing' && styles.dirBtnOut]}
              icon="arrow-up-bold"
              disabled={busy}
            >
              Ödeme
            </Button>
          </View>

          <Text style={styles.modalLabel}>Yöntem</Text>
          <View style={styles.methodRow}>
            {METHODS.map(function (m) {
              var sel = method === m.id;
              return (
                <Chip key={m.id} icon={m.icon} selected={sel}
                  onPress={function () { setMethod(m.id); }}
                  style={[styles.methodChip, sel && styles.methodChipSel]}
                  textStyle={sel ? styles.methodTextSel : null}
                  disabled={busy} compact
                >
                  {m.label}
                </Chip>
              );
            })}
          </View>

          <TextInput
            mode="outlined"
            label="Tutar ₺"
            value={amount}
            onChangeText={setAmount}
            keyboardType="numeric"
            style={styles.input}
            disabled={busy}
          />
          <TextInput
            mode="outlined"
            label="Referans (dekont no / fiş no)"
            value={reference}
            onChangeText={setReference}
            style={styles.input}
            disabled={busy}
            maxLength={64}
          />
          <TextInput
            mode="outlined"
            label="Not"
            value={notes}
            onChangeText={setNotes}
            style={styles.input}
            multiline
            numberOfLines={2}
            disabled={busy}
            maxLength={500}
          />

          <Button
            mode="contained"
            icon="content-save"
            onPress={save}
            loading={busy}
            disabled={!canSubmit}
            style={styles.saveBtn}
          >
            Kaydet
          </Button>
        </KeyboardAvoidingView>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f4f4' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  errorText: { color: '#d32f2f', textAlign: 'center' },

  listContent: { padding: 12, paddingBottom: 100 },

  hero: { backgroundColor: 'white', borderLeftWidth: 5, marginBottom: 12 },
  heroPos: { heroBorder: { borderLeftColor: '#2e7d32' }, heroValue: { color: '#2e7d32' } },
  heroNeg: { heroBorder: { borderLeftColor: '#d32f2f' }, heroValue: { color: '#d32f2f' } },
  heroZero: { heroBorder: { borderLeftColor: '#666' },    heroValue: { color: '#1a1a1a' } },
  heroLabel: { fontSize: 11, color: '#888', textTransform: 'uppercase', letterSpacing: 0.5 },
  heroValue: { fontSize: 30, fontWeight: '800' },
  heroStats: { flexDirection: 'row', marginTop: 8, gap: 12 },
  heroStatCol: { flex: 1 },
  statLabel: { fontSize: 10, color: '#888', textTransform: 'uppercase' },
  statVal: { fontSize: 12, color: '#333', fontWeight: '700', marginTop: 1 },

  sectionLabel: { color: '#666', fontWeight: '700', textTransform: 'uppercase', fontSize: 11, letterSpacing: 0.5, marginVertical: 6, marginLeft: 2 },

  entryCard: { marginBottom: 8, backgroundColor: 'white' },
  entryHead: { flexDirection: 'row', alignItems: 'flex-start' },
  entryKind: { fontWeight: '700', fontSize: 13 },
  entryRef: { color: '#888', fontSize: 11, marginTop: 2 },
  entryAmount: { fontSize: 16, fontWeight: '800' },
  amtPos: { color: '#2e7d32' },
  amtNeg: { color: '#d32f2f' },
  entryDate: { color: '#888', fontSize: 11, marginTop: 2 },
  entryNotes: { marginTop: 4, color: '#666', fontStyle: 'italic', fontSize: 11 },
  runRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, paddingTop: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#eee' },
  runLabel: { color: '#888', fontSize: 11 },
  runValue: { color: '#0b584a', fontSize: 12, fontWeight: '700' },

  empty: { alignItems: 'center', paddingVertical: 40 },

  fab: {
    position: 'absolute', right: 16, bottom: 16,
    backgroundColor: '#0e6e5c',
  },

  modal: { backgroundColor: 'white', margin: 12, borderRadius: 14, padding: 14, maxHeight: '92%' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontWeight: '700', fontSize: 16 },
  modalLabel: { fontSize: 11, color: '#666', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 12, marginBottom: 6 },

  row: { flexDirection: 'row', gap: 8 },
  dirBtn: { flex: 1, borderRadius: 10 },
  dirBtnIn:  { backgroundColor: '#2e7d32' },
  dirBtnOut: { backgroundColor: '#d32f2f' },

  methodRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  methodChip: { backgroundColor: '#f1f1f1' },
  methodChipSel: { backgroundColor: '#0e6e5c' },
  methodTextSel: { color: 'white' },

  input: { backgroundColor: 'white', marginTop: 8 },
  saveBtn: { marginTop: 14, borderRadius: 10, paddingVertical: 4 },
});
