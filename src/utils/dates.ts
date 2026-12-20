import * as Localization from 'expo-localization';
import { t } from '@/i18n';

/**
 * Prefer device calendar setting; on web that is often null, so probe Intl
 * with the runtime default locale before falling back to unset (locale default).
 */
function hour12Option(): boolean | undefined {
  const uses24 = Localization.getCalendars()[0]?.uses24hourClock;
  if (typeof uses24 === 'boolean') return !uses24;

  try {
    const resolved = new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
    }).resolvedOptions();
    if (typeof resolved.hour12 === 'boolean') return resolved.hour12;
    const cycle = resolved.hourCycle;
    if (cycle === 'h23' || cycle === 'h24') return false;
    if (cycle === 'h11' || cycle === 'h12') return true;
  } catch {
    // Intl may be incomplete on some runtimes
  }
  return undefined;
}

function timeOptions(): Intl.DateTimeFormatOptions {
  const hour12 = hour12Option();
  return {
    hour: 'numeric',
    minute: '2-digit',
    ...(hour12 !== undefined ? { hour12 } : {}),
  };
}

export function formatSystemDate(
  date: Date,
  options?: Intl.DateTimeFormatOptions
): string {
  return date.toLocaleDateString(undefined, options);
}

export function formatSystemTime(date: Date): string {
  return date.toLocaleTimeString(undefined, timeOptions());
}

export function formatSystemDateTime(date: Date, includeYear: boolean): string {
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: includeYear ? 'numeric' : undefined,
    ...timeOptions(),
  });
}

export function formatRelativeDate(timestamp: number | null | undefined): string {
  if (timestamp == null) return '';
  const date = new Date(timestamp);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startYesterday = startToday - 24 * 60 * 60 * 1000;
  const time = formatSystemTime(date);

  if (timestamp >= startToday) {
    return `${t('today')}, ${time}`;
  }
  if (timestamp >= startYesterday) {
    return `${t('yesterday')}, ${time}`;
  }
  return formatSystemDateTime(date, date.getFullYear() !== now.getFullYear());
}

export function parseFeedDate(value: string | number | undefined | null): number | null {
  if (value == null || value === '') return null;
  if (typeof value === 'number') {
    return value < 1e12 ? value * 1000 : value;
  }
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}
