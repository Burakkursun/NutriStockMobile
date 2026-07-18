import React from 'react';
import { View, Text } from 'react-native';

/**
 * Badge — small chip used for macros (P/C/F), categories, status.
 * Variants map to semantic colors so the look stays consistent.
 */
const VARIANTS = {
  default: 'bg-ink-100 dark:bg-ink-700',
  brand:   'bg-brand-100 dark:bg-brand-700/30',
  protein: 'bg-emerald-100 dark:bg-emerald-900/40',
  carbs:   'bg-amber-100 dark:bg-amber-900/40',
  fat:     'bg-rose-100 dark:bg-rose-900/40',
  danger:  'bg-red-100 dark:bg-red-900/40',
  warning: 'bg-amber-100 dark:bg-amber-900/40',
};
const TEXT = {
  default: 'text-ink-700 dark:text-ink-100',
  brand:   'text-brand-700 dark:text-brand-100',
  protein: 'text-emerald-700 dark:text-emerald-200',
  carbs:   'text-amber-700 dark:text-amber-200',
  fat:     'text-rose-700 dark:text-rose-200',
  danger:  'text-red-700 dark:text-red-200',
  warning: 'text-amber-700 dark:text-amber-200',
};

export default function Badge({ children, variant = 'default', className = '' }) {
  return (
    <View className={'px-2.5 py-1 rounded-full ' + VARIANTS[variant] + ' ' + className}>
      <Text className={'text-[11px] font-semibold ' + TEXT[variant]}>
        {children}
      </Text>
    </View>
  );
}
