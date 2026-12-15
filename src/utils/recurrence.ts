import type { RecurrenceFrequency, RecurringRule } from '@/types';

export const RECURRENCE_OPTIONS: RecurrenceFrequency[] = ['daily', 'weekly', 'monthly'];

export const RECURRENCE_LABELS: Record<RecurrenceFrequency, string> = {
  daily: 'Every day',
  weekly: 'Every week',
  monthly: 'Every month',
};

/** Upper bound on occurrences created in one run, so a very old rule cannot run away. */
export const MAX_OCCURRENCES_PER_RUN = 400;

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

/**
 * The occurrence after `prev`. Monthly rules keep `anchorDay` (the first occurrence's day of
 * month) and clamp it to the month's last day: 31 Jan → 29 Feb → 31 Mar.
 */
export function nextOccurrence(prev: Date, freq: RecurrenceFrequency, anchorDay: number): Date {
  const next = new Date(prev);
  if (freq === 'daily') {
    next.setDate(next.getDate() + 1);
  } else if (freq === 'weekly') {
    next.setDate(next.getDate() + 7);
  } else {
    const year = prev.getFullYear() + (prev.getMonth() === 11 ? 1 : 0);
    const month = (prev.getMonth() + 1) % 12;
    next.setFullYear(year, month, Math.min(anchorDay, daysInMonth(year, month)));
  }
  return next;
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Every occurrence after the rule's `lastDate` up to the end of `now`'s day. With no `lastDate`
 * yet, the first occurrence is `anchorDate` itself (the chosen start date).
 */
export function dueOccurrences(
  rule: Pick<RecurringRule, 'frequency' | 'anchorDate' | 'lastDate'>,
  now: Date
): Date[] {
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  const anchorDay = rule.anchorDate.getDate();
  const dates: Date[] = [];
  let next = rule.lastDate
    ? nextOccurrence(rule.lastDate, rule.frequency, anchorDay)
    : new Date(rule.anchorDate);
  while (next <= endOfToday && dates.length < MAX_OCCURRENCES_PER_RUN) {
    dates.push(next);
    next = nextOccurrence(next, rule.frequency, anchorDay);
  }
  return dates;
}

/**
 * The date the next copy will be created: the first due date if any are pending (created on the
 * next app open), otherwise the first one after today. Null for a stopped rule.
 */
export function nextDueDate(
  rule: Pick<RecurringRule, 'frequency' | 'anchorDate' | 'lastDate' | 'active'>
): Date | null {
  if (!rule.active) return null;
  if (!rule.lastDate) return new Date(rule.anchorDate);
  return nextOccurrence(rule.lastDate, rule.frequency, rule.anchorDate.getDate());
}

/** Local calendar day as YYYY-MM-DD; used in generated transaction ids. */
export function dayKey(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}
