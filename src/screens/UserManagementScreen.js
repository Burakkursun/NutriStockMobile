import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, FlatList, RefreshControl, Alert } from 'react-native';
import {
  Appbar, Card, Text, TextInput, Button, Chip, Divider, List,
  ActivityIndicator, Snackbar, Portal, Dialog, Menu, FAB, HelperText,
} from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../auth/AuthContext';
import { ROLE_LABELS } from '../auth/permissions';
import { usersApi, authApi } from '../api/client';

// ─────────────────────────────────────────────────────────────────
// Faz 1 (Sprint 1A) — UserManagementScreen (yalnız Admin görür).
//
// Superadmin panelinin mobil çekirdeği:
//   • Hesap listesi — rol çipi, aktif/pasif, son giriş
//   • Yeni kullanıcı (FAB) — kullanıcı adı / ad soyad / rol / geçici parola
//   • Satır menüsü — rol değiştir, pasifleştir/aktifleştir, parola resetle
//
// Kendi hesabına dokunma girişimlerini backend zaten reddediyor
// (öz-kilitleme korumaları); arayüz de aynı kuralı uygular ki kullanıcı
// hata mesajıyla karşılaşmadan anlasın.
// ─────────────────────────────────────────────────────────────────

const ROLES = ['Admin', 'Manager', 'Staff', 'Viewer'];

const ROLE_COLORS = {
  Admin:   { bg: '#d5e9e3', fg: '#0b584a' },
  Manager: { bg: '#e3f2fd', fg: '#1565c0' },
  Staff:   { bg: '#e8f5e9', fg: '#2e7d32' },
  Viewer:  { bg: '#eceff1', fg: '#546e7a' },
};

function formatLastLogin(iso) {
  if (!iso) return 'Hiç giriş yapmadı';
  try {
    var d = new Date(iso);
    var now = new Date();
    var mins = Math.floor((now - d) / 60000);
    if (mins < 1) return 'Az önce';
    if (mins < 60) return mins + ' dk önce';
    var hours = Math.floor(mins / 60);
    if (hours < 24) return hours + ' saat önce';
    var days = Math.floor(hours / 24);
    if (days < 30) return days + ' gün önce';
    return d.toLocaleDateString('tr-TR');
  } catch (e) {
    return '—';
  }
}

