/**
 * formatCurrency('en') -> "$1,234.50"
 * formatCurrency('tr') -> "₺1.234,50"
 *
 * Internally falls back to a manual format if Intl.NumberFormat lacks
 * the locale data on the device (older Android versions).
 */
export function formatCurrency(value, currency = 'USD', locale = 'en') {
  if (value == null || !Number.isFinite(Number(value))) return '—';
  const code = currency === 'TRY' ? 'TRY' : currency;
  const intlLocale = locale === 'tr' ? 'tr-TR' : 'en-US';

  try {
    return new Intl.NumberFormat(intlLocale, {
      style: 'currency',
      currency: code,
      maximumFractionDigits: 2,
      minimumFractionDigits: 2,
    }).format(Number(value));
  } catch {
    const symbol = code === 'TRY' ? '₺' : code === 'EUR' ? '€' : '$';
    return symbol + Number(value).toFixed(2);
  }
}
