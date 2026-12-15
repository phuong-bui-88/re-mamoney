import firebaseService from '@services/firebase';
import {
  deleteRule,
  deleteRules,
  generateDueRecurring,
  setRuleActive,
  setRulesActive,
  updateRule,
} from '@services/recurring';
import type { RecurringRule } from '@/types';

const d = (y: number, m: number, day: number): Date => new Date(y, m - 1, day, 9, 0, 0);

const rule = (overrides: Partial<RecurringRule> = {}): RecurringRule => ({
  id: 'rule-1',
  userId: 'u1',
  frequency: 'daily',
  active: true,
  anchorDate: d(2026, 12, 12),
  lastDate: d(2026, 12, 12),
  template: { type: 'expense', amount: 10000, category: 'food', description: 'Coffee' },
  createdAt: d(2026, 12, 12),
  ...overrides,
});

const NOW = new Date(2026, 11, 14, 8, 0);

beforeEach(() => {
  jest.clearAllMocks();
});

describe('generateDueRecurring', () => {
  it('creates_missed_occurrences_with_deterministic_ids', async () => {
    (firebaseService.getRecurringRules as jest.Mock).mockResolvedValue([rule()]);
    const created = await generateDueRecurring('u1', NOW);
    expect(created).toBe(2);
    expect(firebaseService.setTransaction).toHaveBeenCalledWith(
      'rule-1_2026-12-13',
      expect.objectContaining({
        userId: 'u1',
        amount: 10000,
        description: 'Coffee',
        recurringId: 'rule-1',
        recurrence: 'daily',
        date: d(2026, 12, 13),
      })
    );
    expect(firebaseService.setTransaction).toHaveBeenCalledWith(
      'rule-1_2026-12-14',
      expect.anything()
    );
  });

  it('moves_last_date_to_latest_created', async () => {
    (firebaseService.getRecurringRules as jest.Mock).mockResolvedValue([rule()]);
    await generateDueRecurring('u1', NOW);
    expect(firebaseService.updateRecurringRule).toHaveBeenCalledWith('rule-1', {
      lastDate: d(2026, 12, 14),
    });
  });

  it('up_to_date_rule_creates_nothing', async () => {
    (firebaseService.getRecurringRules as jest.Mock).mockResolvedValue([
      rule({ lastDate: d(2026, 12, 14) }),
    ]);
    expect(await generateDueRecurring('u1', NOW)).toBe(0);
    expect(firebaseService.setTransaction).not.toHaveBeenCalled();
    expect(firebaseService.updateRecurringRule).not.toHaveBeenCalled();
  });

  it('skips_inactive_rules', async () => {
    (firebaseService.getRecurringRules as jest.Mock).mockResolvedValue([rule({ active: false })]);
    expect(await generateDueRecurring('u1', NOW)).toBe(0);
    expect(firebaseService.setTransaction).not.toHaveBeenCalled();
  });

  it('new_rule_without_last_date_creates_the_start_date_transaction', async () => {
    (firebaseService.getRecurringRules as jest.Mock).mockResolvedValue([
      rule({ frequency: 'monthly', anchorDate: d(2026, 12, 1), lastDate: null }),
    ]);
    expect(await generateDueRecurring('u1', NOW)).toBe(1);
    expect(firebaseService.setTransaction).toHaveBeenCalledWith(
      'rule-1_2026-12-01',
      expect.objectContaining({ date: d(2026, 12, 1), recurrence: 'monthly' })
    );
    expect(firebaseService.updateRecurringRule).toHaveBeenCalledWith('rule-1', {
      lastDate: d(2026, 12, 1),
    });
  });

  it('call_during_a_run_waits_then_runs_again', async () => {
    let release: () => void = () => {};
    (firebaseService.getRecurringRules as jest.Mock)
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            release = () => resolve([]);
          })
      )
      .mockResolvedValueOnce([rule()]);
    const first = generateDueRecurring('u1', NOW);
    const second = generateDueRecurring('u1', NOW);
    await Promise.resolve();
    expect(firebaseService.getRecurringRules).toHaveBeenCalledTimes(1);
    release();
    expect(await first).toBe(0);
    expect(await second).toBe(2);
    expect(firebaseService.getRecurringRules).toHaveBeenCalledTimes(2);
  });

  it('firebase_error_is_logged_not_thrown', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    (firebaseService.getRecurringRules as jest.Mock).mockRejectedValue(new Error('offline'));
    await expect(generateDueRecurring('u1', NOW)).resolves.toBe(0);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

const mockCopies = (ids: string[]): void => {
  (firebaseService.getRecurringCopyIds as jest.Mock).mockResolvedValue(ids);
};

/** Copies written by the batched sync write, in order. */
const batchWrites = (): { id: string; transaction: Record<string, unknown> }[] =>
  (firebaseService.setTransactions as jest.Mock).mock.calls.flatMap((c) => c[0]);

const writtenIds = (): string[] => batchWrites().map((e) => e.id);

describe('setRuleActive / bulk helpers', () => {
  it('disable_keeps_copies', async () => {
    mockCopies(['rule-1_2026-12-12', 'rule-1_2026-12-13', 'rule-1_2026-12-14']);
    await setRuleActive(rule(), false, NOW);
    expect(firebaseService.updateRecurringRule).toHaveBeenCalledTimes(1);
    expect(firebaseService.updateRecurringRule).toHaveBeenCalledWith('rule-1', { active: false });
    expect(firebaseService.getRecurringCopyIds).not.toHaveBeenCalled();
    expect(firebaseService.deleteTransactions).not.toHaveBeenCalled();
    expect(firebaseService.setTransactions).not.toHaveBeenCalled();
  });

  it('enable_recreates_every_copy_from_begins', async () => {
    mockCopies([]);
    await setRuleActive(
      rule({ active: false, anchorDate: d(2026, 12, 10), lastDate: null }),
      true,
      NOW
    );
    expect(firebaseService.updateRecurringRule).toHaveBeenCalledWith('rule-1', { active: true });
    expect(writtenIds()).toEqual([
      'rule-1_2026-12-10',
      'rule-1_2026-12-11',
      'rule-1_2026-12-12',
      'rule-1_2026-12-13',
      'rule-1_2026-12-14',
    ]);
    expect(firebaseService.deleteTransactions).not.toHaveBeenCalled();
    expect(firebaseService.updateRecurringRule).toHaveBeenLastCalledWith('rule-1', {
      lastDate: d(2026, 12, 14),
    });
  });

  it('enable_for_a_future_rule_creates_nothing', async () => {
    mockCopies([]);
    await setRuleActive(
      rule({ active: false, anchorDate: d(2027, 1, 1), lastDate: null }),
      true,
      NOW
    );
    expect(firebaseService.setTransactions).not.toHaveBeenCalled();
    expect(firebaseService.updateRecurringRule).toHaveBeenLastCalledWith('rule-1', {
      lastDate: null,
    });
  });

  it('set_rules_active_reports_failures', async () => {
    mockCopies([]);
    (firebaseService.updateRecurringRule as jest.Mock)
      .mockRejectedValueOnce(new Error('x'))
      .mockResolvedValue(undefined);
    expect(await setRulesActive([rule({ id: 'a' }), rule({ id: 'b' })], false, NOW)).toBe(1);
    expect(firebaseService.updateRecurringRule).toHaveBeenCalledWith('b', { active: false });
  });

  it('enable_waits_for_a_running_generation', async () => {
    let release: () => void = () => {};
    (firebaseService.getRecurringRules as jest.Mock).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => resolve([]);
        })
    );
    mockCopies([]);
    const generating = generateDueRecurring('u1', NOW);
    const enabling = setRuleActive(rule({ active: false }), true, NOW);
    await Promise.resolve();
    expect(firebaseService.updateRecurringRule).not.toHaveBeenCalled();
    release();
    await generating;
    await enabling;
    expect(firebaseService.updateRecurringRule).toHaveBeenCalledWith('rule-1', { active: true });
  });

  it('enable_never_deletes_older_linked_transactions', async () => {
    // A random-id transaction linked to the rule is not a generated copy: only Delete removes it.
    mockCopies(['MAECUaUdzloAWbdDVoIK', 'rule-1_2026-12-01']);
    await setRuleActive(rule({ active: false, anchorDate: d(2026, 12, 14) }), true, NOW);
    expect(firebaseService.deleteTransactions).toHaveBeenCalledWith(['rule-1_2026-12-01']);
  });
});