export default function UserManagementScreen() {
  const navigation = useNavigation();
  const { user: me } = useAuth();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [snack, setSnack] = useState('');
  const [busy, setBusy] = useState(false);

  // Satır menüsü: hangi kullanıcının menüsü açık?
  const [menuFor, setMenuFor] = useState(null);

  // Yeni kullanıcı dialogu
  const [createOpen, setCreateOpen] = useState(false);
  const [cUsername, setCUsername] = useState('');
  const [cFullName, setCFullName] = useState('');
  const [cRole, setCRole] = useState('Staff');
  const [cPassword, setCPassword] = useState('');

  // Parola reset dialogu
  const [resetFor, setResetFor] = useState(null); // user obj | null
  const [resetPw, setResetPw] = useState('');

  const load = useCallback(async function () {
    try {
      var res = await usersApi.get('/');
      if (res && res.data && res.data.success) {
        setUsers(res.data.users || []);
      }
    } catch (e) {
      var status = e && e.response && e.response.status;
      if (status === 403) {
        Alert.alert('Yetki Yok', 'Bu ekran yalnız Admin hesaplarına açıktır.');
        navigation.goBack();
      } else {
        setSnack('Liste yüklenemedi: ' + ((e && e.message) || 'bağlantı hatası'));
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [navigation]);

  useEffect(function () { load(); }, [load]);

  function onRefresh() {
    setRefreshing(true);
    load();
  }

  // ─── Yeni kullanıcı ───────────────────────────────────────────────
  async function createUser() {
    if (cUsername.trim().length < 3) { setSnack('Kullanıcı adı en az 3 karakter.'); return; }
    if (cPassword.length < 8) { setSnack('Geçici parola en az 8 karakter.'); return; }
    setBusy(true);
    try {
      var res = await authApi.post('/register', {
        username: cUsername.trim(),
        password: cPassword,
        fullName: cFullName.trim() || cUsername.trim(),
        role: cRole,
      });
      if (res && res.data && res.data.success) {
        setSnack('Kullanıcı oluşturuldu: @' + cUsername.trim());
        setCreateOpen(false);
        setCUsername(''); setCFullName(''); setCPassword(''); setCRole('Staff');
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

  // ─── Rol değiştir / aktif-pasif ───────────────────────────────────
  async function updateUser(target, patch, successMsg) {
    setBusy(true);
    try {
      var res = await usersApi.put('/' + target.id, patch);
      if (res && res.data && res.data.success) {
        setSnack(successMsg);
        load();
      } else {
        setSnack((res && res.data && res.data.message) || 'Güncellenemedi.');
      }
    } catch (e) {
      setSnack((e && e.response && e.response.data && e.response.data.message) || 'Sunucu hatası.');
    } finally {
      setBusy(false);
      setMenuFor(null);
    }
  }

  function confirmToggleActive(target) {
    setMenuFor(null);
    var deactivating = target.isActive;
    Alert.alert(
      deactivating ? 'Pasifleştir' : 'Aktifleştir',
      deactivating
        ? '@' + target.username + ' hesabı kilitlenecek ve tüm oturumları kapanacak. Emin misin?'
        : '@' + target.username + ' yeniden giriş yapabilecek. Emin misin?',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: deactivating ? 'Pasifleştir' : 'Aktifleştir',
          style: deactivating ? 'destructive' : 'default',
          onPress: function () {
            updateUser(target, { isActive: !target.isActive },
              deactivating ? 'Hesap pasifleştirildi.' : 'Hesap aktifleştirildi.');
          },
        },
      ]
    );
  }

  // ─── Parola reset ─────────────────────────────────────────────────
  async function resetPassword() {
    if (!resetFor) return;
    if (resetPw.length < 8) { setSnack('Geçici parola en az 8 karakter.'); return; }
    setBusy(true);
    try {
      var res = await usersApi.post('/' + resetFor.id + '/reset-password', { newPassword: resetPw });
      if (res && res.data && res.data.success) {
        setSnack('Geçici parola atandı — ilk girişte değişim zorunlu.');
        setResetFor(null);
        setResetPw('');
        load();
      } else {
        setSnack((res && res.data && res.data.message) || 'Resetlenemedi.');
      }
    } catch (e) {
      setSnack((e && e.response && e.response.data && e.response.data.message) || 'Sunucu hatası.');
    } finally {
      setBusy(false);
    }
  }

  function renderUser({ item }) {
    var isSelf = me && me.id === item.id;
    var colors = ROLE_COLORS[item.role] || ROLE_COLORS.Viewer;

    return (
      <Card style={[styles.userCard, !item.isActive && styles.userCardInactive]}>
        <View style={styles.userRow}>
          <View style={styles.userInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.fullName}>{item.fullName || item.username}</Text>
              {isSelf && <Text style={styles.selfTag}> (sen)</Text>}
            </View>
            <Text style={styles.username}>@{item.username}</Text>
            <View style={styles.chipRow}>
              <Chip compact style={[styles.roleChip, { backgroundColor: colors.bg }]}
                textStyle={[styles.roleChipText, { color: colors.fg }]}>
                {ROLE_LABELS[item.role] || item.role}
              </Chip>
              {!item.isActive && (
                <Chip compact style={styles.inactiveChip} textStyle={styles.inactiveChipText}>
                  Pasif
                </Chip>
              )}
              {item.mustChangePassword && (
                <Chip compact style={styles.pwChip} textStyle={styles.pwChipText}>
                  Parola değişimi bekliyor
                </Chip>
              )}
            </View>
            <Text style={styles.lastLogin}>Son giriş: {formatLastLogin(item.lastLoginAtUtc)}</Text>
          </View>

          {!isSelf && (
            <Menu
              visible={menuFor === item.id}
              onDismiss={function () { setMenuFor(null); }}
              anchor={
                <Button icon="dots-vertical" compact onPress={function () { setMenuFor(item.id); }}>
                  {''}
                </Button>
              }
            >
              <Menu.Item title="Rol Değiştir" leadingIcon="account-convert" disabled />
              {ROLES.map(function (r) {
                return (
                  <Menu.Item
                    key={r}
                    title={'  → ' + (ROLE_LABELS[r] || r)}
                    disabled={busy || item.role === r}
                    onPress={function () {
                      updateUser(item, { role: r }, 'Rol güncellendi: ' + (ROLE_LABELS[r] || r));
                    }}
                  />
                );
              })}
              <Divider />
              <Menu.Item
                title={item.isActive ? 'Pasifleştir' : 'Aktifleştir'}
                leadingIcon={item.isActive ? 'account-off' : 'account-check'}
                disabled={busy}
                onPress={function () { confirmToggleActive(item); }}
              />
              <Menu.Item
                title="Parola Resetle"
                leadingIcon="lock-reset"
                disabled={busy}
                onPress={function () { setMenuFor(null); setResetFor(item); }}
              />
            </Menu>
          )}
        </View>
      </Card>
    );
  }

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={function () { navigation.goBack(); }} />
        <Appbar.Content title="Kullanıcı Yönetimi" />
        <Appbar.Action icon="refresh" onPress={load} />
      </Appbar.Header>

      {loading ? (
        <View style={styles.center}><ActivityIndicator /></View>
      ) : (
        <FlatList
          data={users}
          keyExtractor={function (u) { return u.id; }}
          renderItem={renderUser}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <Text style={styles.empty}>Henüz kullanıcı yok.</Text>
          }
        />
      )}

      <FAB
        icon="account-plus"
        label="Yeni Kullanıcı"
        style={styles.fab}
        onPress={function () { setCreateOpen(true); }}
      />

      {/* ── Yeni kullanıcı dialogu ── */}
      <Portal>
        <Dialog visible={createOpen} onDismiss={function () { setCreateOpen(false); }}>
          <Dialog.Title>Yeni Kullanıcı</Dialog.Title>
          <Dialog.Content>
            <TextInput mode="outlined" label="Kullanıcı adı" value={cUsername}
              onChangeText={setCUsername} autoCapitalize="none" style={styles.input} disabled={busy} />
            <TextInput mode="outlined" label="Ad Soyad" value={cFullName}
              onChangeText={setCFullName} style={styles.input} disabled={busy} />
            <Text style={styles.miniLabel}>Rol</Text>
            <View style={styles.roleSelectRow}>
              {ROLES.map(function (r) {
                var sel = cRole === r;
                return (
                  <Chip key={r} compact selected={sel}
                    onPress={function () { setCRole(r); }}
                    style={[styles.selChip, sel && styles.selChipOn]}
                    textStyle={sel ? styles.selChipTextOn : null}
                    disabled={busy}>
                    {ROLE_LABELS[r]}
                  </Chip>
                );
              })}
            </View>
            <TextInput mode="outlined" label="Geçici parola" value={cPassword}
              onChangeText={setCPassword} autoCapitalize="none" style={styles.input} disabled={busy} />
            <HelperText type="info" visible={true}>
              En az 8 karakter. Kullanıcı ilk girişte kendi parolasını belirleyecek
              (parola resetiyle aynı zorunlu akış).
            </HelperText>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={function () { setCreateOpen(false); }} disabled={busy}>Vazgeç</Button>
            <Button mode="contained" onPress={createUser} loading={busy} disabled={busy}>Oluştur</Button>
          </Dialog.Actions>
        </Dialog>

        {/* ── Parola reset dialogu ── */}
        <Dialog visible={!!resetFor} onDismiss={function () { setResetFor(null); setResetPw(''); }}>
          <Dialog.Title>Parola Resetle</Dialog.Title>
          <Dialog.Content>
            <Text style={styles.resetInfo}>
              {resetFor ? '@' + resetFor.username + ' için geçici parola belirle. Tüm oturumları kapanır ve ilk girişte parolasını değiştirmek zorunda kalır.' : ''}
            </Text>
            <TextInput mode="outlined" label="Geçici parola" value={resetPw}
              onChangeText={setResetPw} autoCapitalize="none" style={styles.input} disabled={busy} />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={function () { setResetFor(null); setResetPw(''); }} disabled={busy}>Vazgeç</Button>
            <Button mode="contained" onPress={resetPassword} loading={busy} disabled={busy}>Resetle</Button>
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
  empty: { textAlign: 'center', color: '#888', marginTop: 40 },

  userCard: { backgroundColor: 'white', borderRadius: 12, marginBottom: 10 },
  userCardInactive: { opacity: 0.6 },
  userRow: { flexDirection: 'row', alignItems: 'flex-start', padding: 14 },
  userInfo: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'baseline' },
  fullName: { fontSize: 16, fontWeight: '700', color: '#1a1a1a' },
  selfTag: { fontSize: 12, color: '#0e6e5c', fontWeight: '600' },
  username: { fontSize: 13, color: '#777', marginTop: 1 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  roleChip: { height: 28 },
  roleChipText: { fontSize: 12, fontWeight: '700' },
  inactiveChip: { backgroundColor: '#fdecea', height: 28 },
  inactiveChipText: { fontSize: 12, color: '#b3261e', fontWeight: '700' },
  pwChip: { backgroundColor: '#fff8e1', height: 28 },
  pwChipText: { fontSize: 11, color: '#8a5a00', fontWeight: '600' },
  lastLogin: { fontSize: 12, color: '#999', marginTop: 6 },

  fab: { position: 'absolute', right: 16, bottom: 24, backgroundColor: '#0e6e5c' },

  input: { marginTop: 8, backgroundColor: 'white' },
  miniLabel: { color: '#888', fontSize: 11, marginTop: 10, marginBottom: 4 },
  roleSelectRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  selChip: { backgroundColor: '#f1f1f1' },
  selChipOn: { backgroundColor: '#0e6e5c' },
  selChipTextOn: { color: 'white' },
  resetInfo: { fontSize: 13, color: '#555', marginBottom: 4, lineHeight: 18 },
});
