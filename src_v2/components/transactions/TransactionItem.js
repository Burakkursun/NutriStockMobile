import React from 'react';
import { View, Text } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { timeAgo } from '../../utils/formatDate';

/**
 * A single row in the Transactions timeline.
 *
 * Each action type maps to:
 *   • a tone color (success / danger / warning / brand)
 *   • an icon (plus / minus / pencil / trash)
 *   • a localized message (i18n key + interpolation)
 *
 * The left rail uses a colored dot connected to the next item via a thin
 * vertical hairline drawn by the parent screen.
 */
const TYPE_META = {
  add:    { icon: 'plus-thick',    bg: 'bg-emerald-100 dark:bg-emerald-900/40', color: '#059669', dotColor: '#10b981' },
  remove: { icon: 'minus-thick',   bg: 'bg-amber-100 dark:bg-amber-900/40',     color: '#d97706', dotColor: '#f59e0b' },
  edit:   { icon: 'pencil-outline',bg: 'bg-brand-100 dark:bg-brand-700/30',     color: '#6a47ec', dotColor: '#7c5cff' },
  delete: { icon: 'trash-can-outline', bg: 'bg-red-100 dark:bg-red-900/40',     color: '#dc2626', dotColor: '#ef4444' },
};

export default function TransactionItem({ tx, isLast }) {
  const { t, i18n } = useTranslation();
  const meta = TYPE_META[tx.type] || TYPE_META.edit;
  const name = i18n.language === 'tr' ? tx.productNameTr || tx.productName : tx.productName;

  const messageKey =
    tx.type === 'add'    ? 'transactions.added' :
    tx.type === 'remove' ? 'transactions.removed' :
    tx.type === 'edit'   ? 'transactions.edited' :
    'transactions.deleted';

  const message = t(messageKey, { qty: tx.qty, name });

  return (
    <View className="flex-row px-5">
      {/* Left rail: dot + connector */}
      <View className="items-center mr-3" style={{ width: 32 }}>
        <View
          className="w-8 h-8 rounded-full items-center justify-center"
          style={{ backgroundColor: meta.dotColor + '33' }} // 20% opacity bg
        >
          <View
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: meta.dotColor }}
          />
        </View>
        {!isLast ? (
          <View
            className="w-0.5 flex-1 mt-1"
            style={{ backgroundColor: meta.dotColor + '33' }}
          />
        ) : null}
      </View>

      {/* Content card */}
      <View className="flex-1 mb-4 bg-white dark:bg-elevated-dark rounded-2xl px-3 py-3 shadow-sm shadow-black/5">
        <View className="flex-row items-center mb-1">
          <View className={'w-7 h-7 rounded-full items-center justify-center mr-2 ' + meta.bg}>
            <MaterialCommunityIcons name={meta.icon} size={14} color={meta.color} />
          </View>
          <Text className="text-sm font-semibold text-ink-900 dark:text-ink-50 flex-1" numberOfLines={2}>
            {message}
          </Text>
        </View>
        <Text className="text-[11px] text-ink-500 dark:text-ink-400 ml-9">
          {timeAgo(tx.at, i18n.language)}
        </Text>
      </View>
    </View>
  );
}