describe('updateRule', () => {
  it('amount_change_rewrites_every_copy_with_the_same_ids', async () => {
    const existing = ['rule-1_2026-12-12', 'rule-1_2026-12-13', 'rule-1_2026-12-14'];
    mockCopies(existing);
    const template = {
      type: 'expense' as const,
      amount: 20000,
      category: 'food',
      description: 'Coffee',
    };
    await updateRule(rule({ lastDate: d(2026, 12, 14) }), { template }, NOW);
    expect(firebaseService.updateRecurringRule).toHaveBeenCalledWith('rule-1', { template });
    expect(writtenIds()).toEqual(existing);
    for (const entry of batchWrites()) {
      expect(entry.transaction).toEqual(expect.objectContaining({ amount: 20000 }));
    }
    expect(firebaseService.deleteTransactions).not.toHaveBeenCalled();
  });

  it('later_begins_deletes_copies_before_it', async () => {
    mockCopies(['rule-1_2026-12-12', 'rule-1_2026-12-13', 'rule-1_2026-12-14']);
    await updateRule(rule(), { anchorDate: d(2026, 12, 14) }, NOW);
    expect(writtenIds()).toEqual(['rule-1_2026-12-14']);
    expect(firebaseService.deleteTransactions).toHaveBeenCalledWith([
      'rule-1_2026-12-12',
      'rule-1_2026-12-13',
    ]);
    expect(firebaseService.updateRecurringRule).toHaveBeenLastCalledWith('rule-1', {
      lastDate: d(2026, 12, 14),
    });
  });

  it('daily_to_weekly_deletes_copies_off_the_new_schedule', async () => {
    const days = Array.from(
      { length: 14 },
      (_, i) => `rule-1_2026-12-${String(i + 1).padStart(2, '0')}`
    );
    mockCopies(days);
    await updateRule(rule({ anchorDate: d(2026, 12, 1) }), { frequency: 'weekly' }, NOW);
    expect(writtenIds()).toEqual(['rule-1_2026-12-01', 'rule-1_2026-12-08']);
    const deleted = (firebaseService.deleteTransactions as jest.Mock).mock.calls[0][0];
    expect(deleted).toHaveLength(12);
    expect(deleted).not.toContain('rule-1_2026-12-08');
    const written = batchWrites()[0].transaction;
    expect(written).toEqual(expect.objectContaining({ recurrence: 'weekly' }));
  });

  it('edit_of_a_disabled_rule_does_not_touch_copies', async () => {
    mockCopies(['rule-1_2026-12-14']);
    await updateRule(rule(), { active: false, frequency: 'weekly' }, NOW);
    expect(firebaseService.updateRecurringRule).toHaveBeenCalledWith('rule-1', {
      active: false,
      frequency: 'weekly',
    });
    expect(firebaseService.getRecurringCopyIds).not.toHaveBeenCalled();
    expect(firebaseService.setTransactions).not.toHaveBeenCalled();
    expect(firebaseService.deleteTransactions).not.toHaveBeenCalled();
  });
});

describe('deleteRule / deleteRules', () => {
  it('deletes_copies_then_the_rule', async () => {
    mockCopies(['rule-1_2026-12-13']);
    await deleteRule(rule());
    expect(firebaseService.deleteTransactions).toHaveBeenCalledWith(['rule-1_2026-12-13']);
    expect(firebaseService.deleteRecurringRule).toHaveBeenCalledWith('rule-1');
    const delTx = (firebaseService.deleteTransactions as jest.Mock).mock.invocationCallOrder[0];
    const delRule = (firebaseService.deleteRecurringRule as jest.Mock).mock.invocationCallOrder[0];
    expect(delTx).toBeLessThan(delRule);
  });

  it('delete_rules_reports_failures', async () => {
    mockCopies([]);
    (firebaseService.deleteRecurringRule as jest.Mock)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('x'))
      .mockRejectedValueOnce(new Error('y'));
    expect(await deleteRules([rule({ id: 'a' }), rule({ id: 'b' }), rule({ id: 'c' })])).toBe(2);
  });
});
