import React, { useState, useMemo, useRef, useCallback } from 'react';
import { View, FlatList, Text, ActivityIndicator, RefreshControl, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';

import ScreenHeader from '../components/common/ScreenHeader';
import EmptyState from '../components/common/EmptyState';
import SearchAndFilter from '../components/inventory/SearchAndFilter';
import SwipeableProductRow from '../components/inventory/SwipeableProductRow';
import QuickEditSheet from '../components/inventory/QuickEditSheet';

import { api, API_URL } from '../../src/api/client';
import { daysUntil } from '../utils/formatDate';

/**
 * InventoryScreen v2 (LIVE).
 *
 * Wires to:
 *   • GET    /api/Inventory                — fetch list
 *   • POST   /api/Inventory/{id}/adjust    — swipe +/- delta
 *   • DELETE /api/Inventory/{id}           — soft delete (zeros batches)
 *
 * Backend returns Products without macros yet, so we synthesize plausible
 * defaults (0/0/0/0) and an emoji icon based on the name. When the backend
 * grows macro columns, we can swap the synthesizer for the real fields.
 */
const ICON_BY_NAME = {
  'Süt': '🥛', 'Salça': '🍅', 'Tavuk Göğsü': '🍗', 'Yoğurt': '🥛',
  'Yumurta': '🥚', 'Pirinç': '🍚', 'Zeytinyağı': '🫒', 'Ispanak': '🥬',
};
function decorate(p) {
  return {
    id: p.id,
    name: p.name || '',
    nameTr: p.name || '',
    barcode: p.barcode || '',
    icon: ICON_BY_NAME[(p.name || '').trim()] || '📦',
    category: 'all', // backend has no category yet
    price: Number(p.unitPrice ?? 0),
    currency: 'TRY',
    quantity: Number(p.totalQuantity ?? 0),
    unit: p.unit || '',
    minStock: 5, // backend doesn't return minStock — use a safe default
    expiresAt: p.nearestExpirationDate || null,
    shelfCode: p.shelfCode || '',
    warehouseName: p.warehouseName || '',
    macros: { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  };
}

export default function InventoryScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const sheetRef = useRef(null);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await api.get('/');
      const raw = Array.isArray(res.data) ? res.data : [];
      setItems(raw.map(decorate));
    } catch (e) {
      setError('Backend\'e ulaşılamadı (' + API_URL + ')');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load();
  }, [load]);

  // ─── Filter + search pipeline ───
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((p) => {
      if (q) {
        const hay = (p.name + ' ' + (p.nameTr || '') + ' ' + (p.barcode || '')).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filter === 'all') return true;
      if (filter === 'lowStock')
        return p.quantity <= p.minStock || (daysUntil(p.expiresAt) ?? 999) <= 7;
      // protein/carbs/fat filters — no macros from backend yet, so they no-op.
      // They still feel responsive thanks to the chip highlight.
      return true;
    });
  }, [items, query, filter]);

  // ─── Real API stock adjust ───
  const handleAdjust = useCallback(
    async (product, delta) => {
      // Optimistic
      setItems((prev) =>
        prev.map((p) =>
          p.id === product.id ? { ...p, quantity: Math.max(0, p.quantity + delta) } : p
        )
      );
      try {
        const res = await api.post('/' + product.id + '/adjust', { delta });
        if (res?.data?.success === true) {
          // Reconcile with authoritative server total
          setItems((prev) =>
            prev.map((p) =>
              p.id === product.id ? { ...p, quantity: Number(res.data.newTotal) } : p
            )
          );
        }
      } catch (e) {
        Alert.alert('Hata', e?.response?.data?.message || e?.message || 'Güncelleme başarısız');
        load(); // re-sync from server
      }
    },
    [load]
  );

  const handleQuickEditSave = useCallback((updated) => {
    // Local-only update; backend doesn't have an "edit metadata" endpoint yet.
    setItems((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
  }, []);

  const renderItem = useCallback(
    ({ item }) => (
      <SwipeableProductRow
        product={item}
        onLongPress={() => sheetRef.current?.open(item)}
        onAdjust={handleAdjust}
      />
    ),
    [handleAdjust]
  );

  return (
    <View className="flex-1 bg-ink-50 dark:bg-surface-dark" style={{ paddingTop: insets.top }}>
      <ScreenHeader
        title={t('inventory.title')}
        subtitle={visible.length + ' / ' + items.length}
      />

      {loading && items.length === 0 ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#7c5cff" />
        </View>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          ListHeaderComponent={
            <SearchAndFilter
              query={query}
              onQueryChange={setQuery}
              activeFilter={filter}
              onFilterChange={setFilter}
            />
          }
          stickyHeaderIndices={[0]}
          ListFooterComponent={<View className="h-20" />}
          ListEmptyComponent={
            error ? (
              <EmptyState icon="cloud-off-outline" title={t('common.retry')} hint={error} />
            ) : (
              <EmptyState
                icon="package-variant-closed"
                title={t('common.empty')}
                hint={t('inventory.searchPlaceholder')}
              />
            )
          }
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#7c5cff" />
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      <View className="absolute bottom-2 left-0 right-0 items-center pointer-events-none">
        <Text className="text-[10px] font-medium text-ink-400 dark:text-ink-500 bg-white/70 dark:bg-elevated-dark/70 px-3 py-1 rounded-full">
          {t('inventory.swipeHint')}
        </Text>
      </View>

      <QuickEditSheet ref={sheetRef} onSave={handleQuickEditSave} />
    </View>
  );
}
