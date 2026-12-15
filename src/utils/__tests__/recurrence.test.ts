import {
  dayKey,
  nextDueDate,
  dueOccurrences,
  MAX_OCCURRENCES_PER_RUN,
  nextOccurrence,
  startOfDay,
} from '@utils/recurrence';

const d = (y: number, m: number, day: number): Date => new Date(y, m - 1, day, 10, 0, 0);

describe('nextOccurrence', () => {
  it('daily_adds_one_day_across_month_end', () => {
    expect(nextOccurrence(d(2026, 12, 31), 'daily', 31)).toEqual(d(2027, 1, 1));
  });

  it('weekly_adds_seven_days', () => {
    expect(nextOccurrence(d(2026, 12, 28), 'weekly', 28)).toEqual(d(2027, 1, 4));
  });

  it('monthly_keeps_day_and_rolls_year', () => {
    expect(nextOccurrence(d(2026, 12, 5), 'monthly', 5)).toEqual(d(2027, 1, 5));
  });

  it('monthly_clamps_to_month_end_then_returns_to_anchor_day', () => {
    const feb = nextOccurrence(d(2028, 1, 31), 'monthly', 31);
    expect(feb).toEqual(d(2028, 2, 29));
    expect(nextOccurrence(feb, 'monthly', 31)).toEqual(d(2028, 3, 31));
    expect(nextOccurrence(d(2027, 1, 31), 'monthly', 31)).toEqual(d(2027, 2, 28));
  });
});

describe('dueOccurrences', () => {
  const rule = (frequency: 'daily' | 'weekly' | 'monthly', last: Date) => ({
    frequency,
    anchorDate: last,
    lastDate: last,
  });

  it('nothing_due_when_up_to_date', () => {
    expect(dueOccurrences(rule('monthly', d(2026, 12, 14)), d(2026, 12, 20))).toEqual([]);
  });

  it('catches_up_all_missed_daily_including_today', () => {
    const dates = dueOccurrences(rule('daily', d(2026, 12, 11)), new Date(2026, 11, 14, 1, 0));
    expect(dates).toEqual([d(2026, 12, 12), d(2026, 12, 13), d(2026, 12, 14)]);
  });

  it('catches_up_missed_months_with_anchor_day', () => {
    const r = {
      frequency: 'monthly' as const,
      anchorDate: d(2026, 1, 31),
      lastDate: d(2026, 1, 31),
    };
    expect(dueOccurrences(r, d(2026, 4, 30))).toEqual([
      d(2026, 2, 28),
      d(2026, 3, 31),
      d(2026, 4, 30),
    ]);
  });

  it('caps_a_very_old_rule', () => {
    expect(dueOccurrences(rule('daily', d(2000, 1, 1)), d(2026, 12, 14))).toHaveLength(
      MAX_OCCURRENCES_PER_RUN
    );
  });
});

describe('dueOccurrences with no lastDate (chosen start date)', () => {
  it('first_due_date_is_the_start_date', () => {
    const r = { frequency: 'weekly' as const, anchorDate: d(2026, 12, 1), lastDate: null };
    expect(dueOccurrences(r, d(2026, 12, 14))).toEqual([d(2026, 12, 1), d(2026, 12, 8)]);
  });

  it('start_today_is_due_today', () => {
    const r = { frequency: 'monthly' as const, anchorDate: d(2026, 12, 14), lastDate: null };
    expect(dueOccurrences(r, new Date(2026, 11, 14, 8, 0))).toEqual([d(2026, 12, 14)]);
  });

  it('future_start_has_nothing_due', () => {
    const r = { frequency: 'daily' as const, anchorDate: d(2027, 1, 1), lastDate: null };
    expect(dueOccurrences(r, d(2026, 12, 14))).toEqual([]);
  });
});

describe('startOfDay', () => {
  it('drops_the_time', () => {
    expect(startOfDay(new Date(2026, 11, 14, 23, 59))).toEqual(new Date(2026, 11, 14));
  });
});

describe('dayKey', () => {
  it('formats_local_day_with_padding', () => {
    expect(dayKey(d(2027, 1, 5))).toBe('2027-01-05');
  });
});

describe('nextDueDate', () => {
  const base = { frequency: 'monthly' as const, anchorDate: d(2026, 12, 1), active: true };

  it('fresh_rule_is_due_on_its_start_date', () => {
    expect(nextDueDate({ ...base, lastDate: null })).toEqual(d(2026, 12, 1));
  });

  it('after_copies_is_the_next_occurrence', () => {
    expect(nextDueDate({ ...base, lastDate: d(2026, 12, 1) })).toEqual(d(2027, 1, 1));
  });

  it('stopped_rule_has_no_next_date', () => {
    expect(nextDueDate({ ...base, active: false, lastDate: d(2026, 12, 1) })).toBeNull();
  });
});
