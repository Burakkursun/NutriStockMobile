import React from 'react';
import { View, Text } from 'react-native';

/**
 * Visual grouping for a logical block of fields in a form.
 * Title is small + uppercase + tracked-wide to read like a tag, not a heading,
 * which keeps the form feeling premium and editorial rather than busy.
 */
export default function FormSection({ title, children }) {
  return (
    <View className="mb-5">
      <Text className="text-[11px] font-bold uppercase tracking-widest text-brand-600 dark:text-brand-100 mb-3 px-1">
        {title}
      </Text>
      {children}
    </View>
  );
}
