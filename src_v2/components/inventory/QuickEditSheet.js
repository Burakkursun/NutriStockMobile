import React, { forwardRef, useMemo, useState, useImperativeHandle, useRef, useEffect } from 'react';
import { View, Text, TextInput, Pressable, Keyboard } from 'react-native';
import { BottomSheetModal, BottomSheetView, BottomSheetBackdrop } from '@gorhom/bottom-sheet';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, THEME } from '../../theme/ThemeProvider';

/**
 * Bottom-sheet "Quick Edit" surface.
 *
 * Triggered by a long-press on a product card. Exposes an imperative API
 * (`ref.current.open(product)` / `close()`) so the parent doesn't have to
 * dance with controlled `visible` state and re-renders.
 *
 * On Save it calls the parent's onSave(updatedProduct). Validation is
 * intentionally light: numeric fields are coerced, blank ones snap back
 * to the original value so a stray tap doesn't zero out a price.
 */
const QuickEditSheet = forwardRef(function QuickEditSheet({ onSave }, ref) {
  const { t, i18n } = useTranslation();
  const { isDark } = useTheme();
  const palette = isDark ? THEME.dark : THEME.light;
  const sheet = useRef(null);

  const [product, setProduct] = useState(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [minStock, setMinStock] = useState('');

  // Imperative open/close API
  useImperativeHandle(ref, () => ({
    open: (p) => {
      setProduct(p);
      const display = i18n.language === 'tr' ? p.nameTr || p.name : p.name;
      setName(display);
      setPrice(String(p.price ?? ''));
      setMinStock(String(p.minStock ?? ''));
      sheet.current?.present();
    },
    close: () => sheet.current?.dismiss(),
  }));

  const snapPoints = useMemo(() => ['50%'], []);

  const handleSave = () => {
    if (!product) return;
    const parsedPrice = parseFloat(price);
    const parsedMin   = parseInt(minStock, 10);
    onSave?.({
      ...product,
      name: name.trim() || product.name,
      price: Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : product.price,
      minStock: Number.isFinite(parsedMin) && parsedMin >= 0 ? parsedMin : product.minStock,
    });
    Keyboard.dismiss();
    sheet.current?.dismiss();
  };

  const renderBackdrop = (props) => (
    <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.4} />
  );

  return (
    <BottomSheetModal
      ref={sheet}
      snapPoints={snapPoints}
      backdropComponent={renderBackdrop}
      backgroundStyle={{ backgroundColor: palette.elevated }}
      handleIndicatorStyle={{ backgroundColor: palette.border }}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
    >
      <BottomSheetView style={{ paddingHorizontal: 20, paddingTop: 8 }}>
        <View className="flex-row items-center mb-4">
          <View className="w-10 h-10 rounded-full bg-brand-100 dark:bg-brand-700/30 items-center justify-center mr-3">
            <MaterialCommunityIcons name="pencil-outline" size={18} color={palette.brand} />
          </View>
          <Text className="text-lg font-bold text-ink-900 dark:text-ink-50 flex-1">
            {t('inventory.quickEdit')}
          </Text>
        </View>

        {/* Name */}
        <Field label={t('form.name')} value={name} onChange={setName} />
        {/* Price */}
        <Field
          label={t('form.price')}
          value={price}
          onChange={setPrice}
          keyboardType="decimal-pad"
          prefix="₺"
        />
        {/* Min stock */}
        <Field
          label="Min Stock"
          value={minStock}
          onChange={setMinStock}
          keyboardType="number-pad"
        />

        <Pressable
          onPress={handleSave}
          className="mt-4 bg-brand-500 rounded-2xl h-12 items-center justify-center shadow-sm shadow-black/10"
        >
          <Text className="text-white font-bold text-base">{t('common.save')}</Text>
        </Pressable>
      </BottomSheetView>
    </BottomSheetModal>
  );
});

/** Compact form field. Local to this file because no other screen needs it. */
function Field({ label, value, onChange, keyboardType, prefix }) {
  const [focused, setFocused] = useState(false);
  return (
    <View className="mb-3">
      <Text className="text-[11px] font-semibold text-ink-500 dark:text-ink-400 mb-1.5 uppercase tracking-wider">
        {label}
      </Text>
      <View
        className={
          'flex-row items-center rounded-2xl px-3 h-12 border ' +
          (focused
            ? 'border-brand-500 bg-white dark:bg-elevated-dark'
            : 'border-ink-200 dark:border-ink-700 bg-white dark:bg-elevated-dark')
        }
      >
        {prefix ? (
          <Text className="text-ink-500 dark:text-ink-400 mr-1.5 font-semibold">{prefix}</Text>
        ) : null}
        <TextInput
          value={value}
          onChangeText={onChange}
          keyboardType={keyboardType}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className="flex-1 text-base text-ink-900 dark:text-ink-50"
        />
      </View>
    </View>
  );
}

export default QuickEditSheet;
