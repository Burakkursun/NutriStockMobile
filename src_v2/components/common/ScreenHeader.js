import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';

/**
 * ScreenHeader — universal top bar.
 * Optional left icon (back arrow) and trailing actions (notification, theme).
 * Title is opinionated big + tight tracking for the premium feel.
 */
export default function ScreenHeader({
  title,
  subtitle,
  leftIcon,
  onLeftPress,
  rightActions = [],  // [{ icon, onPress, badgeCount }]
}) {
  const { isDark } = useTheme();
  const iconColor = isDark ? '#f8fafc' : '#0f172a';

  return (
    <View className="px-5 pt-3 pb-4 flex-row items-center justify-between">
      <View className="flex-row items-center flex-1">
        {leftIcon ? (
          <Pressable onPress={onLeftPress} className="mr-3 p-1">
            <MaterialCommunityIcons name={leftIcon} size={24} color={iconColor} />
          </Pressable>
        ) : null}
        <View className="flex-1">
          {subtitle ? (
            <Text className="text-xs text-ink-500 dark:text-ink-400 mb-0.5">{subtitle}</Text>
          ) : null}
          <Text className="text-2xl font-bold text-ink-900 dark:text-ink-50 tracking-tight">
            {title}
          </Text>
        </View>
      </View>

      <View className="flex-row items-center">
        {rightActions.map((a, i) => (
          <Pressable
            key={i}
            onPress={a.onPress}
            className="ml-2 w-10 h-10 rounded-full bg-white dark:bg-elevated-dark items-center justify-center shadow-sm shadow-black/5"
          >
            <MaterialCommunityIcons name={a.icon} size={20} color={iconColor} />
            {a.badgeCount > 0 ? (
              <View className="absolute top-1.5 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-danger items-center justify-center">
                <Text className="text-[10px] font-bold text-white">{a.badgeCount}</Text>
              </View>
            ) : null}
          </Pressable>
        ))}
      </View>
    </View>
  );
}
