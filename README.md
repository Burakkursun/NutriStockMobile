<div align="center">

# 📱 NutriStock Mobil

### Deponuz cebinizde — sahada okut, taşı, say

[NutriStock](https://github.com/Burakkursun/NutriStock) depo yönetim platformunun **saha uygulaması**. Web paneliyle **tam özellik paritesinde** çalışır: personel telefonda operasyonu yürütür, yönetici masabaşında panelden yönetir.

![Expo](https://img.shields.io/badge/Expo-SDK_54-000020?logo=expo&logoColor=white)
![React Native](https://img.shields.io/badge/React_Native-0.81-61DAFB?logo=react&logoColor=black)
![Paper](https://img.shields.io/badge/UI-React_Native_Paper-6200EE)
![License](https://img.shields.io/badge/Lisans-MIT-green)

</div>

> **🖥️ Backend + Web paneli** ayrı repoda: **[NutriStock](https://github.com/Burakkursun/NutriStock)**
> Bu uygulama o API'ye bağlanır; önce backend'i çalıştırın.

---

## ✨ Özellikler (web ile paritede)

- 📊 **Dashboard** — anlık envanter değeri, düşük stok uyarıları
- 📦 **Envanter** — tam CRUD + hızlı stok ± + **GS1‑128 barkod tarama** (kamera)
- ➕ **Stok Girişi** — tek okutmada GTIN + parti(lot) + SKT + miktar
- 🔄 **Depo Transfer** — raf/depo arası, parti kimliği korunarak (FEFO)
- 🧾 **Belgeler** — irsaliye + **e‑İrsaliye (UBL‑TR)** paylaşımı
- 🛒 **Satın Alma** & ✅ **Sayım Oturumları**
- 💰 **Cari & Finans** — bakiye, ekstre, tahsilat/tediye, finans özeti
- ⏱️ **Parti / SKT (FEFO)** raporu — lot & son‑kullanma takibi
- 📈 **Raporlar** — ABC / devir / değerleme
- 🔌 **Entegrasyon** — API anahtarı + webhook yönetimi (Admin)
- 👥 Kullanıcı / depo / kategori yönetimi, denetim izi

---

## 🛠️ Teknoloji

**Expo SDK 54** · React Native 0.81 · React Native Paper (MD3) · React Navigation · Axios · expo‑camera (barkod) · expo‑print / sharing · AsyncStorage

---

## 🚀 Kurulum & Çalıştırma

### Gereksinimler
- [Node.js 18+](https://nodejs.org/)
- Çalışan **NutriStock backend'i** (`http://localhost:5175`)
- Çalıştırma için biri: **Android Studio emülatörü** · gerçek cihazda **Expo Go** · web önizleme

```bash
npm install
```

### Ağ yapılandırması — **otomatik** 🎉
API adresi **Expo host'undan türetilir**; IP'yi elle girmeye gerek yok:
- **Web** (`localhost`) → `localhost:5175`
- **Android emülatörü** → `10.0.2.2:5175` (adb reverse ile `localhost`)
- **Gerçek cihaz** (Expo Go) → PC'nin LAN IP'si otomatik

Wi‑Fi/IP değişse bile uygulama kendini uyarlar.

### Çalıştırma

```bash
# Android emülatörü (Android Studio kurulu):
npm run android

# Gerçek cihaz (aynı Wi‑Fi'de, Expo Go ile):
npx expo start        # QR'ı Expo Go ile okut

# Web önizleme (en hızlı demo):
npm run web
```

> 💡 **İpucu:** İlk açılışta 11MB'lık geliştirme paketi indiği için emülatör/Expo Go'da birkaç saniye sürebilir. Backend `0.0.0.0:5175`'te dinlemeli (emülatör/cihaz erişebilsin).

### İlk Giriş
```
Kullanıcı: admin
Parola:    admin123
```

---

## 📂 Yapı

```
NutriStockMobile/
├── App.js                  # Navigasyon (tab + stack'ler)
├── src/
│   ├── api/client.js       # Axios + otomatik API host türetme + token yenileme
│   ├── screens/            # ~28 ekran (dashboard, envanter, finans, ...)
│   ├── components/         # Paylaşılan bileşenler (bottom sheet, tablo, ...)
│   ├── utils/              # gs1.js (GS1‑128 ayrıştırıcı), units, tarih
│   └── theme/              # Yeşil/teal marka kimliği (MD3)
└── app.json                # Expo yapılandırması
```

---

<div align="center">

**Geliştirici:** Burak Kurşun · **Lisans:** MIT

</div>
