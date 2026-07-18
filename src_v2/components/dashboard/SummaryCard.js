import React from 'react';
import { View, Text } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Card from '../common/Card';
import { useTheme } from '../../theme/ThemeProvider';

/**
 * Dashboard summary card — big number on top, label below, soft icon chip.
 * Used for both "Inventory Value" and "Macro Summary".
 *
 * Props:
 *   • title      — small caption above the value
 *   • value      — primary display string (already formatted)
 *   • subtitle   — small caption beneath the value
 *   • icon       — MaterialCommunityIcons name
 *   • accent     — 'brand' | 'success' | 'warning' | 'danger'  (icon chip tint)
 *   • children   — optional ReactNode rendered under subtitle (e.g. mini macros row)
 */
export default function SummaryCard({
  title,
  value,
  subtitle,
  icon = 'cash-multiple',
  accent = 'brand',
  children,
}) {
  const { isDark } = useTheme();
  const accentBg = {
    brand:   isDark ? 'bg-brand-700/30' : 'bg-brand-100',
    success: isDark ? 'bg-emerald-900/40' : 'bg-emerald-100',
    warning: isDark ? 'bg-amber-900/40'   : 'bg-amber-100',
    danger:  isDark ? 'bg-red-900/40'     : 'bg-red-100',
  }[accent];
  const accentIcon = {
    brand:   isDark ? '#c4b5fd' : '#6a47ec',
    success: isDark ? '#34d399' : '#059669',
    warning: isDark ? '#fbbf24' : '#d97706',
    danger:  isDark ? '#f87171' : '#dc2626',
  }[accent];

  return (
    <Card className="flex-1">
      <View className="flex-row items-start justify-between mb-3">
        <Text className="text-xs font-medium text-ink-500 dark:text-ink-400 flex-1">
          {title}
        </Text>
        <View className={'w-9 h-9 rounded-full items-center justify-center ' + accentBg}>
          <MaterialCommunityIcons name={icon} size={18} color={accentIcon} />
        </View>
      </View>
      <Text
        className="text-[24px] font-extrabold text-ink-900 dark:text-ink-50 tracking-tight"
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
      {subtitle ? (
        <Text className="text-xs text-ink-500 dark:text-ink-400 mt-1">{subtitle}</Text>
      ) : null}
      {children ? <View className="mt-3">{children}</View> : null}
    </Card>
  );
}
