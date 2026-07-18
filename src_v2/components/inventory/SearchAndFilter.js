import React from 'react';
import { View, TextInput, Pressable, ScrollView, Text } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../theme/ThemeProvider';

/**
 * Sticky top region of the Inventory screen:
 *   • debounced-feel search input with magnifier icon
 *   • horizontally-scrolling category/macro filter chips
 *
 * The search & filter state is OWNED BY THE PARENT screen so this
 * component stays presentational. That makes it trivial to drive from
 * URL state, persisted preferences, or a Zustand store later.
 */
export default function SearchAndFilter({
  query,
  onQueryChange,
  activeFilter,
  onFilterChange,
}) {
  const { t } = useTranslation();
  const { isDark } = useTheme();

  // Filter keys map 1:1 to product.category values + a synthetic 'lowStock'.
  const FILTERS = [
    { key: 'all',      icon: 'view-grid-outline' },
    { key: 'protein',  icon: 'food-drumstick' },
    { key: 'carbs',    icon: 'rice' },
    { key: 'fat',      icon: 'oil' },
    { key: 'lowStock', icon: 'alert-decagram-outline' },
  ];

  return (
    <View className="px-5 pt-1 pb-3 bg-ink-50 dark:bg-surface-dark">
      {/* Search box */}
      <View className="flex-row items-center bg-white dark:bg-elevated-dark rounded-2xl px-3 h-12 shadow-sm shadow-black/5">
        <MaterialCommunityIcons name="magnify" size={20} color={isDark ? '#94a3b8' : '#64748b'} />
        <TextInput
          value={query}
          onChangeText={onQueryChange}
          placeholder={t('inventory.searchPlaceholder')}
          placeholderTextColor={isDark ? '#64748b' : '#94a3b8'}
          className="flex-1 ml-2 text-base text-ink-900 dark:text-ink-50"
          autoCorrect={false}
          autoCapitalize="none"
        />
        {query ? (
          <Pressable onPress={() => onQueryChange('')} hitSlop={8}>
            <MaterialCommunityIcons name="close-circle" size={18} color="#94a3b8" />
          </Pressable>
        ) : null}
      </View>

      {/* Filter chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: 12, paddingRight: 4 }}
      >
        {FILTERS.map((f) => {
          const active = activeFilter === f.key;
          return (
            <Pressable
              key={f.key}
              onPress={() => onFilterChange(f.key)}
              className={
                'flex-row items-center mr-2 px-3 h-9 rounded-full border ' +
                (active
                  ? 'bg-brand-500 border-brand-500'
                  : 'bg-white dark:bg-elevated-dark border-ink-200 dark:border-ink-700')
              }
            >
              <MaterialCommunityIcons
                name={f.icon}
                size={14}
                color={active ? '#ffffff' : isDark ? '#94a3b8' : '#64748b'}
              />
              <Text
                className={
                  'ml-1.5 text-xs font-semibold ' +
                  (active ? 'text-white' : 'text-ink-700 dark:text-ink-100')
                }
              >
                {t('inventory.filters.' + f.key)}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
