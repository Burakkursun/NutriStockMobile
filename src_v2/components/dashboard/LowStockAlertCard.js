import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { daysUntil, shortDate } from '../../utils/formatDate';

/**
 * Horizontally-scrolled card surfacing items at risk:
 *   • already expired (red)
 *   • expiring in ≤ 7 days (orange)
 *
 * Compact format on purpose — the user scrolls horizontally to triage.
 */
export default function LowStockAlertCard({ product, onPress }) {
  const { t, i18n } = useTranslation();
  const days = daysUntil(product.expiresAt);
  const isExpired = days != null && days < 0;
  const tone = isExpired ? 'danger' : 'warning';

  const ring =
    tone === 'danger'
      ? 'border-red-200 dark:border-red-800/60 bg-red-50/70 dark:bg-red-900/15'
      : 'border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-900/15';
  const dot = tone === 'danger' ? 'bg-danger' : 'bg-warning';
  const iconColor = tone === 'danger' ? '#dc2626' : '#d97706';

  const name = i18n.language === 'tr' ? product.nameTr || product.name : product.name;

  const daysLabel = isExpired
    ? t('dashboard.lowStock.expired')
    : days === 1
    ? t('dashboard.lowStock.dayLeft')
    : t('dashboard.lowStock.daysLeft', { count: days });

  return (
    <Pressable
      onPress={onPress}
      className={'mr-3 w-[200px] rounded-2xl border px-4 py-3 ' + ring}
    >
      <View className="flex-row items-center mb-2">
        <View className={'w-2 h-2 rounded-full mr-2 ' + dot} />
        <MaterialCommunityIcons name="clock-alert-outline" size={14} color={iconColor} />
        <Text className="text-[11px] font-semibold text-ink-700 dark:text-ink-100 ml-1">
          {daysLabel}
        </Text>
      </View>

      <View className="flex-row items-center">
        <Text style={{ fontSize: 28 }} className="mr-2">{product.icon || '📦'}</Text>
        <View className="flex-1">
          <Text className="text-sm font-bold text-ink-900 dark:text-ink-50" numberOfLines={1}>
            {name}
          </Text>
          <Text className="text-[11px] text-ink-500 dark:text-ink-400">
            {product.quantity} {product.unit} · {shortDate(product.expiresAt)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
