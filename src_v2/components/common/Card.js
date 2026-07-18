import React from 'react';
import { View } from 'react-native';

/**
 * Card — the visual primitive for all surfaces in the app.
 *
 * Why a custom component vs raw <View className="...">?
 *   1. One place to tweak corner radius / elevation across the app.
 *   2. Hosts the dark-mode aware shadows that NativeWind can't do alone.
 *
 * Pass `tone` to flip the accent border on the left edge:
 *   default | danger | warning | success
 */
export default function Card({ children, className = '', tone = 'default', ...rest }) {
  const accent =
    tone === 'danger'  ? 'border-l-4 border-l-danger' :
    tone === 'warning' ? 'border-l-4 border-l-warning' :
    tone === 'success' ? 'border-l-4 border-l-success' :
    '';

  return (
    <View
      className={
        'bg-white dark:bg-elevated-dark rounded-2xl px-4 py-4 ' +
        'shadow-sm shadow-black/5 ' +
        accent + ' ' + className
      }
      {...rest}
    >
      {children}
    </View>
  );
}
