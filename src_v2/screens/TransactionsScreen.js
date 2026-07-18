import React, { useMemo } from 'react';
import { View, SectionList, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { format, isToday, isYesterday } from 'date-fns';
import { tr, enUS } from 'date-fns/locale';

import ScreenHeader from '../components/common/ScreenHeader';
import EmptyState from '../components/common/EmptyState';
import TransactionItem from '../components/transactions/TransactionItem';
import { MOCK_TRANSACTIONS } from '../data/mockTransactions';

/**
 * Transactions — chronological history of inventory actions.
 *
 * Layout: a SectionList with one section per calendar day. Section
 * headers read "Today" / "Yesterday" / "21 May 2026" and are styled
 * to feel like calendar dividers — sticky so the user always knows
 * which day they're looking at while scrolling.
 */
export default function TransactionsScreen() {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const locale = i18n.language === 'tr' ? tr : enUS;

  // Group transactions by yyyy-MM-dd. Object preserves insertion order
  // when the source is already sorted descending (most recent first).
  const sections = useMemo(() => {
    const groups = new Map();
    for (const tx of MOCK_TRANSACTIONS) {
      const d = new Date(tx.at);
      const key = format(d, 'yyyy-MM-dd');
      if (!groups.has(key)) {
        let label;
        if (isToday(d)) label = i18n.language === 'tr' ? 'Bugün' : 'Today';
        else if (isYesterday(d)) label = i18n.language === 'tr' ? 'Dün' : 'Yesterday';
        else label = format(d, 'd MMMM', { locale });
        groups.set(key, { title: label, data: [] });
      }
      groups.get(key).data.push(tx);
    }
    return Array.from(groups.values());
  }, [i18n.language, locale]);

  return (
    <View className="flex-1 bg-ink-50 dark:bg-surface-dark" style={{ paddingTop: insets.top }}>
      <ScreenHeader
        title={t('transactions.title')}
        subtitle={MOCK_TRANSACTIONS.length + ' actions'}
      />

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index, section }) => (
          <TransactionItem tx={item} isLast={index === section.data.length - 1} />
        )}
        renderSectionHeader={({ section }) => (
          <View className="bg-ink-50/95 dark:bg-surface-dark/95 px-5 py-2">
            <Text className="text-[11px] font-bold uppercase tracking-widest text-ink-500 dark:text-ink-400">
              {section.title}
            </Text>
          </View>
        )}
        stickySectionHeadersEnabled
        ListEmptyComponent={
          <EmptyState
            icon="timeline-clock-outline"
            title={t('common.empty')}
            hint="No actions yet"
          />
        }
        ListFooterComponent={<View className="h-16" />}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}
