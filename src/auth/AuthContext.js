import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  authApi,
  setAuthToken,
  setRefreshToken,
  getRefreshToken,
  setOnAuthFailure,
  applyAuthTokens,
  AUTH_STORAGE_KEYS,
} from '../api/client';

// ─────────────────────────────────────────────────────────────────
// Sprint 5D — AuthContext
// Faz 0 — access + refresh token çifti:
//
//   booting    — true on first launch while we hydrate AsyncStorage
//   token      — current access JWT (null = logged out)
//   user       — { id, username, fullName, role, mustChangePassword } | null
//   login()    — POST /auth/login; stores both tokens + user
//   logout()   — server-side refresh token iptali + storage temizliği
//   applyAuthResult() — change-password gibi token çifti döndüren uçların
//                       cevabını oturuma işler (Gate'in zorunlu parola
//                       değiştirme ekranı bunu kullanır)
//
// Access token 60 dk'da bir client.js'teki interceptor tarafından sessizce
// yenilenir; yenileme de düşerse interceptor onAuthFailure ile bizi çağırır
// ve kullanıcı Login ekranına döner.
// ─────────────────────────────────────────────────────────────────

const TOKEN_KEY = AUTH_STORAGE_KEYS.TOKEN;
const REFRESH_KEY = AUTH_STORAGE_KEYS.REFRESH;
const USER_KEY = AUTH_STORAGE_KEYS.USER;

const AuthContext = createContext({
  booting: true,
  token: null,
  user: null,
  login: async function () { return { success: false }; },
  logout: async function () {},
  applyAuthResult: async function () {},
});

async function clearStoredAuth() {
  try {
    await AsyncStorage.multiRemove([TOKEN_KEY, REFRESH_KEY, USER_KEY]);
  } catch (e) { /* yut */ }
  setAuthToken(null);
  setRefreshToken(null);
}

export function AuthProvider({ children }) {
  const [booting, setBooting] = useState(true);
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  // ─── Sprint 15: company profile (singleton) ───
  // null  = bilinmiyor (henüz fetch edilmedi)
  // false = backend 404 verdi (onboarding gerekli)
  // {object} = profile yüklü
  const [companyProfile, setCompanyProfile] = useState(null);

  // ─── Faz 0: interceptor'ın "oturum öldü" sinyali ───────────────────
  useEffect(function () {
    setOnAuthFailure(function () {
      clearStoredAuth().then(function () {
        setToken(null);
        setUser(null);
        setCompanyProfile(null);
      });
    });
    return function () { setOnAuthFailure(null); };
  }, []);

  // ─── Cold-start hydration ──────────────────────────────────────────
  useEffect(function () {
    (async function hydrate() {
      try {
        var storedToken = await AsyncStorage.getItem(TOKEN_KEY);
        var storedRefresh = await AsyncStorage.getItem(REFRESH_KEY);

        if (storedToken || storedRefresh) {
          // Header + refresh değerini /me çağrısından ÖNCE yerleştir:
          // access süresi dolmuşsa interceptor refresh ile kurtarır.
          setAuthToken(storedToken);
          setRefreshToken(storedRefresh);

          try {
            var res = await authApi.get('/me');
            if (res && res.data && res.data.success && res.data.user) {
              // Interceptor bu arada token'ı yenilemiş olabilir —
              // güncel değeri storage'dan oku.
              var freshToken = await AsyncStorage.getItem(TOKEN_KEY);
              setToken(freshToken || storedToken);
              setUser(res.data.user);
              await AsyncStorage.setItem(USER_KEY, JSON.stringify(res.data.user));
            } else {
              await clearStoredAuth();
            }
          } catch (e) {
            // 401 (refresh de düştü) / ağ hatası → login ekranı.
            await clearStoredAuth();
          }
        }
      } finally {
        setBooting(false);
      }
    })();
  }, []);

  // ─── Faz 0: login/refresh/change-password cevabını oturuma işle ───
  const applyAuthResult = useCallback(async function (data) {
    if (!data || !data.token) return;
    await applyAuthTokens(data.token, data.refreshToken);
    if (data.user) {
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(data.user));
      setUser(data.user);
    }
    setToken(data.token);
  }, []);

  const login = useCallback(async function (username, password) {
    try {
      var res = await authApi.post('/login', { username: username, password: password });
      if (res && res.data && res.data.success && res.data.token) {
        await applyAuthResult(res.data);
        return { success: true };
      }
      return {
        success: false,
        message: (res && res.data && res.data.message) || 'Giriş başarısız.',
      };
    } catch (err) {
      var status = err && err.response && err.response.status;
      var srvMsg = err && err.response && err.response.data && err.response.data.message;
      var msg = srvMsg || (err && err.message) || 'Bağlantı hatası.';
      if (status === 401 && !srvMsg) msg = 'Kullanıcı adı veya parola hatalı.';
      if (status === 429) msg = 'Çok fazla deneme. Bir dakika bekleyip tekrar deneyin.';
      return { success: false, message: msg };
    }
  }, [applyAuthResult]);

  const logout = useCallback(async function () {
    // Sunucudaki refresh token'ı iptal et — cihaz çalınsa bile oturum ölür.
    // Ağ yoksa yut: yerel temizlik yeterli, token zaten 60 dk'da ölür.
    try {
      var rt = getRefreshToken();
      if (rt) await authApi.post('/logout', { refreshToken: rt });
    } catch (e) { /* yut */ }

    await clearStoredAuth();
    setToken(null);
    setUser(null);
    setCompanyProfile(null);
  }, []);

  // Sprint 15 — fetch profile after a successful login or on cold start.
  // Lazy-loaded: only triggered when token exists.
  var fetchProfile = useCallback(async function () {
    try {
      var res = await require('../api/client').companyApi.get('/profile');
      if (res && res.data && res.data.success && res.data.profile) {
        setCompanyProfile(res.data.profile);
      } else {
        setCompanyProfile(false);
      }
    } catch (e) {
      var status = e && e.response && e.response.status;
      if (status === 404) setCompanyProfile(false);
      else setCompanyProfile(null);
    }
  }, []);

  useEffect(function () {
    if (token) {
      fetchProfile();
      // Sprint 20 — login sonrası push token kaydı (sessiz başarısız olur)
      try {
        var registerForPush = require('../utils/push').registerForPush;
        if (typeof registerForPush === 'function') {
          registerForPush().catch(function () { /* swallow */ });
        }
      } catch (e) { /* expo-notifications yoksa sessiz */ }
    } else {
      setCompanyProfile(null);
    }
  }, [token, fetchProfile]);

  return (
    <AuthContext.Provider value={{
      booting: booting,
      token: token,
      user: user,
      login: login,
      logout: logout,
      applyAuthResult: applyAuthResult,
      companyProfile: companyProfile,
      setCompanyProfile: setCompanyProfile,
      refreshProfile: fetchProfile,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
