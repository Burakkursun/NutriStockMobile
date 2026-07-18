import axios from 'axios';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ─────────────────────────────────────────────────────────────────
// Shared backend client. Timeout 30s — EF Core cold-start on first POST
// can be slow.
//
// IP DERDİNE KALICI ÇÖZÜM — "Expo host'undan türet":
//   Backend, Metro/Expo ile HER ZAMAN aynı makinede çalışır. O yüzden
//   uygulama Metro'ya hangi host üzerinden ulaştıysa (Expo `hostUri`),
//   backend'e de aynı host + :5175'ten ulaşır. Elle IP girmek YOK.
//     • Web (localhost:8082)        → backend localhost:5175
//     • Android emülatörü            → hostUri 10.0.2.2:8085 → 10.0.2.2:5175
//     • Gerçek telefon (Expo Go)     → hostUri 192.168.x.x:8085 → 192.168.x.x:5175
//   Wi-Fi/IP değişse bile Expo host'u otomatik doğru host'u verdiği için
//   uygulama kendini yeni ağa uyarlar. Yalnız üretim/standalone yapıda
//   (dev host yok) app.json'daki apiUrl kullanılır.
// ─────────────────────────────────────────────────────────────────
const DEFAULT_API_URL = 'http://192.168.1.7:5175/api/Inventory';

// Web'de aynı-makine ise localhost'a sabitle (IP bağımsız).
var isLocalWeb =
  typeof window !== 'undefined' &&
  window.location &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

// app.json -> expo.extra.apiUrl (üretim/standalone yapıları için) ya da varsayılan.
function configuredApiUrl() {
  return (
    (Constants && Constants.expoConfig && Constants.expoConfig.extra && Constants.expoConfig.extra.apiUrl) ||
    (Constants && Constants.manifest && Constants.manifest.extra && Constants.manifest.extra.apiUrl) ||
    DEFAULT_API_URL
  );
}

