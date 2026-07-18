import React, { useState, useCallback } from 'react';
import { View, StyleSheet, ScrollView, Platform, Alert } from 'react-native';
import {
  Portal,
  Modal,
  Text,
  Button,
  IconButton,
  ActivityIndicator,
  Divider,
  TextInput,
} from 'react-native-paper';
import * as DocumentPicker from 'expo-document-picker';
import { api } from '../api/client';

// ─────────────────────────────────────────────────────────────────
// Sprint 9 — ExcelImportSheet
//
// Modal that lets the warehouse manager pull in their existing Excel
// spreadsheet ("Stok Tablosu" sheet) instead of typing 1500 products by
// hand. The flow is intentionally minimal:
//
//   1) "Dosya seç"           → DocumentPicker → .xlsx selected
//   2) (optional) sheet name → defaults to auto-pick on backend
//   3) "Yükle"               → multipart POST /api/Inventory/import
//   4) summary card          → "X new, Y updated, Z errors"
//   5) "Bitir"               → onClose() refreshes the inventory list
//
// The mime-type guard mirrors the backend one so the user gets feedback
// before paying the upload cost.
// ─────────────────────────────────────────────────────────────────

export default function ExcelImportSheet(props) {
  const visible = !!props.visible;
  const onClose = props.onClose || function () {};
  const onComplete = props.onComplete || function () {};

  const [file, setFile] = useState(null);            // { name, uri, mimeType, size }
  const [sheetName, setSheetName] = useState('');    // optional override
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);        // import result payload
  // Sprint 21 — Wipe inventory before re-import (Hatalı içe aktarma temizliği)
  const [wipeFirst, setWipeFirst] = useState(false);
  const [wiping, setWiping] = useState(false);

  const reset = useCallback(function () {
    setFile(null);
    setSheetName('');
    setBusy(false);
    setResult(null);
  }, []);

  const handleClose = useCallback(function () {
    reset();
    onClose();
  }, [reset, onClose]);

  const pickFile = useCallback(async function () {
    try {
      var pick = await DocumentPicker.getDocumentAsync({
        type: [
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
          'application/vnd.ms-excel.sheet.macroEnabled.12',                    // .xlsm
          'application/octet-stream', // some Android pickers return this
          '*/*', // last-resort: lets the user override unknown MIME on Android
        ],
        copyToCacheDirectory: true,
        multiple: false,
      });

      // expo-document-picker v12+ shape: { canceled, assets:[{uri,name,...}] }
      // older shape: { type:'success'|'cancel', uri, name, ... }
      if (pick.canceled || pick.type === 'cancel') return;
      var asset = pick.assets && pick.assets.length ? pick.assets[0] : pick;

      var name = (asset.name || '').toLowerCase();
      if (!name.endsWith('.xlsx') && !name.endsWith('.xlsm')) {
        Alert.alert('Hatalı Dosya', 'Sadece .xlsx veya .xlsm dosyaları desteklenir.');
        return;
      }
      setFile({
        name: asset.name,
        uri: asset.uri,
        mimeType: asset.mimeType || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        size: asset.size,
      });
      setResult(null);
    } catch (e) {
      Alert.alert('Hata', 'Dosya seçilemedi: ' + (e && e.message ? e.message : 'bilinmeyen'));
    }
  }, []);

  const uploadFile = useCallback(async function () {
    if (!file) return;
    setBusy(true);
    setResult(null);
    try {
      // Sprint 21 — If "wipe first" is checked, blast existing inventory before
      // re-importing. Confirmation word 'WIPE' is hard-coded so backend
      // validation passes; we already confirmed via the Alert above.
      if (wipeFirst) {
        setWiping(true);
        try {
          await api.post('/wipe', { confirmation: 'WIPE' }, { timeout: 60000 });
        } catch (we) {
          Alert.alert(
            'Temizleme Hatası',
            (we && we.message) || 'Eski envanter silinemedi. İçe aktarma yine de denenecek.'
          );
        } finally {
          setWiping(false);
        }
      }

      var formData = new FormData();
      formData.append('file', {
        uri: Platform.OS === 'android' ? file.uri : file.uri.replace('file://', ''),
        name: file.name,
        type: file.mimeType,
      });

      var url = sheetName && sheetName.trim()
        ? '/import?sheet=' + encodeURIComponent(sheetName.trim())
        : '/import';

      var res = await api.post(url, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120000, // big sheets take a while
      });

      if (res && res.data) {
        setResult(res.data);
        if (res.data.success) {
          // Let the parent screen refresh its list now that more products exist.
          onComplete(res.data);
        }
      } else {
        Alert.alert('Sunucu Yanıtı', 'Boş yanıt geldi.');
      }
    } catch (e) {
      var status = e && e.response && e.response.status;
      var msg = (e && e.response && e.response.data && e.response.data.message)
            || (e && e.message)
            || 'Yükleme başarısız.';
      Alert.alert('Yükleme Hatası', status ? 'HTTP ' + status + ': ' + msg : msg);
    } finally {
      setBusy(false);
    }
  }, [file, sheetName, wipeFirst, onComplete]);

  const toggleWipeFirst = useCallback(function () {
    if (!wipeFirst) {
      Alert.alert(
        'Önce Tümünü Sil?',
        'Mevcut TÜM ürünler, stok partileri ve hareketler SİLİNECEK. ' +
        'Sonra yeni dosyadan baştan içe aktarılacak. Geri alınamaz. Emin misin?',
        [
          { text: 'Vazgeç', style: 'cancel' },
          { text: 'Tamam, sil ve yeniden yükle', style: 'destructive', onPress: function () { setWipeFirst(true); } },
        ]
      );
    } else {
      setWipeFirst(false);
    }
  }, [wipeFirst]);

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={handleClose}
        contentContainerStyle={styles.modal}
      >
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text variant="titleMedium" style={styles.title}>Excel'den İçe Aktar</Text>
              <Text variant="bodySmall" style={styles.sub}>
                Tedarikçi/şirket stok listesi (.xlsx) — toplu ürün yükleme
              </Text>
            </View>
            <IconButton icon="close" onPress={handleClose} disabled={busy} />
          </View>

          <Divider />

          {/* 1. File picker */}
          <View style={styles.section}>
            <Text variant="labelMedium" style={styles.label}>1. Dosyayı Seç</Text>
            {file ? (
              <View style={styles.fileChip}>
                <Text style={styles.fileName} numberOfLines={1}>📊 {file.name}</Text>
                {file.size ? (
                  <Text style={styles.fileSize}>
                    {Math.round((file.size / 1024) * 10) / 10} KB
                  </Text>
                ) : null}
              </View>
            ) : (
              <Text style={styles.dim}>Henüz dosya seçilmedi.</Text>
            )}
            <Button
              mode={file ? 'outlined' : 'contained'}
              onPress={pickFile}
              icon="file-excel"
              style={styles.pickBtn}
              disabled={busy}
            >
              {file ? 'Dosyayı değiştir' : 'Dosya Seç (.xlsx)'}
            </Button>
          </View>

          {/* 2. Optional sheet override */}
          <View style={styles.section}>
            <Text variant="labelMedium" style={styles.label}>
              2. Sayfa Adı (opsiyonel)
            </Text>
            <TextInput
              value={sheetName}
              onChangeText={setSheetName}
              mode="outlined"
              placeholder='örn. "Stok Tablosu" — boş bırakırsan otomatik seçer'
              style={styles.input}
              disabled={busy}
            />
            <Text style={styles.hint}>
              Boş bırakılırsa "Stok Tablosu" gibi ürün sayfası tercih edilir.
            </Text>
          </View>

          {/* 3. Wipe first option (Sprint 21) */}
          <View style={styles.section}>
            <Text variant="labelMedium" style={styles.label}>
              3. Önce Tümünü Sil
            </Text>
            <Button
              mode={wipeFirst ? 'contained' : 'outlined'}
              onPress={toggleWipeFirst}
              icon={wipeFirst ? 'check-circle' : 'delete-sweep'}
              style={[styles.wipeBtn, wipeFirst && styles.wipeBtnActive]}
              disabled={busy}
              textColor={wipeFirst ? 'white' : '#d32f2f'}
              buttonColor={wipeFirst ? '#d32f2f' : undefined}
            >
              {wipeFirst ? 'Önce silinecek, sonra yüklenecek' : 'Mevcut envanteri sil, yeniden yükle'}
            </Button>
            <Text style={styles.hint}>
              Hatalı içe aktarma sonrası temiz başlangıç için kullan. Geri alınamaz.
            </Text>
          </View>

          {/* 4. Upload */}
          <View style={styles.section}>
            <Button
              mode="contained"
              onPress={uploadFile}
              loading={busy}
              disabled={!file || busy}
              icon="cloud-upload"
              style={styles.uploadBtn}
            >
              {busy
                ? (wiping ? 'Eski envanter siliniyor...' : 'Yükleniyor...')
                : (wipeFirst ? 'Sil + Yükle ve İçe Aktar' : 'Yükle ve İçe Aktar')}
            </Button>
            {busy ? (
              <View style={styles.busyHint}>
                <ActivityIndicator size="small" />
                <Text style={styles.dim}>
                  1500 satırlık bir dosya 30 saniyeyi bulabilir, lütfen kapatma.
                </Text>
              </View>
            ) : null}
          </View>

          {/* 4. Result */}
          {result ? (
            <View style={[styles.resultCard, result.success ? styles.resultOk : styles.resultErr]}>
              <Text variant="titleSmall" style={styles.resultTitle}>
                {result.success ? '✓ İçe Aktarma Tamamlandı' : '✗ İçe Aktarma Başarısız'}
              </Text>
              <Text style={styles.resultLine}>{result.message}</Text>
              {result.sheetUsed ? (
                <Text style={styles.resultLine}>
                  <Text style={styles.resultLabel}>Sayfa: </Text>
                  {result.sheetUsed}
                </Text>
              ) : null}
              <View style={styles.statRow}>
                <Stat label="Yeni"  value={result.created || 0} color="#2e7d32" />
                <Stat label="Güncel" value={result.updated || 0} color="#1565c0" />
                <Stat label="Atlanan" value={result.skipped || 0} color="#999" />
                <Stat label="Hatalı" value={(result.errors || []).length} color="#d32f2f" />
              </View>
              {result.errors && result.errors.length > 0 ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorTitle}>Hatalar (ilk 10):</Text>
                  {result.errors.slice(0, 10).map(function (e, idx) {
                    return <Text key={idx} style={styles.errorLine}>• {e}</Text>;
                  })}
                </View>
              ) : null}
            </View>
          ) : null}

          {/* 5. Footer */}
          <View style={styles.footer}>
            {result && result.success ? (
              <Button
                mode="contained"
                onPress={handleClose}
                icon="check"
                style={styles.doneBtn}
              >
                Bitir
              </Button>
            ) : (
              <Button mode="text" onPress={handleClose} disabled={busy}>
                Vazgeç
              </Button>
            )}
          </View>
        </ScrollView>
      </Modal>
    </Portal>
  );
}

