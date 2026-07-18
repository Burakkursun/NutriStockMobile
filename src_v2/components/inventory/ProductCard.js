import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import Card from '../common/Card';
import Badge from '../common/Badge';
import { formatCurrency } from '../../utils/formatCurrency';
import { daysUntil, shortDate } from '../../utils/formatDate';

/**
 * Inventory product card — the daily-driver row.
 * Left:  large emoji "icon" (placeholder for product photo)
 * Right: title, location/expiry, macro badges, price + qty
 *
 * Styling decisions:
 *   • Macro chips use small Badge variants (protein/carbs/fat) so the
 *     eye instantly maps color→macro across the whole inventory list.
 *   • Quantity is bold/large so the user can scan stock at a glance.
 */
export default function ProductCard({ product, onPress, onLongPress }) {
  const { t, i18n } = useTranslation();
  const name = i18n.language === 'tr' ? product.nameTr || product.name : product.name;

  const days = daysUntil(product.expiresAt);
  const isExpired = days != null && days < 0;
  const expiringSoon = days != null && days >= 0 && days <= 7;
  const isLowStock = product.quantity <= product.minStock;

  const expColor = isExpired
    ? 'text-danger'
    : expiringSoon
    ? 'text-warning'
    : 'text-ink-500 dark:text-ink-400';

  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={300}>
      <Card className="mx-5 mb-3" tone={isLowStock ? 'danger' : 'default'}>
        <View className="flex-row items-center">
          {/* Icon avatar */}
          <View className="w-14 h-14 rounded-2xl bg-ink-100 dark:bg-ink-700 items-center justify-center mr-3">
            <Text style={{ fontSize: 30 }}>{product.icon || '📦'}</Text>
          </View>

          {/* Main info */}
          <View className="flex-1">
            <View className="flex-row items-center">
              <Text
                className="text-base font-bold text-ink-900 dark:text-ink-50 flex-1"
                numberOfLines={1}
              >
                {name}
              </Text>
              <Text className="text-base font-extrabold text-ink-900 dark:text-ink-50 ml-2">
                {formatCurrency(product.price, product.currency || 'USD', i18n.language)}
              </Text>
            </View>

            <Text className={'text-[11px] mt-0.5 ' + expColor}>
              {shortDate(product.expiresAt)}
              {expiringSoon && !isExpired ? ' · ' + days + 'd' : ''}
              {isExpired ? ' · ' + t('dashboard.lowStock.expired') : ''}
            </Text>

            {/* Macros row */}
            <View className="flex-row items-center mt-2" style={{ gap: 6 }}>
              <Badge variant="protein">P {Math.round(product.macros?.protein || 0)}g</Badge>
              <Badge variant="carbs">C {Math.round(product.macros?.carbs || 0)}g</Badge>
              <Badge variant="fat">F {Math.round(product.macros?.fat || 0)}g</Badge>
              <View className="flex-1" />
              <Text
                className={
                  'text-sm font-bold ' +
                  (isLowStock ? 'text-danger' : 'text-ink-700 dark:text-ink-100')
                }
              >
                {product.quantity}{' '}
                <Text className="text-[11px] font-medium text-ink-500 dark:text-ink-400">
                  {product.unit}
                </Text>
              </Text>
            </View>
          </View>
        </View>
      </Card>
    </Pressable>
  );
}
