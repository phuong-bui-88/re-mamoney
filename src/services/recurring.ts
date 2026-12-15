import firebaseService from '@services/firebase';
import { dayKey, dueOccurrences } from '@utils/recurrence';
import type { RecurringRule } from '@/types';

// Every write to recurring copies goes through this queue, one task at a time. A task added
// meanwhile (a rule added on Send, a rule disabled while the app-open run is busy) runs after the
// one in progress, so a run that read the rules earlier cannot bring back copies just removed.
let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const current = queue.then(task, task);
  queue = current.catch(() => undefined);
  return current;
}

/** The id of a rule's copy on a given day; writing it twice overwrites, never duplicates. */
const copyId = (ruleId: string, date: Date): string => `${ruleId}_${dayKey(date)}`;

const copyOf = (rule: RecurringRule, date: Date) => ({
  userId: rule.userId,
  ...rule.template,
  date,
  recurringId: rule.id,
  recurrence: rule.frequency,
});

function writeCopy(rule: RecurringRule, date: Date): Promise<void> {
  return firebaseService.setTransaction(copyId(rule.id, date), copyOf(rule, date));
}

async function run(userId: string, now: Date): Promise<number> {
  const rules = await firebaseService.getRecurringRules(userId);
  let created = 0;
  for (const rule of rules) {
    if (!rule.active) continue;
    const dates = dueOccurrences(rule, now);
    if (dates.length === 0) continue;
    for (const date of dates) {
      await writeCopy({ ...rule, userId }, date);
      created++;
    }
    await firebaseService.updateRecurringRule(rule.id, { lastDate: dates[dates.length - 1] });
  }
  return created;
}

/**
 * Creates every missed occurrence of the user's active recurring rules, up to today.
 * Returns how many transactions were written; errors are logged, never thrown.
 */
export function generateDueRecurring(userId: string, now: Date = new Date()): Promise<number> {
  return enqueue(() => run(userId, now)).catch((error) => {
    console.warn('Recurring transactions could not be generated:', error);
    return 0;
  });
}

/**
 * Makes an enabled rule's generated copies match it: one copy per scheduled date from Begins to
 * today, written from its current settings; generated copies off the schedule (after a Begins or
 * Repeat change) are deleted. Other transactions linked to the rule (older ones with a random id)
 * are never touched. Not queued: callers run it in the queue.
 */
async function syncCopies(rule: RecurringRule, now: Date): Promise<void> {
  const existing = await firebaseService.getRecurringCopyIds(rule.userId, rule.id);
  const dates = dueOccurrences({ ...rule, lastDate: null }, now);
  const keep = new Set(dates.map((date) => copyId(rule.id, date)));
  // One batched write, so the calendar changes all at once rather than day by day.
  if (dates.length > 0) {
    await firebaseService.setTransactions(
      dates.map((date) => ({ id: copyId(rule.id, date), transaction: copyOf(rule, date) }))
    );
  }
  const generated = /^\d{4}-\d{2}-\d{2}$/;
  const stale = existing.filter(
    (id) =>
      !keep.has(id) && id.startsWith(`${rule.id}_`) && generated.test(id.slice(rule.id.length + 1))
  );
  if (stale.length > 0) await firebaseService.deleteTransactions(stale);
  await firebaseService.updateRecurringRule(rule.id, {
    lastDate: dates.length > 0 ? dates[dates.length - 1] : null,
  });
}

/**
 * Turns a rule on or off. Off only hides its copies (the store leaves them out of every list and
 * total); they stay saved. On shows them again and fills in any missing dates from Begins.
 */
export function setRuleActive(
  rule: RecurringRule,
  active: boolean,
  now: Date = new Date()
): Promise<void> {
  return enqueue(async () => {
    await firebaseService.updateRecurringRule(rule.id, { active });
    if (active) await syncCopies({ ...rule, active }, now);
  });
}

/** Turns many rules on or off; returns how many failed. */
export async function setRulesActive(
  rules: RecurringRule[],
  active: boolean,
  now: Date = new Date()
): Promise<number> {
  const results = await Promise.allSettled(rules.map((r) => setRuleActive(r, active, now)));
  return results.filter((r) => r.status === 'rejected').length;
}

export type RuleChanges = Partial<
  Pick<RecurringRule, 'template' | 'frequency' | 'anchorDate' | 'active'>
>;

/**
 * Saves an edit. An enabled rule's copies are rewritten from the new settings; a disabled rule's
 * copies stay as they are (hidden) until it is turned back on.
 */
export function updateRule(
  rule: RecurringRule,
  changes: RuleChanges,
  now: Date = new Date()
): Promise<void> {
  return enqueue(async () => {
    await firebaseService.updateRecurringRule(rule.id, changes);
    const next = { ...rule, ...changes };
    if (next.active) await syncCopies(next, now);
  });
}

/** Deletes a rule and every transaction linked to it: the only action that removes copies. */
export function deleteRule(rule: RecurringRule): Promise<void> {
  return enqueue(async () => {
    const ids = await firebaseService.getRecurringCopyIds(rule.userId, rule.id);
    if (ids.length > 0) await firebaseService.deleteTransactions(ids);
    await firebaseService.deleteRecurringRule(rule.id);
  });
}

/** Deletes many rules and their copies; returns how many failed. */
export async function deleteRules(rules: RecurringRule[]): Promise<number> {
  const results = await Promise.allSettled(rules.map((r) => deleteRule(r)));
  return results.filter((r) => r.status === 'rejected').length;
}
