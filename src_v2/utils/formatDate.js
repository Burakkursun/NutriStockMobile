import { formatDistanceToNow, differenceInCalendarDays, format } from 'date-fns';
import { tr, enUS } from 'date-fns/locale';

/**
 * Returns a human-readable "X days ago" / "in 3 days" string,
 * localized to the active i18n language.
 */
export function timeAgo(iso, lng = 'en') {
  if (!iso) return '';
  try {
    return formatDistanceToNow(new Date(iso), {
      addSuffix: true,
      locale: lng === 'tr' ? tr : enUS,
    });
  } catch {
    return '';
  }
}

/**
 * Returns the number of calendar days remaining until `iso`.
 * Negative if already in the past.
 */
export function daysUntil(iso) {
  if (!iso) return null;
  try {
    return differenceInCalendarDays(new Date(iso), new Date());
  } catch {
    return null;
  }
}

/** "21.05.2026" — uniform across locales for at-a-glance reading. */
export function shortDate(iso) {
  if (!iso) return '';
  try {
    return format(new Date(iso), 'dd.MM.yyyy');
  } catch {
    return '';
  }
}
