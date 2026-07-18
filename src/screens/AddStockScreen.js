import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  View,
  Platform,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import {
  Appbar,
  Text,
  TextInput,
  Button,
  Menu,
} from 'react-native-paper';
import { CameraView, Camera } from 'expo-camera';
import DateTimePicker from '@react-native-community/datetimepicker';
import { api, API_URL } from '../api/client';
import { UNITS, unitLabel } from '../utils/units';
// Faz 4C: GS1-128 tek okutmada GTIN+lot+SKT+miktar ayrıştırma.
import { parseGs1 } from '../utils/gs1';
// Faz 1 (Sprint 1C): kategori önerileri /api/Categories'ten gelir.
import { categoriesApi } from '../api/client';

// ───────────────────────────────────────────────────────────────────
// AddStockScreen — full-screen form replacing the old Add-Stock modal.
//
// After a successful save we navigate to the Inventory tab so the user
// sees the new product land in the list immediately (InventoryScreen
// has a useFocusEffect that re-fetches on focus).
// ───────────────────────────────────────────────────────────────────
export default function AddStockScreen({ navigation }) {
  // Form state
  const [submitting, setSubmitting] = useState(false);
  const [barcode, setBarcode] = useState('');
  // Faz 4C: parti/lot no — GS1-128'den otomatik ya da elle.
  const [lotNumber, setLotNumber] = useState('');
  const [scanInfo, setScanInfo] = useState('');
  const [productName, setProductName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('Litre');
  const [unitPrice, setUnitPrice] = useState('');
  // ─── Sprint 5A ───
  // Per-batch acquisition cost (TL). Separate from unitPrice because the
  // Z-Report needs to know what we PAID (purchasePrice) regardless of what
  // we list it for internally (unitPrice = current inventory value).
  const [purchasePrice, setPurchasePrice] = useState('');
  const [location, setLocation] = useState('');
  const [expirationDate, setExpirationDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showUnitMenu, setShowUnitMenu] = useState(false);
  const [cameraVisible, setCameraVisible] = useState(false);
  const [hasCameraPermission, setHasCameraPermission] = useState(null);
  const [validationError, setValidationError] = useState('');

  // Location autocomplete
  const [knownLocations, setKnownLocations] = useState([]);
  const [locationFocused, setLocationFocused] = useState(false);

  // ─── Sprint 8: optional catalogue (mechanical / industrial) fields ───
  // Tucked into a collapsible "Detaylar" section so non-mechanical users
  // (gıda) aren't bothered with empty inputs they don't need.
  const [sku, setSku]                     = useState('');
  const [brand, setBrand]                 = useState('');
  const [category, setCategory]           = useState('');
  const [subcategory, setSubcategory]     = useState('');
  const [materialType, setMaterialType]   = useState('');
  const [specification, setSpecification] = useState('');
  const [description, setDescription]     = useState('');
  const [advancedExpanded, setAdvancedExpanded] = useState(false);

  // ─── Faz 1 (Sprint 1C): kategori önerileri ───
  // Mevcut kategoriler bir kez yüklenir; yazarken eşleşen ilk 6'sı çip olur.
  const [allCategories, setAllCategories] = useState([]);
  useEffect(function () {
    (async function () {
      try {
        var res = await categoriesApi.get('/');
        if (res && res.data && res.data.success) {
          setAllCategories(res.data.categories || []);
        }
      } catch (e) { /* öneriler opsiyonel — sessiz geç */ }
    })();
  }, []);
  const categorySuggestions = useMemo(function () {
    if (allCategories.length === 0) return [];
    var typed = (category || '').trim().toLocaleLowerCase('tr-TR');
    return allCategories
      .filter(function (c) {
        if (!typed) return true;
        var name = c.name.toLocaleLowerCase('tr-TR');
        return name.indexOf(typed) !== -1 && name !== typed;
      })
      .slice(0, 6);
  }, [allCategories, category]);

  const fetchLocations = useCallback(async () => {
    try {
      const response = await api.get('/locations');
      if (Array.isArray(response.data)) setKnownLocations(response.data);
    } catch (err) {
      console.warn('Could not load locations:', err.message);
    }
  }, []);

  useEffect(() => {
    fetchLocations();
  }, [fetchLocations]);

  useEffect(() => {
    (async () => {
      const { status } = await Camera.requestCameraPermissionsAsync();
      setHasCameraPermission(status === 'granted');
    })();
  }, []);

  const handleBarCodeScanned = ({ data }) => {
    setCameraVisible(false);
    // Faz 4C: GS1-128 ise GTIN + lot + SKT + miktar tek okutmada dolar.
    const g = parseGs1(data);
    if (g.isGs1) {
      setBarcode(g.gtin || data);
      if (g.lot) setLotNumber(g.lot);
      if (g.expiry) setExpirationDate(g.expiry);
      if (typeof g.quantity === 'number' && g.quantity > 0) {
        setQuantity(String(g.quantity));
      }
      const parts = [];
      if (g.gtin) parts.push('GTIN ✓');
      if (g.lot) parts.push('Lot: ' + g.lot);
      if (g.expiry) parts.push('SKT: ' + formatDate(g.expiry));
      if (typeof g.quantity === 'number' && g.quantity > 0) parts.push('Miktar: ' + g.quantity);
      setScanInfo('GS1-128 okundu — ' + (parts.join('  ·  ') || 'alan yok'));
      setValidationError('');
    } else {
      // Düz barkod (EAN-13 vb.) → yalnız barkod alanı.
      setBarcode(data);
      setScanInfo('');
    }
  };

  const filteredLocationSuggestions = useMemo(() => {
    const q = location.trim().toLowerCase();
    if (!locationFocused || knownLocations.length === 0) return [];
    if (!q) return knownLocations.slice(0, 5);
    return knownLocations
      .filter(
        (l) =>
          l.shelfCode.toLowerCase().includes(q) ||
          (l.warehouseName || '').toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [location, knownLocations, locationFocused]);

  const resetForm = () => {
    setBarcode('');
    setLotNumber('');
    setScanInfo('');
    setProductName('');
    setQuantity('');
    setUnit('Litre');
    setUnitPrice('');
    setPurchasePrice('');
    setLocation('');
    setExpirationDate(new Date());
    setValidationError('');
    // Sprint 8: also clear the catalogue fields so the next add starts clean
    setSku('');
    setBrand('');
    setCategory('');
    setSubcategory('');
    setMaterialType('');
    setSpecification('');
    setDescription('');
    // Keep advancedExpanded as-is — once the user opened it for a session,
    // they probably want it open for the next add too.
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const d = new Date(dateString);
    return (
      d.getDate().toString().padStart(2, '0') + '.' +
      (d.getMonth() + 1).toString().padStart(2, '0') + '.' +
      d.getFullYear()
    );
  };

  const handleAddStock = async () => {
    Keyboard.dismiss();

    if (!barcode.trim()) {
      setValidationError('Barkod gerekli (manuel girin veya tarayin).');
      return;
    }
    if (!productName.trim()) {
      setValidationError('Urun adi gerekli.');
      return;
    }
    const parsedQty = parseFloat(quantity);
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setValidationError('Miktar 0dan buyuk bir sayi olmali.');
      return;
    }

    // Unit price is optional. If blank, send 0. If non-numeric, treat as 0
    // and let the backend leave the existing stored price untouched.
    const parsedPrice = parseFloat(unitPrice);
    const finalPrice = Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 0;

    // ─── Sprint 5A ───
    // PurchasePrice = what we actually paid for this batch. When left blank
    // we fall back to the sale UnitPrice so the Z-Report still shows
    // *something* rather than 0 (the backend has the same fallback).
    const parsedPurchase = parseFloat(purchasePrice);
    const finalPurchase = Number.isFinite(parsedPurchase) && parsedPurchase >= 0
      ? parsedPurchase
      : finalPrice;

    const payload = {
      barcode: barcode.trim(),
      name: productName.trim(),
      quantity: parsedQty,
      unit,
      unitPrice: finalPrice,
      purchasePrice: finalPurchase,
      location: location.trim() || 'Genel',
      expirationDate: expirationDate ? expirationDate.toISOString() : null,
      // Faz 4C: parti/lot no (GS1-128'den ya da elle). Boşsa gönderme.
      ...(lotNumber.trim() ? { lotNumber: lotNumber.trim() } : null),

      // Sprint 8: only forward catalogue fields that have a non-empty value.
      // The backend already handles undefined/missing keys gracefully, but
      // omitting them keeps the JSON payload light on mobile networks.
      ...(sku.trim()           ? { sku:           sku.trim()           } : null),
      ...(brand.trim()         ? { brand:         brand.trim()         } : null),
      ...(category.trim()      ? { category:      category.trim()      } : null),
      ...(subcategory.trim()   ? { subcategory:   subcategory.trim()   } : null),
      ...(materialType.trim()  ? { materialType:  materialType.trim()  } : null),
      ...(specification.trim() ? { specification: specification.trim() } : null),
      ...(description.trim()   ? { description:   description.trim()   } : null),
    };

    try {
      setSubmitting(true);
      setValidationError('');

      const response = await api.post('', payload);

      const ok =
        response && response.data &&
        response.data.success === true &&
        Number(response.data.id) >= 1;

      if (!ok) {
        throw new Error(
          (response && response.data && response.data.message) ||
          'Sunucu kaydi dogrulamadi.'
        );
      }

      Alert.alert('Basarili', 'Urun basariyla kaydedildi!', [
        {
          text: 'OK',
          onPress: () => {
            resetForm();
            // Return the user to the inventory list to see their new item
            if (navigation && navigation.navigate) {
              navigation.navigate('Inventory');
            }
          },
        },
      ]);
      // Refresh known locations in case a new shelf was just created
      fetchLocations();
    } catch (err) {
      const status = err && err.response && err.response.status;
      const serverMsg =
        (err && err.response && err.response.data && err.response.data.message) ||
        (err && err.response && err.response.data && err.response.data.error) ||
        (err && err.response && err.response.data && err.response.data.details &&
          (Array.isArray(err.response.data.details)
            ? err.response.data.details.join('\n')
            : err.response.data.details)) ||
        (err && err.message) ||
        'Bilinmeyen hata';

      const friendly =
        status === 400
          ? 'Gecersiz veri:\n' + serverMsg
          : status === 500
          ? 'Sunucu hatasi:\n' + serverMsg
          : !status
          ? 'Backend e ulasilamadi (' + API_URL + ').\nIP ve port dogru mu?\n\n' + serverMsg
          : 'HTTP ' + status + ':\n' + serverMsg;

      Alert.alert('Kayit Basarisiz', friendly);
      setValidationError(friendly);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <Appbar.Header elevated>
        <Appbar.Content title="Add Stock" />
      </Appbar.Header>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.kbWrap}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          {/* Barcode + scan */}
          <View style={styles.barcodeRow}>
            <TextInput
              label="Barcode"
              value={barcode}
              onChangeText={setBarcode}
              mode="outlined"
              style={styles.inputFlex}
            />
            <Button
              mode="contained"
              onPress={() => {
                if (hasCameraPermission) {
                  setCameraVisible(true);
                } else {
                  setValidationError('Kamera izni verilmemis. Telefon ayarlarindan izin verin.');
                }
              }}
              style={styles.scanButton}
            >
              Tara
            </Button>
          </View>

          {cameraVisible && hasCameraPermission ? (
            <View style={styles.cameraWrapper}>
              <CameraView
                style={styles.camera}
                facing="back"
                onBarcodeScanned={handleBarCodeScanned}
              />
              <Button
                mode="contained"
                onPress={() => setCameraVisible(false)}
                style={styles.cameraCloseBtn}
              >
                Cancel
              </Button>
            </View>
          ) : null}

          {scanInfo ? (
            <View style={styles.scanInfoBox}>
              <Text style={styles.scanInfoText}>{scanInfo}</Text>
            </View>
          ) : null}

          {/* Faz 4C: parti/lot no — GS1-128 (10) alanından otomatik dolar. */}
          <TextInput
            label="Parti / Lot No (opsiyonel)"
            value={lotNumber}
            onChangeText={setLotNumber}
            mode="outlined"
            autoCapitalize="characters"
            style={styles.input}
          />

          <TextInput
            label="Product Name"
            value={productName}
            onChangeText={setProductName}
            mode="outlined"
            style={styles.input}
          />

          <TextInput
            label="Quantity"
            value={quantity}
            onChangeText={setQuantity}
            mode="outlined"
            keyboardType="numeric"
            style={styles.input}
          />

          <TextInput
            label="Satış / Birim Fiyat (TL)"
            value={unitPrice}
            onChangeText={setUnitPrice}
            mode="outlined"
            keyboardType="numeric"
            style={styles.input}
            left={<TextInput.Affix text="₺" />}
            placeholder="0.00"
          />

          {/* Sprint 5A — Z-Report'un 'ne aldık' kolonu için */}
          <TextInput
            label="Alış Fiyatı (Birim, TL)"
            value={purchasePrice}
            onChangeText={setPurchasePrice}
            mode="outlined"
            keyboardType="numeric"
            style={styles.input}
            left={<TextInput.Affix text="₺" />}
            placeholder="Boş bırakılırsa satış fiyatı kullanılır"
          />
          <Text style={styles.helperText}>
            Bu partiyi kaça aldığınız — Aylık Z-Raporu burada işlenir.
          </Text>

          {/* Faz 1 (Sprint 1C): tam birim seti — src/utils/units.js tek kaynak */}
          <Menu
            visible={showUnitMenu}
            onDismiss={() => setShowUnitMenu(false)}
            anchor={
              <Button
                mode="outlined"
                onPress={() => setShowUnitMenu(true)}
                style={styles.unitButton}
                icon="ruler"
              >
                Birim: {unitLabel(unit)}
              </Button>
            }
          >
            {UNITS.map(function (u) {
              return (
                <Menu.Item
                  key={u.id}
                  onPress={() => { setUnit(u.id); setShowUnitMenu(false); }}
                  title={u.label}
                />
              );
            })}
          </Menu>

          {/* Location with autocomplete */}
          <TextInput
            label="Location / Shelf (e.g. A-1)"
            value={location}
            onChangeText={setLocation}
            mode="outlined"
            style={styles.input}
            onFocus={() => setLocationFocused(true)}
            onBlur={() => setTimeout(() => setLocationFocused(false), 150)}
            right={
              <TextInput.Icon
                icon="map-marker"
                onPress={() => setLocationFocused(true)}
              />
            }
          />
          {filteredLocationSuggestions.length > 0 ? (
            <View style={styles.suggestionsBox}>
              {filteredLocationSuggestions.map((s, idx) => (
                <TouchableOpacity
                  key={s.shelfCode + '-' + idx}
                  onPress={() => {
                    setLocation(s.shelfCode);
                    setLocationFocused(false);
                    Keyboard.dismiss();
                  }}
                >
                  <View style={styles.suggestionItem}>
                    <Text style={styles.suggestionPrimary}>{s.shelfCode}</Text>
                    <Text style={styles.suggestionSecondary}>{s.warehouseName || '-'}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          <View style={styles.datePickerRow}>
            <Button
              mode="outlined"
              onPress={() => setShowDatePicker(true)}
              style={styles.datePickerBtn}
              icon="calendar"
            >
              {expirationDate ? 'Exp: ' + formatDate(expirationDate.toISOString()) : 'Select Expiration'}
            </Button>
          </View>
          {showDatePicker ? (
            <DateTimePicker
              value={expirationDate}
              mode="date"
              display={Platform.OS === 'ios' ? 'inline' : 'default'}
              onChange={(event, selected) => {
                setShowDatePicker(Platform.OS === 'ios');
                if (selected) setExpirationDate(selected);
              }}
            />
          ) : null}

          {/* ─── Sprint 8: opsiyonel katalog alanları (Mekanik / Endüstriyel) ─── */}
          <TouchableOpacity
            onPress={() => setAdvancedExpanded((v) => !v)}
            style={styles.advancedToggle}
            accessibilityLabel="Daha fazla alan"
          >
            <Text style={styles.advancedToggleText}>
              {advancedExpanded ? '−' : '+'} Daha fazla alan (Marka, Kategori, Ölçü...)
            </Text>
            <Text style={styles.advancedToggleHint}>
              {advancedExpanded
                ? 'Mekanik/endüstri için detaylı katalog bilgisi'
                : 'Mekanik, hırdavat, endüstri kullanıcıları için isteğe bağlı.'}
            </Text>
          </TouchableOpacity>

          {advancedExpanded ? (
            <View style={styles.advancedBlock}>
              <TextInput
                label="Ürün Kodu / SKU (örn. SİY473)"
                value={sku}
                onChangeText={setSku}
                style={styles.input}
                mode="outlined"
                autoCapitalize="characters"
                maxLength={64}
              />
              <TextInput
                label="Marka (örn. BOSCH)"
                value={brand}
                onChangeText={setBrand}
                style={styles.input}
                mode="outlined"
                maxLength={128}
              />
              <TextInput
                label="Kategori (örn. BOYA / FİTTİNGS)"
                value={category}
                onChangeText={setCategory}
                style={styles.input}
                mode="outlined"
                maxLength={128}
              />
              {/* Faz 1 (Sprint 1C): mevcut kategorilerden öneri çipleri —
                  serbest yazım "boya"/"BOYA"/"Boyalar" dağınıklığını önler */}
              {categorySuggestions.length > 0 && (
                <View style={styles.catChipRow}>
                  {categorySuggestions.map(function (c) {
                    return (
                      <TouchableOpacity
                        key={c.name}
                        onPress={function () { setCategory(c.name); }}
                        style={styles.catChip}
                      >
                        <Text style={styles.catChipText}>
                          {c.name} ({c.productCount})
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
              <TextInput
                label="Alt Kategori"
                value={subcategory}
                onChangeText={setSubcategory}
                style={styles.input}
                mode="outlined"
                maxLength={128}
              />
              <TextInput
                label="Malzeme Tipi (örn. SİYAH / GALVANİZ)"
                value={materialType}
                onChangeText={setMaterialType}
                style={styles.input}
                mode="outlined"
                maxLength={128}
              />
              <TextInput
                label={'Ölçü / Specification (örn. 2", DN80, M8x40)'}
                value={specification}
                onChangeText={setSpecification}
                style={styles.input}
                mode="outlined"
                maxLength={128}
              />
              <TextInput
                label="Açıklama"
                value={description}
                onChangeText={setDescription}
                style={[styles.input, styles.descriptionInput]}
                mode="outlined"
                multiline
                numberOfLines={3}
                maxLength={1000}
              />
              <Text style={styles.advancedHint}>
                Bu alanlar opsiyoneldir, boş bırakılabilir. Doldurulanlar Envanter sayfasındaki
                tablo görünümünde gösterilir ve filtre/arama için kullanılabilir.
              </Text>
            </View>
          ) : null}

          {validationError ? (
            <Text style={styles.errorText}>{validationError}</Text>
          ) : null}

          <Button
            mode="contained"
            onPress={handleAddStock}
            style={styles.submitBtn}
            loading={submitting}
            disabled={submitting}
            icon="content-save"
          >
            {submitting ? 'Kaydediliyor...' : 'KAYDET'}
          </Button>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f4f4' },
  kbWrap: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 48 },

  input: { marginBottom: 12 },
  inputFlex: { flex: 1, marginRight: 8 },
  scanButton: { alignSelf: 'center' },
  // Faz 4C: GS1-128 okunduğunda yeşil bilgi bandı.
  scanInfoBox: {
    backgroundColor: '#e6f4ef',
    borderLeftWidth: 4,
    borderLeftColor: '#0e6e5c',
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  scanInfoText: { color: '#0e6e5c', fontWeight: '600', fontSize: 13 },
  barcodeRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  unitButton: { marginBottom: 12, alignSelf: 'flex-start' },
  datePickerRow: { marginBottom: 12 },
  datePickerBtn: { alignSelf: 'flex-start' },
  submitBtn: { marginTop: 12, paddingVertical: 4 },
  errorText: { color: '#d32f2f', marginBottom: 8, textAlign: 'center' },
  helperText: { color: '#666', fontSize: 11, marginTop: -8, marginBottom: 12, marginLeft: 4 },

  // ─── Faz 1 (Sprint 1C): kategori öneri çipleri ───
  catChipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: -6, marginBottom: 12 },
  catChip: {
    backgroundColor: '#d5e9e3', borderRadius: 14,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  catChipText: { color: '#0b584a', fontSize: 12, fontWeight: '600' },

  // ─── Sprint 8: collapsible advanced fields ───
  advancedToggle: {
    backgroundColor: '#d5e9e3',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    marginTop: 4,
    marginBottom: 12,
  },
  advancedToggleText: {
    color: '#0b584a',
    fontWeight: '700',
    fontSize: 14,
  },
  advancedToggleHint: {
    color: '#7e57c2',
    fontSize: 11,
    marginTop: 2,
  },
  advancedBlock: {
    backgroundColor: '#faf7ff',
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e6dffc',
  },
  descriptionInput: {
    minHeight: 80,
  },
  advancedHint: {
    color: '#7e57c2',
    fontSize: 11,
    fontStyle: 'italic',
    marginTop: 4,
  },

  cameraWrapper: {
    alignSelf: 'stretch',
    height: 300,
    marginBottom: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  camera: { flex: 1, width: '100%' },
  cameraCloseBtn: { marginTop: 8, alignSelf: 'center' },

  suggestionsBox: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    marginTop: -8,
    marginBottom: 12,
    backgroundColor: '#fafafa',
    overflow: 'hidden',
  },
  suggestionItem: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e0e0e0',
  },
  suggestionPrimary: { fontWeight: '600', color: '#0b584a' },
  suggestionSecondary: { color: '#666', fontSize: 12 },
});
