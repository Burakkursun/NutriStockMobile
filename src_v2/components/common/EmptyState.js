import React from 'react';
import { View, Text } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

/** Friendly empty state used by lists. Soft, never harsh. */
export default function EmptyState({ icon = 'inbox-outline', title, hint }) {
  return (
    <View className="items-center px-8 py-10">
      <View className="w-16 h-16 rounded-full bg-ink-100 dark:bg-ink-700 items-center justify-center mb-3">
        <MaterialCommunityIcons name={icon} size={28} color="#94a3b8" />
      </View>
      <Text className="text-base font-semibold text-ink-700 dark:text-ink-100">{title}</Text>
      {hint ? (
        <Text className="text-sm text-ink-500 dark:text-ink-400 text-center mt-1">{hint}</Text>
      ) : null}
    </View>
  );
}
