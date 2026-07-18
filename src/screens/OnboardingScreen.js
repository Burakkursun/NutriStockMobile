import React, { useState } from 'react';
import {
  View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import {
  Text, TextInput, Button, Chip, ActivityIndicator, Card,
} from 'react-native-paper';
import { companyApi } from '../api/client';

// ─────────────────────────────────────────────────────────────────
// Sprint 15 — OnboardingScreen
//
// İlk açılışta (CompanyProfile yoksa) gösterilen mini form. Üç adım:
//   1) Firma adı
//   2) Sektör (preset alanları etkiler — Mekanik için SKT-default yok vb.)
//   3) (opsiyonel) Vergi no, telefon, adres, para birimi
//
// Kaydedildiğinde AuthContext.setProfile çağrılır → ana navigator açılır.
// ─────────────────────────────────────────────────────────────────

const INDUSTRIES = [
  { id: 'Mechanical', label: 'Mekanik / Hırdavat', icon: 'wrench' },
  { id: 'Food',       label: 'Gıda',               icon: 'silverware-fork-knife' },
  { id: 'Pharmacy',   label: 'Eczane / Sağlık',     icon: 'medical-bag' },
  { id: 'Retail',     label: 'Perakende',          icon: 'cart' },
  { id: 'General',    label: 'Diğer',              icon: 'briefcase' },
];

const CURRENCIES = ['TRY', 'USD', 'EUR', 'GBP'];

export default function OnboardingScreen({ onComplete }) {
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('Mechanical');
  const [taxNo, setTaxNo] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [currency, setCurrency] = useState('TRY');
  const [busy, setBusy] = useState(false);

  const canSubmit = name.trim().length >= 2 && !busy;

  async function save() {
    if (!canSubmit) return;
    setBusy(true);
    try {
      var res = await companyApi.put('/profile', {
        name: name.trim(),
        industry,
        taxNo:   taxNo.trim()   || null,
        phone:   phone.trim()   || null,
        email:   email.trim()   || null,
        address: address.trim() || null,
        currency,
      });
      if (res && res.data && res.data.success) {
        if (typeof onComplete === 'function') {
          onComplete(res.data.profile);
        }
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
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.brand}>
          <View style={styles.logoBubble}><Text style={styles.logoText}>NS</Text></View>
          <Text variant="headlineMedium" style={styles.title}>Hoş geldin 👋</Text>
          <Text style={styles.subtitle}>
            Firmanın bilgilerini girelim — saniyeler içinde tamam.
          </Text>
        </View>

        <Card style={styles.card}>
          <Card.Content>
            <Text style={styles.sectionLabel}>Firma Adı</Text>
            <TextInput
              mode="outlined"
              value={name}
              onChangeText={setName}
              placeholder="Örn. BURAK MEKANİK A.Ş."
              style={styles.input}
              disabled={busy}
              autoCapitalize="characters"
            />

            <Text style={styles.sectionLabel}>Sektör</Text>
            <View style={styles.chipRow}>
              {INDUSTRIES.map(function (i) {
                var sel = industry === i.id;
                return (
                  <Chip
                    key={i.id}
                    icon={i.icon}
                    selected={sel}
                    onPress={function () { setIndustry(i.id); }}
                    style={[styles.chip, sel && styles.chipSel]}
                    textStyle={sel ? styles.chipTextSel : null}
                    disabled={busy}
                  >
                    {i.label}
                  </Chip>
                );
              })}
            </View>

            <Text style={styles.sectionLabel}>Para Birimi</Text>
            <View style={styles.chipRow}>
              {CURRENCIES.map(function (c) {
                var sel = currency === c;
                return (
                  <Chip
                    key={c}
                    selected={sel}
                    onPress={function () { setCurrency(c); }}
                    style={[styles.chip, sel && styles.chipSel]}
                    textStyle={sel ? styles.chipTextSel : null}
                    disabled={busy}
                    compact
                  >
                    {c}
                  </Chip>
                );
              })}
            </View>

            <Text style={styles.sectionLabel}>Diğer (opsiyonel)</Text>
            <TextInput mode="outlined" value={taxNo}   onChangeText={setTaxNo}   label="Vergi No"   style={styles.input} disabled={busy} />
            <TextInput mode="outlined" value={phone}   onChangeText={setPhone}   label="Telefon"    style={styles.input} disabled={busy} />
            <TextInput mode="outlined" value={email}   onChangeText={setEmail}   label="E-posta"    style={styles.input} disabled={busy} autoCapitalize="none" />
            <TextInput mode="outlined" value={address} onChangeText={setAddress} label="Adres"      multiline numberOfLines={2} style={styles.input} disabled={busy} />
          </Card.Content>
        </Card>

        <Button
          mode="contained"
          icon="check"
          onPress={save}
          disabled={!canSubmit}
          loading={busy}
          style={styles.saveBtn}
        >
          Devam Et
        </Button>
        <Text style={styles.footer}>Bu bilgileri sonradan Ayarlar ekranından değiştirebilirsin.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#f5f5f7' },
  scroll: { padding: 16, paddingBottom: 40 },

  brand: { alignItems: 'center', marginVertical: 16 },
  logoBubble: {
    width: 64, height: 64, borderRadius: 16, backgroundColor: '#0e6e5c',
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  logoText: { color: 'white', fontSize: 22, fontWeight: '800' },
  title: { fontWeight: '700', color: '#1a1a1a' },
  subtitle: { color: '#666', marginTop: 4, textAlign: 'center', paddingHorizontal: 24 },

  card: { backgroundColor: 'white', borderRadius: 14 },
  sectionLabel: { fontWeight: '700', color: '#666', textTransform: 'uppercase', fontSize: 11, letterSpacing: 0.5, marginTop: 12, marginBottom: 6 },
  input: { backgroundColor: 'white', marginBottom: 6 },

  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { backgroundColor: '#f1f1f1' },
  chipSel: { backgroundColor: '#0e6e5c' },
  chipTextSel: { color: 'white' },

  saveBtn: { marginTop: 16, borderRadius: 10, paddingVertical: 4 },
  footer: { textAlign: 'center', color: '#888', fontSize: 11, marginTop: 14 },
});
