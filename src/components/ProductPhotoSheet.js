import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Image, Alert } from 'react-native';
import { Portal, Modal, Text, Button, ActivityIndicator, IconButton } from 'react-native-paper';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, API_ROOT, AUTH_STORAGE_KEYS } from '../api/client';

// ─────────────────────────────────────────────────────────────────
// Faz 1 (Sprint 1C) — ProductPhotoSheet
//
// Envanter satırındaki kamera ikonundan açılır:
//   • Mevcut fotoğrafı gösterir (yetkili endpoint'ten Bearer header ile)
//   • Kameradan çek / galeriden seç → multipart upload
//   • Kaldır → DELETE
//
// Görsel yetkili GET /api/Inventory/{id}/image ile servis edildiği için
// <Image> kaynağına Authorization header'ı ekliyoruz; `key` içindeki
// versiyon sayacı upload sonrası önbelleği kırar.
// ─────────────────────────────────────────────────────────────────

export default function ProductPhotoSheet(props) {
  const visible = !!props.visible;
  const product = props.product || null;
  const onClose = props.onClose || function () {};
  // Fotoğraf eklendi/silindi — üst liste hasImage'i tazelesin.
  const onChanged = props.onChanged || function () {};

  const [busy, setBusy] = useState(false);
  const [hasImage, setHasImage] = useState(false);
  const [version, setVersion] = useState(0);
  const [token, setToken] = useState(null);

  useEffect(function () {
    if (visible && product) {
      setHasImage(!!product.hasImage);
      setVersion(function (v) { return v + 1; });
      AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).then(setToken).catch(function () {});
    }
  }, [visible, product]);

  if (!product) return null;

  const imageUri = API_ROOT + '/Inventory/' + product.id + '/image?v=' + version;

  async function pickAndUpload(fromCamera) {
    try {
      var perm = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('İzin Gerekli', fromCamera
          ? 'Fotoğraf çekmek için kamera izni ver.'
          : 'Galeriden seçmek için medya izni ver.');
        return;
      }

      var opts = { mediaTypes: ['images'], quality: 0.6, allowsEditing: true, aspect: [1, 1] };
      var result = fromCamera
        ? await ImagePicker.launchCameraAsync(opts)
        : await ImagePicker.launchImageLibraryAsync(opts);

      if (result.canceled || !result.assets || !result.assets[0]) return;

      var asset = result.assets[0];
      setBusy(true);

      var form = new FormData();
      form.append('file', {
        uri: asset.uri,
        name: 'photo.jpg',
        type: 'image/jpeg',
      });

      var res = await api.post('/' + product.id + '/image', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res && res.data && res.data.success) {
        setHasImage(true);
        setVersion(function (v) { return v + 1; });
        onChanged(product.id, true);
      } else {
        Alert.alert('Hata', (res && res.data && res.data.message) || 'Yüklenemedi.');
      }
    } catch (e) {
      var msg = e && e.response && e.response.data && e.response.data.message;
      Alert.alert('Hata', msg || (e && e.message) || 'Fotoğraf yüklenemedi.');
    } finally {
      setBusy(false);
    }
  }

  function confirmRemove() {
    Alert.alert('Fotoğrafı Kaldır', 'Bu ürünün fotoğrafı silinecek. Emin misin?', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Kaldır', style: 'destructive',
        onPress: async function () {
          setBusy(true);
          try {
            var res = await api.delete('/' + product.id + '/image');
            if (res && res.data && res.data.success) {
              setHasImage(false);
              onChanged(product.id, false);
            }
          } catch (e) { /* zaten yoksa da sonuç aynı */ }
          finally { setBusy(false); }
        },
      },
    ]);
  }

  return (
    <Portal>
      <Modal visible={visible} onDismiss={onClose} contentContainerStyle={styles.modal}>
        <View style={styles.header}>
          <Text style={styles.title} numberOfLines={1}>{product.name}</Text>
          <IconButton icon="close" size={20} onPress={onClose} />
        </View>

        <View style={styles.imageBox}>
          {hasImage && token ? (
            <Image
              key={imageUri}
              source={{ uri: imageUri, headers: { Authorization: 'Bearer ' + token } }}
              style={styles.image}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.placeholder}>
              <IconButton icon="image-off-outline" size={42} iconColor="#bbb" />
              <Text style={styles.placeholderText}>Henüz fotoğraf yok</Text>
            </View>
          )}
          {busy && (
            <View style={styles.busyOverlay}>
              <ActivityIndicator color="white" />
            </View>
          )}
        </View>

        <View style={styles.btnRow}>
          <Button mode="contained" icon="camera" onPress={function () { pickAndUpload(true); }}
            disabled={busy} style={styles.btn} compact>
            Çek
          </Button>
          <Button mode="contained-tonal" icon="image-multiple" onPress={function () { pickAndUpload(false); }}
            disabled={busy} style={styles.btn} compact>
            Galeri
          </Button>
          {hasImage && (
            <Button mode="outlined" icon="delete-outline" onPress={confirmRemove}
              disabled={busy} style={styles.btn} textColor="#d32f2f" compact>
              Kaldır
            </Button>
          )}
        </View>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: {
    backgroundColor: 'white',
    marginHorizontal: 24,
    borderRadius: 16,
    padding: 16,
  },
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, fontSize: 16, fontWeight: '700', color: '#1a1a1a' },

  imageBox: {
    height: 240,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#f2f2f2',
    marginTop: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: '100%', height: '100%' },
  placeholder: { alignItems: 'center' },
  placeholderText: { color: '#999', fontSize: 13 },
  busyOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  btnRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  btn: { flex: 1, borderRadius: 10 },
});
