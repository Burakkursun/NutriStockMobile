import React, { useState, useEffect } from 'react';
import {
  View, StyleSheet, ScrollView, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import {
  Appbar, Card, Text, TextInput, Button, Chip, Divider, List,
  ActivityIndicator, Snackbar,
} from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../auth/AuthContext';
import { usePermissions, ROLE_LABELS } from '../auth/permissions';
import { companyApi } from '../api/client';
import { registerForPush, sendTestNotification } from '../utils/push';

// ─────────────────────────────────────────────────────────────────
// Sprint 15 — SettingsScreen
//
// Üç ana bölüm:
//   1) Kullanıcı kartı — adı / rol / kullanıcı adı (read-only)
//   2) Firma profili — düzenlenebilir (Onboarding'in tam karşılığı)
//   3) Sistem — Hakkında, çıkış
// ─────────────────────────────────────────────────────────────────

const INDUSTRIES = [
  { id: 'Mechanical', label: 'Mekanik' },
  { id: 'Food',       label: 'Gıda' },
  { id: 'Pharmacy',   label: 'Eczane' },
  { id: 'Retail',     label: 'Perakende' },
  { id: 'General',    label: 'Diğer' },
];
const CURRENCIES = ['TRY', 'USD', 'EUR', 'GBP'];

export default function SettingsScreen() {
  const navigation = useNavigation();
  const { user, logout, companyProfile, setCompanyProfile, refreshProfile } = useAuth();
  // Faz 1: firma profili yalnız Yönetici+ tarafından düzenlenir;
  // kullanıcı yönetimi girişi yalnız Admin'e görünür.
  const { isAdmin, canManage, roleLabel } = usePermissions();

  const [name, setName]         = useState((companyProfile && companyProfile.name)     || '');
  const [industry, setIndustry] = useState((companyProfile && companyProfile.industry) || 'General');
  const [taxNo, setTaxNo]       = useState((companyProfile && companyProfile.taxNo)    || '');
  const [phone, setPhone]       = useState((companyProfile && companyProfile.phone)    || '');
  const [email, setEmail]       = useState((companyProfile && companyProfile.email)    || '');
  const [address, setAddress]   = useState((companyProfile && companyProfile.address)  || '');
  const [currency, setCurrency] = useState((companyProfile && companyProfile.currency) || 'TRY');

  const [busy, setBusy] = useState(false);
  const [snack, setSnack] = useState('');

  // ─── Sprint 20: notification state ───
  const [pushBusy, setPushBusy] = useState(false);
  const [pushStatus, setPushStatus] = useState(''); // '' / 'registered' / 'denied' / 'unsupported'

  async function refreshPushPermission() {
    setPushBusy(true);
    var r = await registerForPush();
    setPushStatus(r.ok ? 'registered' : (r.reason || ''));
    setPushBusy(false);
    if (r.ok) setSnack('Bildirim izni etkin.');
    else if (r.reason === 'permission-denied') {
      Alert.alert('İzin Yok', 'Telefon ayarlarından NutriStock için bildirim iznini açabilirsin.');
    } else if (r.reason === 'not-physical-device') {
      Alert.alert('Bilgi', 'Bildirimler emülatörde çalışmaz, gerçek cihazda dene.');
    }
  }

  async function testPush() {
    setPushBusy(true);
    var r = await sendTestNotification();
    setPushBusy(false);
    if (r.ok) {
      setSnack('Test gönderildi (sayı: ' + (r.sent || 0) + '). Telefonun bildirim ekranını kontrol et.');
    } else {
      Alert.alert('Hata', r.reason || 'Bildirim gönderilemedi.');
    }
  }

  useEffect(function () {
    if (companyProfile && typeof companyProfile === 'object') {
      setName(companyProfile.name || '');
      setIndustry(companyProfile.industry || 'General');
      setTaxNo(companyProfile.taxNo || '');
      setPhone(companyProfile.phone || '');
      setEmail(companyProfile.email || '');
      setAddress(companyProfile.address || '');
      setCurrency(companyProfile.currency || 'TRY');
    }
  }, [companyProfile]);

  async function saveProfile() {
    if (name.trim().length < 2) {
      Alert.alert('Hata', 'Firma adı en az 2 karakter olmalı.');
      return;
    }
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
        setCompanyProfile(res.data.profile);
        setSnack('Profil güncellendi.');
      } else {
        Alert.alert('Hata', (res && res.data && res.data.message) || 'Kaydedilemedi.');
      }
    } catch (e) {
      Alert.alert('Hata', (e && e.message) || 'Sunucu hatası.');
    } finally {
      setBusy(false);
    }
  }

  function confirmLogout() {
    Alert.alert(
      'Çıkış',
      'Oturumu kapatmak istediğine emin misin? Beni hatırla tercihi sıfırlanır.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Çıkış', style: 'destructive', onPress: function () { logout(); } },
      ]
    );
  }

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation && navigation.goBack && navigation.goBack(); }} />
        <Appbar.Content title="Ayarlar" />
      </Appbar.Header>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

          {/* 1. Kullanıcı kartı */}
          <Card style={styles.card}>
            <Card.Content>
              <Text style={styles.sectionLabel}>Kullanıcı</Text>
              <List.Item
                title={user ? (user.fullName || user.username) : '—'}
                description={user ? (roleLabel + (user.username ? ' · @' + user.username : '')) : ''}
                left={function (props) { return <List.Icon {...props} icon="account-circle" />; }}
              />
              <Divider />
              {/* Faz 0 — kendi parolasını değiştirme */}
              <List.Item
                title="Parola Değiştir"
                description="Mevcut parolanla doğrulayıp yenisini belirle"
                left={function (props) { return <List.Icon {...props} icon="lock-reset" />; }}
                onPress={function () { navigation.navigate('ChangePassword'); }}
              />
              {/* Faz 1 — kullanıcı yönetimi (yalnız Admin) */}
              {isAdmin && (
                <List.Item
                  title="Kullanıcı Yönetimi"
                  description="Hesap aç, rol ata, pasifleştir, parola resetle"
                  left={function (props) { return <List.Icon {...props} icon="account-group" />; }}
                  onPress={function () { navigation.navigate('UserManagement'); }}
                />
              )}
              {/* Faz 1 (Sprint 1D) — denetim izi (yalnız Admin) */}
              {isAdmin && (
                <List.Item
                  title="Denetim İzi"
                  description="Kim, ne zaman, nereden, ne yaptı"
                  left={function (props) { return <List.Icon {...props} icon="shield-search" />; }}
                  onPress={function () { navigation.navigate('AuditLog'); }}
                />
              )}
              {/* Faz 4E — Open API + Webhook (yalnız Admin) */}
              {isAdmin && (
                <List.Item
                  title="Entegrasyon"
                  description="API anahtarları ve Webhook'lar (dış sistem)"
                  left={function (props) { return <List.Icon {...props} icon="api" />; }}
                  onPress={function () { navigation.navigate('Entegrasyon'); }}
                />
              )}
              {/* Faz 4G — Finans/Muhasebe */}
              <List.Item
                title="Finans"
                description="Nakit akışı, alacak/borç, cari pozisyon"
                left={function (props) { return <List.Icon {...props} icon="finance" />; }}
                onPress={function () { navigation.navigate('Finans'); }}
              />
              {/* Faz 4F — Parti/SKT raporu */}
              <List.Item
                title="Parti / SKT Raporu"
                description="Lot ve son kullanma takibi (FEFO)"
                left={function (props) { return <List.Icon {...props} icon="calendar-alert" />; }}
                onPress={function () { navigation.navigate('SktRapor'); }}
              />
              {/* Faz 1 (Sprint 1B) — çoklu depo */}
              <List.Item
                title="Depo Yönetimi"
                description="Depolar, raflar ve depolar arası transfer"
                left={function (props) { return <List.Icon {...props} icon="warehouse" />; }}
                onPress={function () { navigation.navigate('Warehouses'); }}
              />
              {/* Faz 1 (Sprint 1C) — kategori yönetimi */}
              <List.Item
                title="Kategori Yönetimi"
                description="Kategorileri listele, yeniden adlandır, birleştir"
                left={function (props) { return <List.Icon {...props} icon="tag-multiple" />; }}
                onPress={function () { navigation.navigate('Categories'); }}
              />
            </Card.Content>
          </Card>

          {/* 2. Firma */}
          <Card style={styles.card}>
            <Card.Content>
              <Text style={styles.sectionLabel}>Firma Profili</Text>

              <TextInput mode="outlined" label="Firma adı" value={name} onChangeText={setName} style={styles.input} disabled={busy || !canManage} />

              <Text style={styles.miniLabel}>Sektör</Text>
              <View style={styles.chipRow}>
                {INDUSTRIES.map(function (i) {
                  var sel = industry === i.id;
                  return (
                    <Chip key={i.id} selected={sel}
                      onPress={function () { setIndustry(i.id); }}
                      style={[styles.chip, sel && styles.chipSel]}
                      textStyle={sel ? styles.chipTextSel : null}
                      disabled={busy || !canManage} compact
                    >
                      {i.label}
                    </Chip>
                  );
                })}
              </View>

              <Text style={styles.miniLabel}>Para Birimi</Text>
              <View style={styles.chipRow}>
                {CURRENCIES.map(function (c) {
                  var sel = currency === c;
                  return (
                    <Chip key={c} selected={sel}
                      onPress={function () { setCurrency(c); }}
                      style={[styles.chip, sel && styles.chipSel]}
                      textStyle={sel ? styles.chipTextSel : null}
                      disabled={busy || !canManage} compact
                    >
                      {c}
                    </Chip>
                  );
                })}
              </View>

              <TextInput mode="outlined" label="Vergi No" value={taxNo}   onChangeText={setTaxNo}   style={styles.input} disabled={busy || !canManage} />
              <TextInput mode="outlined" label="Telefon"  value={phone}   onChangeText={setPhone}   style={styles.input} disabled={busy || !canManage} />
              <TextInput mode="outlined" label="E-posta"  value={email}   onChangeText={setEmail}   style={styles.input} disabled={busy || !canManage} autoCapitalize="none" />
              <TextInput mode="outlined" label="Adres"    value={address} onChangeText={setAddress} multiline numberOfLines={2} style={styles.input} disabled={busy || !canManage} />

              {canManage ? (
                <Button mode="contained" icon="content-save" onPress={saveProfile} loading={busy} disabled={busy} style={styles.saveBtn}>
                  Kaydet
                </Button>
              ) : (
                <Text style={styles.readOnlyNote}>
                  Firma profilini yalnız Yönetici ve Admin düzenleyebilir.
                </Text>
              )}
            </Card.Content>
          </Card>

          {/* 3. Bildirimler */}
          <Card style={styles.card}>
            <Card.Content>
              <Text style={styles.sectionLabel}>Bildirimler</Text>
              <List.Item
                title="Push Bildirimleri"
                description={
                  pushStatus === 'registered' ? 'İzin verildi · cihaz kayıtlı' :
                  pushStatus === 'permission-denied' ? 'İzin reddedildi — telefon ayarlarından aç' :
                  pushStatus === 'not-physical-device' ? 'Emülatörde desteklenmez' :
                  'Düşük stok, yakın SKT ve test bildirimleri için.'
                }
                left={function (props) { return <List.Icon {...props} icon="bell-outline" />; }}
              />
              <View style={styles.notifBtnRow}>
                <Button
                  mode="outlined"
                  icon="bell-ring"
                  onPress={refreshPushPermission}
                  loading={pushBusy}
                  disabled={pushBusy}
                  style={styles.notifBtn}
                >
                  İzin Yenile
                </Button>
                <Button
                  mode="contained"
                  icon="send"
                  onPress={testPush}
                  loading={pushBusy}
                  disabled={pushBusy}
                  style={styles.notifBtn}
                >
                  Test Gönder
                </Button>
              </View>
            </Card.Content>
          </Card>

          {/* 4. Sistem */}
          <Card style={styles.card}>
            <Card.Content>
              <Text style={styles.sectionLabel}>Sistem</Text>
              <List.Item
                title="NutriStock"
                description="v1.0 · Endüstriyel Stok Yönetimi"
                left={function (props) { return <List.Icon {...props} icon="information-outline" />; }}
              />
              <Divider />
              <List.Item
                title="Çıkış Yap"
                description="Beni hatırla tercihi sıfırlanır"
                left={function (props) { return <List.Icon {...props} icon="logout" color="#d32f2f" />; }}
                onPress={confirmLogout}
              />
            </Card.Content>
          </Card>

        </ScrollView>
      </KeyboardAvoidingView>

      <Snackbar visible={!!snack} onDismiss={function () { setSnack(''); }} duration={1500}>
        {snack}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f7' },
  scroll: { padding: 12, paddingBottom: 40 },

  card: { backgroundColor: 'white', borderRadius: 12, marginBottom: 12 },

  sectionLabel: { color: '#666', fontWeight: '700', textTransform: 'uppercase', fontSize: 11, letterSpacing: 0.5, marginBottom: 6 },
  miniLabel: { color: '#888', fontSize: 11, marginTop: 8, marginBottom: 4 },

  input: { marginTop: 6, backgroundColor: 'white' },

  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { backgroundColor: '#f1f1f1' },
  chipSel: { backgroundColor: '#0e6e5c' },
  chipTextSel: { color: 'white' },

  saveBtn: { marginTop: 14, borderRadius: 10, paddingVertical: 4 },
  readOnlyNote: { marginTop: 12, color: '#888', fontSize: 12, fontStyle: 'italic' },

  notifBtnRow: { flexDirection: 'row', gap: 8, marginTop: 6, marginHorizontal: 12 },
  notifBtn: { flex: 1, borderRadius: 10 },
});
