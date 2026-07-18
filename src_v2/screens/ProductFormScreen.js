import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Alert,
  TouchableOpacity,
  Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { CameraView, Camera } from 'expo-camera';

import ScreenHeader from '../components/common/ScreenHeader';
import FormInput from '../components/form/FormInput';
import FormSection from '../components/form/FormSection';
import { shortDate } from '../utils/formatDate';
import { api, API_URL } from '../../src/api/client';

/**
 * Add Product — full-featured form that mirrors the original screen's power
 * (barcode scan + location autocomplete + unit picker) with the new premium
 * NativeWind styling.
 *
 * Sections:
 *   1. Identity     — barcode (with scan button) + name + unit
 *   2. Basics       — price + quantity
 *   3. Location     — shelf/location with autocomplete from /api/Inventory/locations
 *   4. Nutrition    — kcal / protein / carbs / fat
 *   5. Shelf life   — expiration date
 *
 * REAL backend POST: handleSave hits /api/Inventory using the shared axios
 * client. Validates barcode + name + quantity (the backend's hard requirements).
 * Macros + price + location are optional — blank gets sent as 0/"Genel".
 */
const UNITS = ['Litre', 'Kg', 'Piece'];

export default function ProductFormScreen({ navigation }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  // ─── Form state ───
  const [barcode, setBarcode] = useState('');
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('Kg');
  const [unitMenuOpen, setUnitMenuOpen] = useState(false);

  const [price, setPrice] = useState('');
  const [quantity, setQuantity] = useState('');

  const [location, setLocation] = useState('');
  const [locationFocused, setLocationFocused] = useState(false);
  const [knownLocations, setKnownLocations] = useState([]);

  const [kcal, setKcal] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');

  const [expiresAt, setExpiresAt] = useState(new Date(Date.now() + 7 * 86400000));
  const [showPicker, setShowPicker] = useState(false);

  // Camera scan modal state
  const [cameraVisible, setCameraVisible] = useState(false);
  const [hasCameraPermission, setHasCameraPermission] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // ─── Side-effects ───
  useEffect(() => {
    // ask once on mount so the user doesn't see a permission prompt mid-flow
    (async () => {
      try {
        const { status } = await Camera.requestCameraPermissionsAsync();
        setHasCameraPermission(status === 'granted');
      } catch {}
    })();
  }, []);

  const fetchLocations = useCallback(async () => {
    try {
      const res = await api.get('/locations');
      if (Array.isArray(res.data)) setKnownLocations(res.data);
    } catch (e) {
      // Soft fail — autocomplete just stays empty
    }
  }, []);

  useEffect(() => { fetchLocations(); }, [fetchLocations]);

  // ─── Autocomplete filtering ───
  const locationSuggestions = useMemo(() => {
    if (!locationFocused || knownLocations.length === 0) return [];
    const q = location.trim().toLowerCase();
    if (!q) return knownLocations.slice(0, 5);
    return knownLocations
      .filter((l) =>
        (l.shelfCode || '').toLowerCase().includes(q) ||
        (l.warehouseName || '').toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [locationFocused, knownLocations, location]);

  // ─── Save handler ───
  const handleSave = async () => {
    Keyboard.dismiss();
    setFormError('');

    if (!barcode.trim()) {
      setFormError('Barkod gerekli — manuel girebilir veya Tara tuşuna basabilirsin.');
      return;
    }
    if (!name.trim()) {
      setFormError('Ürün adı gerekli.');
      return;
    }
    const parsedQty = parseFloat(quantity);
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setFormError('Miktar 0\'dan büyük bir sayı olmalı.');
      return;
    }

    // Optional fields: send 0 if blank/invalid; backend handles defaults.
    const num = (s) => {
      const v = parseFloat(s);
      return Number.isFinite(v) && v >= 0 ? v : 0;
    };

    const payload = {
      barcode: barcode.trim(),
      name: name.trim(),
      quantity: parsedQty,
      unit,
      unitPrice: num(price),
      location: location.trim() || 'Genel',
      expirationDate: expiresAt.toISOString(),
      // Macros: backend AddStockCommand doesn't accept them yet — silently
      // dropped here to avoid a 400. When the backend learns about macros,
      // we can spread these in.
    };

    try {
      setSubmitting(true);
      console.log('[AddStock] POST', API_URL, JSON.stringify(payload));
      // Trailing slash variant: axios baseURL ending in /Inventory + empty path
      // sometimes hits weird CORS preflight on iOS; '/' is safer.
      const res = await api.post('/', payload);
      console.log('[AddStock] resp', res?.status, JSON.stringify(res?.data));
      const ok = res?.data?.success === true && Number(res?.data?.id) >= 1;
      if (!ok) throw new Error(res?.data?.message || 'Sunucu kaydı doğrulamadı.');

      Alert.alert('Başarılı', 'Ürün kaydedildi.', [
        {
          text: 'OK',
          onPress: () => {
            // Reset form, then bounce to Inventory so user sees the new row
            setBarcode(''); setName(''); setUnit('Kg'); setPrice(''); setQuantity('');
            setLocation(''); setKcal(''); setProtein(''); setCarbs(''); setFat('');
            setExpiresAt(new Date(Date.now() + 7 * 86400000));
            navigation?.navigate?.('Inventory');
          },
        },
      ]);
      fetchLocations(); // a new shelf may have been auto-created
    } catch (err) {
      const status = err?.response?.status;
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        (Array.isArray(err?.response?.data?.details) && err.response.data.details.join('\n')) ||
        err?.message ||
        'Bilinmeyen hata';
      const friendly = !status
        ? 'Backend\'e ulaşılamadı (' + API_URL + ').\nIP doğru mu?\n\n' + msg
        : 'HTTP ' + status + ':\n' + msg;
      Alert.alert('Kayıt Başarısız', friendly);
      setFormError(friendly);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View className="flex-1 bg-ink-50 dark:bg-surface-dark" style={{ paddingTop: insets.top }}>
      <ScreenHeader title={t('form.addProduct')} />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 140 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* SECTION 1 — Identity */}
          <FormSection title="Identity">
            {/* Barcode + scan — single clean input with adjacent scan button */}
            <View className="mb-3">
              <Text className="text-[11px] font-semibold uppercase tracking-widest text-ink-500 dark:text-ink-400 mb-1.5">
                Barcode
              </Text>
              <View className="flex-row items-start" style={{ gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <FormInput
                    label=""
                    value={barcode}
                    onChangeText={setBarcode}
                    placeholder="8690..."
                    icon="barcode"
                    keyboardType="number-pad"
                  />
                </View>
                <Pressable
                  onPress={() => {
                    if (hasCameraPermission) setCameraVisible(true);
                    else Alert.alert('Kamera', 'Kamera izni verilmemiş.');
                  }}
                  className="h-[52px] mt-[18px] px-4 bg-brand-500 rounded-2xl items-center justify-center flex-row shadow-sm shadow-brand-500/30"
                >
                  <MaterialCommunityIcons name="line-scan" size={18} color="#fff" />
                  <Text className="ml-1 text-white font-bold text-sm">Tara</Text>
                </Pressable>
              </View>
            </View>

            <FormInput
              label={t('form.name')}
              value={name}
              onChangeText={setName}
              placeholder="Chicken Breast"
              icon="package-variant-closed"
            />

            {/* Unit picker */}
            <View className="mb-3">
              <Text className="text-[11px] font-semibold uppercase tracking-widest text-ink-500 dark:text-ink-400 mb-1.5">
                Unit
              </Text>
              <View className="flex-row" style={{ gap: 8 }}>
                {UNITS.map((u) => {
                  const active = unit === u;
                  return (
                    <Pressable
                      key={u}
                      onPress={() => setUnit(u)}
                      className={
                        'flex-1 h-[52px] rounded-2xl border items-center justify-center ' +
                        (active
                          ? 'bg-brand-500 border-brand-500'
                          : 'bg-white dark:bg-elevated-dark border-ink-200 dark:border-ink-700')
                      }
                    >
                      <Text
                        className={
                          'text-sm font-bold ' +
                          (active ? 'text-white' : 'text-ink-700 dark:text-ink-100')
                        }
                      >
                        {u}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </FormSection>

          {/* Camera modal */}
          {cameraVisible && hasCameraPermission ? (
            <View className="mb-4 rounded-2xl overflow-hidden" style={{ height: 280 }}>
              <CameraView
                style={{ flex: 1 }}
                facing="back"
                onBarcodeScanned={({ data }) => {
                  setBarcode(data);
                  setCameraVisible(false);
                }}
              />
              <Pressable
                onPress={() => setCameraVisible(false)}
                className="absolute bottom-3 self-center bg-black/70 px-4 py-2 rounded-full"
                style={{ left: 0, right: 0, alignItems: 'center' }}
              >
                <Text className="text-white font-semibold">Cancel</Text>
              </Pressable>
            </View>
          ) : null}

          {/* SECTION 2 — Basics */}
          <FormSection title="Basics">
            <View className="flex-row" style={{ gap: 10 }}>
              <View style={{ flex: 1 }}>
                <FormInput
                  label={t('form.price')}
                  value={price}
                  onChangeText={setPrice}
                  placeholder="0.00"
                  icon="cash"
                  keyboardType="decimal-pad"
                  affix="₺"
                />
              </View>
              <View style={{ flex: 1 }}>
                <FormInput
                  label={t('form.quantity')}
                  value={quantity}
                  onChangeText={setQuantity}
                  placeholder="0"
                  icon="weight-kilogram"
                  keyboardType="decimal-pad"
                  affix={unit}
                />
              </View>
            </View>
          </FormSection>

          {/* SECTION 3 — Location with autocomplete */}
          <FormSection title="Location">
            <View>
              <FormInput
                label="Shelf / Location"
                value={location}
                onChangeText={(v) => { setLocation(v); setLocationFocused(true); }}
                placeholder="e.g. A-1"
                icon="map-marker-outline"
              />
              {locationSuggestions.length > 0 ? (
                <View className="-mt-2 mb-3 rounded-2xl border border-ink-200 dark:border-ink-700 bg-white dark:bg-elevated-dark overflow-hidden">
                  {locationSuggestions.map((s, idx) => (
                    <TouchableOpacity
                      key={(s.shelfCode || '') + '-' + idx}
                      onPress={() => {
                        setLocation(s.shelfCode || '');
                        setLocationFocused(false);
                        Keyboard.dismiss();
                      }}
                      className="px-3 py-2.5 flex-row items-center border-b border-ink-100 dark:border-ink-700"
                    >
                      <MaterialCommunityIcons name="map-marker" size={14} color="#7c5cff" />
                      <Text className="ml-2 text-sm font-semibold text-ink-900 dark:text-ink-50">
                        {s.shelfCode}
                      </Text>
                      <Text className="ml-2 text-[11px] text-ink-500 dark:text-ink-400">
                        {s.warehouseName || '—'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : null}
            </View>
          </FormSection>

          {/* SECTION 4 — Nutrition (optional) */}
          <FormSection title="Nutrition (optional)">
            <FormInput
              label={t('form.calories')}
              value={kcal}
              onChangeText={setKcal}
              placeholder="0"
              icon="fire"
              keyboardType="number-pad"
              affix="kcal"
            />
            <View className="flex-row" style={{ gap: 10 }}>
              <View style={{ flex: 1 }}>
                <FormInput label={t('form.protein')} value={protein} onChangeText={setProtein} placeholder="0" keyboardType="decimal-pad" affix="g" />
              </View>
              <View style={{ flex: 1 }}>
                <FormInput label={t('form.carbs')} value={carbs} onChangeText={setCarbs} placeholder="0" keyboardType="decimal-pad" affix="g" />
              </View>
              <View style={{ flex: 1 }}>
                <FormInput label={t('form.fat')} value={fat} onChangeText={setFat} placeholder="0" keyboardType="decimal-pad" affix="g" />
              </View>
            </View>
          </FormSection>

          {/* SECTION 5 — Shelf life */}
          <FormSection title="Shelf Life">
            <FormInput
              label={t('form.expiration')}
              value={shortDate(expiresAt.toISOString())}
              icon="calendar"
              onPress={() => setShowPicker(true)}
            />
            {showPicker ? (
              <DateTimePicker
                value={expiresAt}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                onChange={(event, selected) => {
                  setShowPicker(Platform.OS === 'ios');
                  if (selected) setExpiresAt(selected);
                }}
              />
            ) : null}
          </FormSection>

          {formError ? (
            <View className="mb-4 px-3 py-2.5 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/60 rounded-xl">
              <Text className="text-sm text-danger">{formError}</Text>
            </View>
          ) : null}
        </ScrollView>

        {/* Floating Save */}
        <View
          className="absolute left-0 right-0 px-5"
          style={{ bottom: insets.bottom + 12 }}
          pointerEvents="box-none"
        >
          <Pressable
            onPress={handleSave}
            disabled={submitting}
            className={
              'flex-row items-center justify-center rounded-2xl h-14 shadow-lg shadow-brand-500/40 ' +
              (submitting ? 'bg-brand-700 opacity-80' : 'bg-brand-500')
            }
          >
            <MaterialCommunityIcons name="content-save-outline" size={20} color="#fff" />
            <Text className="ml-2 text-white font-bold text-base">
              {submitting ? 'Kaydediliyor...' : t('common.save')}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
