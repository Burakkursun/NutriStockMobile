import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { pushApi } from '../api/client';

// ─────────────────────────────────────────────────────────────────
// Sprint 20 — Push notification helper
//
// İki sorumluluk:
//   1) registerForPush()  — izin iste, Expo token al, backend'e POST
//   2) configureForegroundHandler() — uygulama açıkken bildirim ne yapsın
//
// AuthContext token + companyProfile yüklendikten sonra registerForPush
// çağırır. Hata sessiz kalır (interneti olmayan kullanıcıyı engellemek
// istemiyoruz).
// ─────────────────────────────────────────────────────────────────

let configured = false;

export function configureForegroundHandler() {
  if (configured) return;
  configured = true;

  Notifications.setNotificationHandler({
    handleNotification: async function () {
      return {
        shouldShowAlert:   true,
        shouldPlaySound:   true,
        shouldSetBadge:    false,
        shouldShowBanner:  true,
        shouldShowList:    true,
      };
    },
  });

  // Android channel — default importance + sound.
  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync('default', {
      name: 'NutriStock Bildirimleri',
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#0e6e5c',
    }).catch(function () { /* swallow */ });
  }
}

export async function registerForPush() {
  configureForegroundHandler();

  // Emulator'da push çalışmaz; tarama yapıp early-exit.
  if (Device.isDevice === false) {
    return { ok: false, reason: 'not-physical-device' };
  }

  try {
    var perm = await Notifications.getPermissionsAsync();
    if (perm.status !== 'granted') {
      var req = await Notifications.requestPermissionsAsync();
      if (req.status !== 'granted') {
        return { ok: false, reason: 'permission-denied' };
      }
    }

    // ProjectId — EAS init sonrası app.json'a yazılan değer
    var projectId = undefined;
    try {
      var Constants = require('expo-constants').default;
      projectId = (Constants && Constants.expoConfig && Constants.expoConfig.extra
                && Constants.expoConfig.extra.eas && Constants.expoConfig.extra.eas.projectId)
              || (Constants && Constants.easConfig && Constants.easConfig.projectId);
    } catch (e) { /* swallow */ }

    var tokenObj = await Notifications.getExpoPushTokenAsync(
      projectId && projectId !== 'REPLACE_AFTER_EAS_INIT' ? { projectId: projectId } : undefined
    );
    var expoToken = tokenObj && tokenObj.data;
    if (!expoToken) return { ok: false, reason: 'no-token' };

    var deviceName = Device.deviceName || ((Device.modelName || '') + ' (' + (Device.osName || '') + ')');

    var res = await pushApi.post('/register', {
      expoToken: expoToken,
      platform: Platform.OS,
      deviceName: deviceName,
    });
    if (res && res.data && res.data.success) {
      return { ok: true, token: expoToken };
    }
    return { ok: false, reason: 'backend-rejected' };
  } catch (e) {
    return { ok: false, reason: (e && e.message) || 'unknown' };
  }
}

export async function sendTestNotification() {
  try {
    var res = await pushApi.post('/test', {});
    if (res && res.data && res.data.success) {
      return { ok: true, sent: res.data.sent || 0 };
    }
    return { ok: false, reason: (res && res.data && res.data.message) || 'failed' };
  } catch (e) {
    return { ok: false, reason: (e && e.message) || 'unknown' };
  }
}