// Expo/Metro'nun bağlandığı host adı ("10.0.2.2" / "192.168.1.7" ...).
function expoDevHost() {
  try {
    var h =
      (Constants && Constants.expoConfig && Constants.expoConfig.hostUri) ||
      (Constants && Constants.expoGoConfig && Constants.expoGoConfig.debuggerHost) ||
      (Constants && Constants.manifest2 && Constants.manifest2.extra && Constants.manifest2.extra.expoGo && Constants.manifest2.extra.expoGo.debuggerHost) ||
      (Constants && Constants.manifest && (Constants.manifest.debuggerHost || Constants.manifest.hostUri)) ||
      '';
    // "exp://192.168.1.7:8085/..." veya "10.0.2.2:8085" → sadece host
    h = String(h).replace(/^\w+:\/\//, '');
    return h.split('/')[0].split(':')[0];
  } catch (e) {
    return '';
  }
}

function resolveApiUrl() {
  if (isLocalWeb) return 'http://localhost:5175/api/Inventory';
  var host = expoDevHost();
  if (host) return 'http://' + host + ':5175/api/Inventory';
  return configuredApiUrl(); // dev host yok → üretim/standalone apiUrl
}

export const API_URL = resolveApiUrl();

if (__DEV__) {
  try { console.log('[NS] API_URL =', API_URL); } catch (e) {}
}

// Strip /Inventory -> /api root
export const API_ROOT = API_URL.replace(/\/Inventory\/?$/, '');

export const api = axios.create({
  baseURL: API_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

export const dashboardApi = axios.create({
  baseURL: API_ROOT + '/Dashboard',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// ─── Sprint 5A: Reports endpoint family ───
export const reportsApi = axios.create({
  baseURL: API_ROOT + '/Reports',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// ─── Sprint 5B: Insights endpoint family ───
export const insightsApi = axios.create({
  baseURL: API_ROOT + '/Insights',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// ─── Sprint 5D: Auth endpoint family ───
//   authApi.post('/login', { username, password })
//   authApi.get('/me')
//   authApi.post('/register', { ... }) — admin only
export const authApi = axios.create({
  baseURL: API_ROOT + '/Auth',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// ─── Sprint 10: Parties + Documents endpoint families ───
//   partiesApi.get('?search=...')    — list suppliers/customers
//   partiesApi.post('/', { name })   — create
//   documentsApi.get('?search=...')  — list irsaliye/iade
//   documentsApi.get('/' + id)       — detail
//   documentsApi.post('/', body)     — create irsaliye/sale/return/adjustment
export const partiesApi = axios.create({
  baseURL: API_ROOT + '/Parties',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});
export const documentsApi = axios.create({
  baseURL: API_ROOT + '/Documents',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Sprint 15: company profile
export const companyApi = axios.create({
  baseURL: API_ROOT + '/Company',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Sprint 20: push notifications
export const pushApi = axios.create({
  baseURL: API_ROOT + '/Push',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Faz 1 (Sprint 1A): kullanıcı yönetimi — yalnız Admin token'ı ile çalışır.
//   usersApi.get('/')                      — hesap listesi
//   usersApi.put('/' + id, {...})          — ad/rol/aktiflik
//   usersApi.post('/' + id + '/reset-password', { newPassword })
export const usersApi = axios.create({
  baseURL: API_ROOT + '/Users',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Faz 1 (Sprint 1B): çoklu depo.
//   warehousesApi.get('/')                        — depo listesi + stok özeti
//   warehousesApi.get('/' + id + '/shelves')      — raflar
//   warehousesApi.post('/', {name, tempType})     — depo aç (Yönetici+)
//   warehousesApi.post('/' + id + '/shelves', {shelfCode})
//   Transfer: api.post('/transfer', {...})  (Inventory ailesinde)
export const warehousesApi = axios.create({
  baseURL: API_ROOT + '/Warehouses',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Faz 1 (Sprint 1C): kategori yönetimi + stok girişi önerileri.
export const categoriesApi = axios.create({
  baseURL: API_ROOT + '/Categories',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Faz 1 (Sprint 1D): denetim izi (yalnız Admin token'ı ile çalışır).
export const auditApi = axios.create({
  baseURL: API_ROOT + '/Audit',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Faz 3A: satın alma siparişi.
//   purchaseOrdersApi.get('/')                       — liste
//   purchaseOrdersApi.get('/' + id)                  — detay
//   purchaseOrdersApi.post('/', {...})               — oluştur
//   purchaseOrdersApi.put('/' + id + '/status', {})  — Taslak↔Gönderildi
//   purchaseOrdersApi.post('/' + id + '/receive', {})— mal kabul
export const purchaseOrdersApi = axios.create({
  baseURL: API_ROOT + '/PurchaseOrders',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Faz 3B: sayım oturumları.
export const stocktakeApi = axios.create({
  baseURL: API_ROOT + '/Stocktake',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Faz 4E: Open API anahtarları + Webhook yönetimi (yalnız Admin token'ı).
export const apiKeysApi = axios.create({
  baseURL: API_ROOT + '/ApiKeys',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});
export const webhooksApi = axios.create({
  baseURL: API_ROOT + '/Webhooks',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// ─── Sprint 5D: Authorization header injection ───
// AuthContext calls setAuthToken(token) right after a successful login (and
// on cold-start hydration). We mutate default headers across every axios
// instance so ALL outgoing calls automatically carry the Bearer token.
var ALL_INSTANCES = [api, dashboardApi, reportsApi, insightsApi, authApi, partiesApi, documentsApi, companyApi, pushApi, usersApi, warehousesApi, categoriesApi, auditApi, purchaseOrdersApi, stocktakeApi, apiKeysApi, webhooksApi];

export function setAuthToken(token) {
  for (var i = 0; i < ALL_INSTANCES.length; i++) {
    if (token) {
      ALL_INSTANCES[i].defaults.headers.common['Authorization'] = 'Bearer ' + token;
    } else {
      delete ALL_INSTANCES[i].defaults.headers.common['Authorization'];
    }
  }
}

// ─────────────────────────────────────────────────────────────────
// Faz 0 — kısa ömürlü access token + rotasyonlu refresh token.
//
// Access token 60 dk yaşar; süresi dolunca ilk 401'de aşağıdaki
// interceptor refresh token'ı yeni bir çifte çevirir ve orijinal isteği
// tekrarlar. Kullanıcı hiçbir şey fark etmez ("Beni hatırla" artık
// 30 günlük refresh token üzerinden yaşıyor). Refresh de reddedilirse
// AuthContext'in kaydettiği onAuthFailure çağrılır → Login ekranı.
// ─────────────────────────────────────────────────────────────────

export const AUTH_STORAGE_KEYS = {
  TOKEN: '@nutristock/auth_token',
  REFRESH: '@nutristock/auth_refresh',
  USER: '@nutristock/auth_user',
};

var currentRefreshToken = null;
var onAuthFailure = null;

export function setRefreshToken(value) {
  currentRefreshToken = value || null;
}

export function getRefreshToken() {
  return currentRefreshToken;
}

// AuthContext kaydeder; oturum kurtarılamaz şekilde düştüğünde çağrılır.
export function setOnAuthFailure(cb) {
  onAuthFailure = cb;
}

// Yeni token çiftini hem axios header'larına hem AsyncStorage'a işler.
export async function applyAuthTokens(token, refreshToken) {
  setAuthToken(token);
  if (refreshToken) currentRefreshToken = refreshToken;
  try {
    if (token) await AsyncStorage.setItem(AUTH_STORAGE_KEYS.TOKEN, token);
    if (refreshToken) await AsyncStorage.setItem(AUTH_STORAGE_KEYS.REFRESH, refreshToken);
  } catch (e) {
    // Depolama hatası oturumu düşürmez; sadece cold-start hatırlaması etkilenir.
  }
}

// Tek uçuş: aynı anda 5 istek 401 alırsa refresh'i BİR kez çağırırız —
// rotasyon yüzünden ikinci çağrı zaten 401 olurdu.
var refreshInFlight = null;

function refreshTokenPair() {
  if (!currentRefreshToken) return Promise.resolve(null);
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = axios
    .post(API_ROOT + '/Auth/refresh', { refreshToken: currentRefreshToken }, {
      timeout: 30000,
      headers: { 'Content-Type': 'application/json' },
    })
    .then(function (res) {
      if (res && res.data && res.data.success && res.data.token) {
        return applyAuthTokens(res.data.token, res.data.refreshToken).then(function () {
          return res.data;
        });
      }
      return null;
    })
    .catch(function () { return null; })
    .finally(function () { refreshInFlight = null; });

  return refreshInFlight;
}

function attachRefreshInterceptor(instance) {
  instance.interceptors.response.use(
    function (r) { return r; },
    async function (error) {
      var cfg = error && error.config;
      var status = error && error.response && error.response.status;

      // Yalnız 401 + henüz denenmemiş + elimizde refresh varken devreye gir.
      if (status !== 401 || !cfg || cfg._authRetried || !currentRefreshToken) {
        return Promise.reject(error);
      }

      // Auth uçları kendi kendini yenilemez: login'deki yanlış parola da
      // 401'dir ve refresh döngüsü başlatmamalı.
      var fullUrl = (cfg.baseURL || '') + (cfg.url || '');
      if (fullUrl.indexOf('/Auth/') !== -1) {
        return Promise.reject(error);
      }

      var data = await refreshTokenPair();
      if (!data) {
        if (typeof onAuthFailure === 'function') onAuthFailure();
        return Promise.reject(error);
      }

      cfg._authRetried = true;
      cfg.headers = cfg.headers || {};
      cfg.headers['Authorization'] = 'Bearer ' + data.token;
      return instance.request(cfg);
    }
  );
}

for (var k = 0; k < ALL_INSTANCES.length; k++) {
  attachRefreshInterceptor(ALL_INSTANCES[k]);
}

// Optional: log requests in dev so we can diagnose timeouts
if (__DEV__) {
  api.interceptors.request.use(function (c) {
    var method = c && c.method ? c.method.toUpperCase() : '?';
    var url = (c && c.baseURL ? c.baseURL : '') + (c && c.url ? c.url : '');
    console.log('[api] ->', method, url);
    return c;
  });
  api.interceptors.response.use(
    function (r) {
      console.log('[api] <-', r.status, r.config.url);
      return r;
    },
    function (e) {
      var status = e && e.response ? e.response.status : '?';
      var url = e && e.config ? e.config.url : '?';
      var msg = e && e.message ? e.message : '?';
      console.log('[api] X', status, url, msg);
      return Promise.reject(e);
    }
  );
}

export default api;
