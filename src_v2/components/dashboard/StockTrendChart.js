import React from 'react';
import { View, Text, Dimensions } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { useTranslation } from 'react-i18next';
import Card from '../common/Card';
import { useTheme, THEME } from '../../theme/ThemeProvider';

/**
 * 7-day stock trend line chart powered by react-native-chart-kit.
 *
 * Why chart-kit and not Victory?
 *   • chart-kit ships pure JS + react-native-svg — no native bridge work
 *   • smaller bundle, fewer config landmines on Expo SDK 54
 *   • we don't need bullet/treemap/etc. — just a smooth line
 *
 * Pass any { labels[], data[] } shape; defaults render gracefully.
 */
export default function StockTrendChart({ labels = [], data = [] }) {
  const { t } = useTranslation();
  const { isDark } = useTheme();
  const palette = isDark ? THEME.dark : THEME.light;

  // Card padding (px-4 = 16) ×2 + a little safety
  const screenWidth = Dimensions.get('window').width;
  const chartWidth = Math.max(280, screenWidth - 40 - 16);

  return (
    <Card className="mx-5 mt-2">
      <View className="mb-2">
        <Text className="text-base font-bold text-ink-900 dark:text-ink-50">
          {t('dashboard.trend.title')}
        </Text>
        <Text className="text-xs text-ink-500 dark:text-ink-400 mt-0.5">
          {t('dashboard.trend.subtitle')}
        </Text>
      </View>

      <LineChart
        data={{ labels, datasets: [{ data }] }}
        width={chartWidth}
        height={180}
        withInnerLines={false}
        withOuterLines={false}
        withVerticalLabels
        withHorizontalLabels={false}
        withDots
        withShadow={false}
        bezier
        fromZero={false}
        chartConfig={{
          backgroundGradientFrom: palette.elevated,
          backgroundGradientTo: palette.elevated,
          decimalPlaces: 0,
          color: (opacity = 1) =>
            // Brand purple
            isDark
              ? `rgba(157, 131, 255, ${opacity})`
              : `rgba(124, 92, 255, ${opacity})`,
          labelColor: () => palette.textMuted,
          propsForDots: {
            r: '4',
            strokeWidth: '2',
            stroke: palette.brand,
          },
          propsForBackgroundLines: { stroke: 'transparent' },
        }}
        style={{
          marginVertical: 4,
          marginLeft: -24, // chart-kit pads heavily on the left when y-labels hidden
          borderRadius: 16,
        }}
      />
    </Card>
  );
}
