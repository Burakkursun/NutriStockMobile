import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
} from 'react-native';
import {
  Text,
  TextInput,
  Button,
  HelperText,
  Card,
  ActivityIndicator,
} from 'react-native-paper';
import { useAuth } from '../auth/AuthContext';

// ─────────────────────────────────────────────────────────────────
// Sprint 5D — LoginScreen
//
// Shown by App.js when there is no valid token. "Beni hatırla" is on
// by default — AuthContext writes the token to AsyncStorage on success,
// so the next cold start lands straight on the Dashboard.
//
// Default seed credentials (first launch):  admin / admin123
//   The admin should change the password via the API on first login
//   (or via the /register endpoint, which is admin-only).
// ─────────────────────────────────────────────────────────────────

export default function LoginScreen() {
  const { login } = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const usernameError = username.length > 0 && username.trim().length < 3;
  const passwordError = password.length > 0 && password.length < 4;

  const canSubmit =
    username.trim().length >= 3 && password.length >= 4 && !busy;

  async function onSubmit() {
    if (!canSubmit) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const result = await login(username.trim(), password);
      if (!result || !result.success) {
        setErrorMsg(
          (result && result.message) || 'Giriş başarısız. Lütfen tekrar deneyin.'
        );
      }
      // On success: AuthContext sets the token, App.js re-renders into the tabs.
    } catch (e) {
      setErrorMsg('Beklenmeyen bir hata oluştu.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brandBlock}>
          <View style={styles.logoBubble}>
            <Text style={styles.logoText}>NS</Text>
          </View>
          <Text variant="headlineMedium" style={styles.brandTitle}>
            NutriStock
          </Text>
          <Text variant="bodyMedium" style={styles.brandSubtitle}>
            Endüstriyel Mutfak Stok Yönetimi
          </Text>
        </View>

        <Card style={styles.card} elevation={2}>
          <Card.Content>
            <Text variant="titleMedium" style={styles.cardTitle}>
              Giriş Yap
            </Text>
            <Text variant="bodySmall" style={styles.cardSub}>
              Hesabınızla devam edin. Oturum bilgileri cihazınızda güvenli şekilde saklanır.
            </Text>

            <TextInput
              label="Kullanıcı Adı"
              value={username}
              onChangeText={setUsername}
              mode="outlined"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              textContentType="username"
              left={<TextInput.Icon icon="account" />}
              style={styles.input}
              error={usernameError}
              disabled={busy}
              returnKeyType="next"
            />
            <HelperText type="error" visible={usernameError}>
              En az 3 karakter olmalıdır.
            </HelperText>

            <TextInput
              label="Parola"
              value={password}
              onChangeText={setPassword}
              mode="outlined"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password"
              textContentType="password"
              left={<TextInput.Icon icon="lock" />}
              right={
                <TextInput.Icon
                  icon={showPassword ? 'eye-off' : 'eye'}
                  onPress={() => setShowPassword(!showPassword)}
                />
              }
              style={styles.input}
              error={passwordError}
              disabled={busy}
              returnKeyType="go"
              onSubmitEditing={onSubmit}
            />
            <HelperText type="error" visible={passwordError}>
              En az 4 karakter olmalıdır.
            </HelperText>

            {errorMsg ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            <Button
              mode="contained"
              onPress={onSubmit}
              disabled={!canSubmit}
              style={styles.submitBtn}
              contentStyle={styles.submitBtnContent}
              icon={busy ? undefined : 'login'}
            >
              {busy ? 'Giriş yapılıyor...' : 'Giriş Yap'}
            </Button>

            {busy ? (
              <View style={styles.spinnerRow}>
                <ActivityIndicator size="small" />
              </View>
            ) : null}

            <Text style={styles.rememberHint}>
              "Beni hatırla" varsayılan olarak açıktır — bir sonraki açılışta tekrar giriş yapmanız gerekmez.
            </Text>
          </Card.Content>
        </Card>

        <Text style={styles.footer}>
          v1 · İlk kurulumda varsayılan: admin / admin123
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const PRIMARY = '#0e6e5c';

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#f5f5f7' },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 32,
  },
  brandBlock: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoBubble: {
    width: 72,
    height: 72,
    borderRadius: 18,
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: PRIMARY,
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  logoText: {
    color: 'white',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 1,
  },
  brandTitle: {
    fontWeight: '700',
    color: '#1a1a1a',
  },
  brandSubtitle: {
    color: '#666',
    marginTop: 4,
  },
  card: {
    borderRadius: 14,
    backgroundColor: 'white',
  },
  cardTitle: {
    fontWeight: '700',
    marginBottom: 4,
  },
  cardSub: {
    color: '#666',
    marginBottom: 16,
  },
  input: {
    backgroundColor: 'white',
  },
  errorBox: {
    backgroundColor: '#ffebee',
    borderLeftWidth: 4,
    borderLeftColor: '#d32f2f',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 6,
    marginTop: 4,
    marginBottom: 12,
  },
  errorText: {
    color: '#b71c1c',
    fontSize: 13,
  },
  submitBtn: {
    marginTop: 8,
    borderRadius: 10,
  },
  submitBtnContent: {
    paddingVertical: 6,
  },
  spinnerRow: {
    alignItems: 'center',
    marginTop: 12,
  },
  rememberHint: {
    color: '#888',
    fontSize: 11,
    marginTop: 14,
    textAlign: 'center',
    lineHeight: 16,
  },
  footer: {
    textAlign: 'center',
    color: '#999',
    fontSize: 11,
    marginTop: 24,
  },
});
