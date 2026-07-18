import React from 'react';
import { View, Text, Pressable } from 'react-native';

/**
 * SectionHeading — title + optional subtitle + optional trailing action.
 * Used between major blocks on the Dashboard / Inventory screens.
 */
export default function SectionHeading({ title, subtitle, action }) {
  return (
    <View className="px-5 mt-6 mb-3 flex-row items-end justify-between">
      <View className="flex-1">
        <Text className="text-lg font-bold text-ink-900 dark:text-ink-50 tracking-tight">
          {title}
        </Text>
        {subtitle ? (
          <Text className="text-xs text-ink-500 dark:text-ink-400 mt-0.5">{subtitle}</Text>
        ) : null}
      </View>
      {action ? (
        <Pressable onPress={action.onPress}>
          <Text className="text-sm font-semibold text-brand-600 dark:text-brand-100">
            {action.label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
