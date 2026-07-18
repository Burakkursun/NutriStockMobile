import React, { useState } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { Appbar, Card, Text, TextInput, Button, HelperText } from 'react-native-paper';
import { useAuth } from '../auth/AuthContext';
import { authApi } from '../api/client';

// ─────────────────────────────────────────────────────────────────
// Faz 0 — ChangePasswordScreen
//
// İki kullanım şekli:
//   1) Zorunlu akış — user.mustChangePassword true iken Gate (App.js) bu
//      ekranı tabs YERİNE gösterir; geri çıkış yoktur (forced=true).
//      Seed edilen admin/admin123 ve admin'in resetlediği hesaplar buraya
//      düşer — varsayılan parola sahada yaşayamaz.
//   2) Ayarlar → "Parola Değiştir" — normal stack ekranı, geri tuşu var.
//
// Başarıda backend YENİ token çifti döndürür (diğer tüm cihaz oturumları
// iptal edilir); applyAuthResult bunu oturuma işler, mustChangePassword
// false gelince Gate otomatik olarak uygulamaya geçer.
// ─────────────────────────────────────────────────────────────────

export default function ChangePasswordScreen({ navigation, forced }) {
  const { user, logout, applyAuthResult } = useAuth();

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [next2, setNext2] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const newTooShort = next.length > 0 && next.length < 8;
  const mismatch = next2.length > 0 && next !== next2;

  async function submit() {
    setError('');
    if (!current) { setError('Mevcut parolanı gir.'); return; }
    if (next.length < 8) { setError('Yeni parola en az 8 karakter olmalı.'); return; }
    if (!/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(next) || !/[0-9]/.test(next)) {
      setError('Yeni parola en az bir harf ve bir rakam içermeli.');
      return;
    }
    if (next !== next2) { setError('Yeni parolalar birbiriyle uyuşmuyor.'); return; }

    setBusy(true);
    try {
      var res = await authApi.post('/change-password', {
        currentPassword: current,
        newPassword: next,
      });
      if (res && res.data && res.data.success && res.data.token) {
        setDone(true);
        // Yeni token çifti + mustChangePassword=false'lu user → Gate uygulamayı açar.
        await applyAuthResult(res.data);
      } else {
        setError((res && res.data && res.data.message) || 'Parola değiştirilemedi.');
      }
    } catch (e) {
      var msg = e && e.response && e.response.data && e.response.data.message;
      setError(msg || (e && e.message) || 'Sunucu hatası.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        {!forced && navigation && (
          <Appbar.BackAction onPress={function () { navigation.goBack(); }} />
        )}
        <Appbar.Content title="Parola Değiştir" />
      </Appbar.Header>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

          {forced && (
            <Card style={[styles.card, styles.noticeCard]}>
              <Card.Content>
                <Text style={styles.noticeTitle}>Parolanı değiştirmen gerekiyor</Text>
                <Text style={styles.noticeText}>
                  {user && user.username ? '@' + user.username + ' hesabı' : 'Hesabın'} geçici bir
                  parolayla açıldı. Devam etmek için kendine ait yeni bir parola belirle.
                </Text>
              </Card.Content>
            </Card>
          )}

          <Card style={styles.card}>
            <Card.Content>
              <TextInput
                mode="outlined"
                label="Mevcut parola"
                value={current}
                onChangeText={setCurrent}
                secureTextEntry={!showPw}
                autoCapitalize="none"
                style={styles.input}
                disabled={busy}
              />
              <TextInput
                mode="outlined"
                label="Yeni parola"
                value={next}
                onChangeText={setNext}
                secureTextEntry={!showPw}
                autoCapitalize="none"
                style={styles.input}
                disabled={busy}
                right={<TextInput.Icon icon={showPw ? 'eye-off' : 'eye'} onPress={function () { setShowPw(!showPw); }} />}
              />
              <HelperText type={newTooShort ? 'error' : 'info'} visible={true}>
                En az 8 karakter, en az bir harf ve bir rakam.
              </HelperText>
              <TextInput
                mode="outlined"
                label="Yeni parola (tekrar)"
                value={next2}
                onChangeText={setNext2}
                secureTextEntry={!showPw}
                autoCapitalize="none"
                style={styles.input}
                disabled={busy}
                error={mismatch}
              />
              {mismatch && (
                <HelperText type="error" visible={true}>Parolalar uyuşmuyor.</HelperText>
              )}

              {!!error && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              <Button
                mode="contained"
                icon="lock-reset"
                onPress={submit}
                loading={busy}
                disabled={busy || done}
                style={styles.submitBtn}
              >
                Parolayı Güncelle
              </Button>

              {forced && (
                <Button
                  mode="text"
                  onPress={logout}
                  disabled={busy}
                  style={styles.logoutBtn}
                  textColor="#d32f2f"
                >
                  Vazgeç ve çıkış yap
                </Button>
              )}
            </Card.Content>
          </Card>

        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f7' },
  scroll: { padding: 12, paddingBottom: 40 },

  card: { backgroundColor: 'white', borderRadius: 12, marginBottom: 12 },

  noticeCard: { backgroundColor: '#fff8e1' },
  noticeTitle: { fontWeight: '700', fontSize: 15, marginBottom: 4, color: '#7a5c00' },
  noticeText: { color: '#7a5c00', fontSize: 13, lineHeight: 18 },

  input: { marginTop: 6, backgroundColor: 'white' },

  errorBox: {
    backgroundColor: '#fdecea',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
  },
  errorText: { color: '#b3261e', fontSize: 13 },

  submitBtn: { marginTop: 14, borderRadius: 10, paddingVertical: 4 },
  logoutBtn: { marginTop: 6 },
});