function Stat(props) {
  return (
    <View style={statStyles.box}>
      <Text style={[statStyles.value, { color: props.color }]}>{props.value}</Text>
      <Text style={statStyles.label}>{props.label}</Text>
    </View>
  );
}

const PRIMARY = '#0e6e5c';

const styles = StyleSheet.create({
  modal: {
    backgroundColor: 'white',
    marginHorizontal: 12,
    marginTop: 60,
    marginBottom: 12,
    borderRadius: 16,
    overflow: 'hidden',
    maxHeight: '90%',
  },
  scroll: { paddingBottom: 16 },
  handle: {
    width: 36, height: 4, borderRadius: 2, backgroundColor: '#ddd',
    alignSelf: 'center', marginTop: 8, marginBottom: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
  },
  title: { fontWeight: '700' },
  sub: { color: '#666', marginTop: 2 },
  section: { paddingHorizontal: 16, paddingVertical: 10 },
  label: {
    color: '#666', marginBottom: 6, textTransform: 'uppercase',
    letterSpacing: 0.5, fontSize: 11,
  },
  fileChip: {
    backgroundColor: '#d5e9e3',
    padding: 10,
    borderRadius: 8,
    marginBottom: 8,
  },
  fileName: { fontWeight: '700', color: '#0b584a' },
  fileSize: { color: '#7e57c2', fontSize: 11, marginTop: 2 },
  dim: { color: '#999', fontSize: 12, marginBottom: 8 },
  hint: { color: '#999', fontSize: 11, marginTop: 4 },
  input: { backgroundColor: 'white' },
  pickBtn: { borderRadius: 10 },
  uploadBtn: { borderRadius: 10, backgroundColor: PRIMARY },
  wipeBtn: { borderRadius: 10, borderColor: '#d32f2f' },
  wipeBtnActive: { borderRadius: 10 },
  busyHint: {
    flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 8,
  },
  resultCard: {
    marginHorizontal: 16,
    marginTop: 6,
    padding: 12,
    borderRadius: 10,
    borderLeftWidth: 4,
  },
  resultOk:  { backgroundColor: '#e8f5e9', borderLeftColor: '#2e7d32' },
  resultErr: { backgroundColor: '#ffebee', borderLeftColor: '#d32f2f' },
  resultTitle: { fontWeight: '700', marginBottom: 4 },
  resultLine: { color: '#333', fontSize: 12, marginTop: 2 },
  resultLabel: { fontWeight: '600' },
  statRow: { flexDirection: 'row', marginTop: 10, gap: 8 },
  errorBox: { marginTop: 10 },
  errorTitle: { fontWeight: '700', color: '#b71c1c', fontSize: 12 },
  errorLine: { color: '#b71c1c', fontSize: 11, marginTop: 2 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  doneBtn: { borderRadius: 10 },
});

const statStyles = StyleSheet.create({
  box: { flex: 1, backgroundColor: 'white', borderRadius: 8, padding: 8, alignItems: 'center' },
  value: { fontSize: 18, fontWeight: '800' },
  label: { fontSize: 10, color: '#666', textTransform: 'uppercase' },
});
