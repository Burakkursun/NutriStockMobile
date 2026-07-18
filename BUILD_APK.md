# NutriStock — APK Build Rehberi (Sprint 16)

Bu doküman NutriStock Mobile uygulamasını **kurulabilir bir `.apk` dosyası** olarak nasıl paketleyeceğini adım adım anlatır. Sonuç: müşterinin telefonuna tek tıkla yüklenebilecek bir uygulama.

İki yöntem var:

- **A) EAS Cloud Build** — Expo'nun bulut sunucusunda derleme. Lokalde Android SDK yok, hiçbir konfigürasyon yok. Tavsiye edilen yol.
- **B) Yerel `prebuild` + `gradlew`** — Tam kontrol, internet az gerekir ama Android Studio + Java JDK + SDK kurulu olmalı.

## A — EAS Cloud Build (önerilen)

### 1) EAS CLI yükle (bir kerelik)

```powershell
npm install -g eas-cli
```

### 2) Expo hesabı oluştur (ücretsiz)

```powershell
cd C:\Users\BURAK\.gemini\antigravity\scratch\NutriStockMobile
eas login
```

E-posta + şifre soracak. Yoksa https://expo.dev/signup adresinden 1 dakikada hesap aç, sonra `eas login`.

### 3) Projeyi EAS'e bağla

```powershell
eas init
```

Bu komut `app.json` içindeki `extra.eas.projectId` alanını otomatik dolduracak. **Bir kere** çalıştırılır.

### 4) İçerik kontrolü (ZORUNLU)

Build başlamadan önce `app.json` içindeki **`extra.apiUrl`** değerinin **production sunucuna işaret ettiğinden** emin ol:

```jsonc
"apiUrl": "https://api.nutristock.com.tr/api/Inventory"
// VDS'i kurana kadar geçici olarak LAN IP de kullanabilirsin
// ama bu APK sadece o ağda çalışır.
```

VDS henüz hazır değilse: önce VDS kurulumu yap (Sprint 17), sonra APK üret. Yoksa müşteri uygulamayı kuramaz.

### 5) Preview APK üret (`.apk` dosyası)

```powershell
eas build --platform android --profile preview
```

İlk sefer:
- Android Keystore oluşturmak isteyip istemediğini sorar → **Yes** de (otomatik üretir, EAS güvenli olarak saklar).
- Build başlar, ~10-15 dakika sürer.
- Tamamlanınca terminalde bir **URL** verir, ondan `.apk` indirilebilir. Bu URL'i müşteriyle paylaşırsan telefonundan direkt indirip kurabilir.

### 6) Telefona kur

- URL'i telefonda aç → `.apk` indir
- Android: ilk kez kurarken "Bilinmeyen kaynaklardan kuruluma izin ver" sorabilir → izin ver
- Açılınca normal NutriStock — login + onboarding

### 7) Yeni sürüm çıkma

Kod değiştir, sonra:

```powershell
# app.json içinde version'u artır (1.0.0 → 1.0.1) ve
# eas.json production profilinde autoIncrement zaten versionCode'u artırıyor
eas build --platform android --profile preview
```

Yeni URL gelir. Müşteri yeniden indirir (eski sürüm üzerine yazar, datalar saklanır).

### 8) Play Store yayını (opsiyonel, daha sonra)

`production` profili `.aab` (App Bundle) üretir — bu Google Play Store yüklemesi içindir. Şimdilik gerek yok.

```powershell
eas build --platform android --profile production
eas submit --platform android  # Play Store geliştirici hesabı gerekli ($25 bir kerelik)
```

---

## B — Yerel Build (gelişmiş)

Lokal makinada **Android Studio + JDK 17 + Android SDK** kurulu olmalı.

```powershell
cd C:\Users\BURAK\.gemini\antigravity\scratch\NutriStockMobile
npx expo prebuild --platform android
cd android
.\gradlew assembleRelease
# Çıktı: android\app\build\outputs\apk\release\app-release.apk
```

Eğer release build'in imzalanmamış uyarısı verirse Keystore kendin oluşturmalısın (`keytool -genkey...`). EAS yönteminde bunu Expo otomatik halleder.

---

## Sık Karşılaşılan Sorunlar

**Build "Network error" alıyor** — Expo sunucusu yoğun. 5-10 dakika sonra tekrar dene.

**APK telefona kurulmuyor — "uygulama yüklü değil" hatası** — Mevcut bir test kurulumu var ve yeni keystore ile çakışıyor. Önce eski sürümü tamamen kaldır (Settings → Apps → NutriStock → Uninstall), sonra yeni APK'yı kur.

**Login ekranında "Timeout" hatası** — `apiUrl` yanlış veya backend ulaşılamıyor. APK içindeki URL `eas build` anında okunan değerdir; sonradan değişmez. Düzeltmek için `app.json`'u güncelle ve `eas build` ile yeni APK üret.

**EAS "indeterminate" durumda kalıyor** — Resource limit. Ücretsiz planda eş zamanlı tek build hakkı vardır, mevcut build bitmeden yenisi başlamaz.

---

## VDS Kurulduktan Sonra

Sprint 17 tamamlanınca:

1. `app.json` → `apiUrl` → `https://api.nutristock.com.tr/api/Inventory`
2. `eas build --platform android --profile preview`
3. Yeni APK URL'ini müşteriye gönder
4. Müşteri bilgisayarsız da kullanır — sadece telefonu yeterli

Bitti. Müşteri için **tek-tıkla kurulan, gerçek bir uygulama**.
