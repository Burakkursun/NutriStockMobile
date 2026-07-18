import React, { useState } from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';

/**
 * The premium-feel form input used throughout the Add/Edit form.
 *
 * Visual features:
 *   • Floating-style label above (always visible — easier to scan on long forms)
 *   • 2-tone border: brand-purple when focused, neutral otherwise
 *   • Optional left icon for category cue (e.g., cash for price, calendar for date)
 *   • Optional right-side affix (e.g., "g", "kcal", "₺")
 *   • Optional onPress mode that disables editing and just triggers a callback
 *     — used for date picker fields where tapping should open a native picker.
 */
export default function FormInput({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  icon,
  affix,
  onPress,
  multiline,
  error,
}) {
  const [focused, setFocused] = useState(false);
  const { isDark } = useTheme();

  const borderClass = error
    ? 'border-danger'
    : focused
    ? 'border-brand-500'
    : 'border-ink-200 dark:border-ink-700';

  const inner = (
    <View
      className={
        'flex-row items-center rounded-2xl px-3 bg-white dark:bg-elevated-dark border ' +
        borderClass
      }
      style={{ minHeight: multiline ? 96 : 52 }}
    >
      {icon ? (
        <MaterialCommunityIcons
          name={icon}
          size={18}
          color={focused ? '#7c5cff' : isDark ? '#94a3b8' : '#64748b'}
          style={{ marginRight: 8 }}
        />
      ) : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={isDark ? '#64748b' : '#94a3b8'}
        keyboardType={keyboardType}
        multiline={multiline}
        editable={!onPress}
        pointerEvents={onPress ? 'none' : 'auto'}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="flex-1 text-base text-ink-900 dark:text-ink-50"
        style={multiline ? { paddingTop: 12, textAlignVertical: 'top' } : null}
      />
      {affix ? (
        <Text className="text-sm font-semibold text-ink-500 dark:text-ink-400 ml-2">{affix}</Text>
      ) : null}
    </View>
  );

  return (
    <View className="mb-3">
      <Text className="text-[11px] font-semibold uppercase tracking-widest text-ink-500 dark:text-ink-400 mb-1.5">
        {label}
      </Text>
      {onPress ? <Pressable onPress={onPress}>{inner}</Pressable> : inner}
      {error ? (
        <Text className="text-[11px] text-danger mt-1">{error}</Text>
      ) : null}
    </View>
  );
}
