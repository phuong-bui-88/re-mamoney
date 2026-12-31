import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { useNavigation } from '@react-navigation/native';
import {
  FloatingActionButton,
  ScreenBackground,
  ScreenHeader,
  SegmentedControl,
} from '@components/index';
import RecurringFormModal from '@components/RecurringFormModal';
import firebaseService from '@services/firebase';
import { deleteRules, setRuleActive, setRulesActive } from '@services/recurring';
import { useAuthStore } from '@store/index';
import { cardStyles } from '@styles/index';
import { C } from '@theme/index';
import { CATEGORY_COLORS, CATEGORY_ICONS, FALLBACK_COLORS } from '@utils/categories';
import { formatCurrency, formatDate } from '@utils/currency';
import { nextDueDate, RECURRENCE_LABELS } from '@utils/recurrence';
import type { RecurringRule, TransactionType } from '@/types';

type Filter = 'all' | TransactionType;
const FILTERS: Filter[] = ['all', 'income', 'expense'];
const FILTER_NAMES: Record<Filter, string> = { all: 'All', income: 'Income', expense: 'Expense' };
const EMPTY_TEXT: Record<Filter, string> = {
  all: 'No recurring transactions yet',
  income: 'No recurring income yet',
  expense: 'No recurring expenses yet',
};

/** Active rules first (by next date), then stopped ones (by description). */
export function sortRules(rules: RecurringRule[]): RecurringRule[] {
  return [...rules].sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    if (a.active) {
      return (nextDueDate(a)?.getTime() ?? 0) - (nextDueDate(b)?.getTime() ?? 0);
    }
    return a.template.description.localeCompare(b.template.description);
  });
}

const failMessage = (failed: number, verb: string): string =>
  failed === 1 ? `1 item could not be ${verb}` : `${failed} items could not be ${verb}`;

export default function RecurringScreen(): React.ReactElement {
  const { selectedUser } = useAuthStore();
  const navigation = useNavigation();
  const [rules, setRules] = useState<RecurringRule[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringRule | null>(null);
  // Switch positions shown while their write runs (the live list catches up afterwards).
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedUser) return;
    return firebaseService.subscribeToRecurringRules(selectedUser.id, setRules);
  }, [selectedUser]);

  const sorted = useMemo(() => sortRules(rules), [rules]);
  const visible = useMemo(
    () => (filter === 'all' ? sorted : sorted.filter((r) => r.template.type === filter)),
    [sorted, filter]
  );
  const counts = useMemo(
    () => ({
      all: rules.length,
      income: rules.filter((r) => r.template.type === 'income').length,
      expense: rules.filter((r) => r.template.type === 'expense').length,
    }),
    [rules]
  );

  // Ticks only ever cover cards that are on screen (filter changes or deletions drop the rest).
  useEffect(() => {
    const ids = new Set(visible.map((r) => r.id));
    setSelected((prev) => {
      const kept = [...prev].filter((id) => ids.has(id));
      return kept.length === prev.size ? prev : new Set(kept);
    });
  }, [visible]);

  useEffect(() => {
    setConfirmDelete(false);
  }, [selected]);

  const chosen = visible.filter((r) => selected.has(r.id));
  const allTicked = visible.length > 0 && chosen.length === visible.length;

  const openNew = (): void => {
    setEditing(null);
    setFormOpen(true);
  };

  const handleAddTransaction = (): void => {
    navigation.navigate('AddTransaction' as never);
  };

  const openEdit = (rule: RecurringRule): void => {
    setEditing(rule);
    setFormOpen(true);
  };

  const toggleSelecting = (): void => {
    setSelecting((s) => !s);
    setSelected(new Set());
    setMessage(null);
  };

  const toggleTick = (id: string): void => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = (): void => {
    setSelected(allTicked ? new Set() : new Set(visible.map((r) => r.id)));
  };

  const handleSwitch = async (rule: RecurringRule, on: boolean): Promise<void> => {
    setMessage(null);
    setPending((p) => ({ ...p, [rule.id]: on }));
    try {
      await setRuleActive(rule, on);
    } catch {
      setMessage(`Could not ${on ? 'enable' : 'disable'} ${rule.template.description}`);
    } finally {
      setPending((p) => {
        const rest = { ...p };
        delete rest[rule.id];
        return rest;
      });
    }
  };

  const finishBulk = (failed: number, verb: string): void => {
    setBusy(false);
    setMessage(failed > 0 ? failMessage(failed, verb) : null);
    setSelecting(false);
    setSelected(new Set());
  };

  const bulkSetActive = async (active: boolean): Promise<void> => {
    if (chosen.length === 0) return;
    setBusy(true);
    const failed = await setRulesActive(chosen, active);
    finishBulk(failed, 'updated');
  };

  const bulkDelete = async (): Promise<void> => {
    if (chosen.length === 0) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setBusy(true);
    const failed = await deleteRules(chosen);
    finishBulk(failed, 'deleted');
  };

  const selectButton = (
    <TouchableOpacity
      testID="recurring-select"
      onPress={toggleSelecting}
      disabled={rules.length === 0 && !selecting}
      style={styles.headerAction}
      accessibilityRole="button"
    >
      <Text style={[styles.headerActionText, rules.length === 0 && styles.muted]}>
        {selecting ? 'Cancel' : 'Select'}
      </Text>
    </TouchableOpacity>
  );

  const noneChosen = chosen.length === 0 || busy;

  return (
    <View style={styles.container}>
      <ScreenBackground />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        testID="recurring-scroll"
      >
        <ScreenHeader
          icon="repeat"
          title="Recurring"
          testID="recurring-header"
          right={selectButton}
        />

        <View style={styles.filter} testID="recurring-filter">
          <SegmentedControl
            segments={FILTERS.map((f) => `${FILTER_NAMES[f]} (${counts[f]})`)}
            selected={FILTERS.indexOf(filter)}
            onSelect={(i) => setFilter(FILTERS[i])}
          />
        </View>

        {message && (
          <Text style={styles.message} testID="recurring-message">
            {message}
          </Text>
        )}

        {selecting && visible.length > 0 && (
          <TouchableOpacity
            testID="recurring-select-all"
            onPress={toggleAll}
            style={styles.selectAll}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: allTicked }}
          >
            <Ionicons
              name={allTicked ? 'checkbox' : 'square-outline'}
              size={22}
              color={allTicked ? C.primary : C.textLight}
            />
            <Text style={styles.selectAllText}>{allTicked ? 'Clear' : 'Select all'}</Text>
          </TouchableOpacity>
        )}

        {visible.length === 0 && (
          <View style={[cardStyles.card, styles.empty]} testID="recurring-empty">
            <Ionicons name="repeat-outline" size={32} color={C.textLight} />
            <Text style={styles.emptyTitle}>{EMPTY_TEXT[filter]}</Text>
            <Text style={styles.emptyText}>
              Add rent, salary or subscriptions once; they are created for you every day, week or
              month.
            </Text>
          </View>
        )}

        {visible.map((rule) => {
          const t = rule.template;
          const color = CATEGORY_COLORS[t.category] || FALLBACK_COLORS[0];
          const icon = CATEGORY_ICONS[t.category] || 'ellipsis-horizontal-outline';
          const on = pending[rule.id] ?? rule.active;
          const next = nextDueDate({ ...rule, active: on });
          const isIncome = t.type === 'income';
          const ticked = selected.has(rule.id);
          return (
            // The switch sits beside the tappable area, not inside it, so flipping it never
            // also opens the edit form.
            <View
              key={rule.id}
              style={[
                cardStyles.card,
                styles.ruleCard,
                ticked && styles.ruleTicked,
                !on && !selecting && styles.ruleStopped,
              ]}
            >
              <TouchableOpacity
                testID={`recurring-rule-${rule.id}`}
                onPress={() => (selecting ? toggleTick(rule.id) : openEdit(rule))}
                activeOpacity={0.8}
                style={styles.ruleTouch}
                accessibilityRole={selecting ? 'checkbox' : 'button'}
                accessibilityState={selecting ? { checked: ticked } : undefined}
                accessibilityLabel={`${selecting ? 'Select' : 'Edit'} ${t.description}`}
              >
                {selecting && (
                  <View testID={`recurring-check-${rule.id}`} style={styles.check}>
                    <Ionicons
                      name={ticked ? 'checkbox' : 'square-outline'}
                      size={22}
                      color={ticked ? C.primary : C.textLight}
                    />
                  </View>
                )}
                <View style={[styles.iconBg, { backgroundColor: color }]}>
                  <Ionicons name={icon as never} size={18} color={C.white} />
                </View>
                <View style={styles.ruleInfo}>
                  <View style={styles.ruleTop}>
                    <Text style={styles.ruleTitle} numberOfLines={1}>
                      {t.description}
                    </Text>
                    <Text style={[styles.amount, { color: isIncome ? C.income : C.expense }]}>
                      {isIncome ? '+' : '-'}
                      {formatCurrency(t.amount)}
                    </Text>
                  </View>
                  <Text style={styles.ruleMeta}>
                    {RECURRENCE_LABELS[rule.frequency]} · from {formatDate(rule.anchorDate)}
                  </Text>
                  {on ? (
                    <Text style={styles.ruleNext} testID={`recurring-next-${rule.id}`}>
                      Next: {next ? formatDate(next) : '-'}
                    </Text>
                  ) : (
                    <View style={styles.stoppedPill} testID={`recurring-disabled-${rule.id}`}>
                      <Text style={styles.stoppedText}>Disabled</Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
              {!selecting && (
                <Switch
                  testID={`recurring-switch-${rule.id}`}
                  value={on}
                  onValueChange={(v) => handleSwitch(rule, v)}
                  disabled={rule.id in pending}
                  trackColor={{ false: C.border, true: C.primary }}
                  thumbColor={C.white}
                  accessibilityLabel={`${on ? 'Disable' : 'Enable'} ${t.description}`}
                  style={styles.switch}
                />
              )}
            </View>
          );
        })}

        {!selecting && (
          <TouchableOpacity
            testID="recurring-add"
            onPress={openNew}
            style={styles.addButton}
            accessibilityRole="button"
          >
            <Ionicons name="add" size={20} color={C.white} />
            <Text style={styles.addText}>
              {filter === 'income' ? 'Add recurring income' : 'Add recurring'}
            </Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {selecting && (
        <View style={styles.bulkBar} testID="recurring-bulk-bar">
          <Text style={styles.bulkCount} testID="recurring-selected-count">
            {chosen.length} selected
          </Text>
          <View style={styles.bulkActions}>
            <TouchableOpacity
              testID="bulk-enable"
              onPress={() => bulkSetActive(true)}
              disabled={noneChosen}
              style={[styles.bulkButton, noneChosen && styles.bulkDisabled]}
              accessibilityState={{ disabled: noneChosen }}
            >
              <Text style={styles.bulkText}>Enable</Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID="bulk-disable"
              onPress={() => bulkSetActive(false)}
              disabled={noneChosen}
              style={[styles.bulkButton, noneChosen && styles.bulkDisabled]}
              accessibilityState={{ disabled: noneChosen }}
            >
              <Text style={styles.bulkText}>Disable</Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID="bulk-delete"
              onPress={bulkDelete}
              disabled={noneChosen}
              style={[styles.bulkButton, styles.bulkDanger, noneChosen && styles.bulkDisabled]}
              accessibilityState={{ disabled: noneChosen }}
            >
              <Text style={[styles.bulkText, styles.bulkDangerText]}>
                {confirmDelete
                  ? `Tap again to delete ${chosen.length}`
                  : `Delete (${chosen.length})`}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {selectedUser && (
        <RecurringFormModal
          visible={formOpen}
          userId={selectedUser.id}
          rule={editing}
          initialType={filter === 'income' ? 'income' : 'expense'}
          onClose={() => setFormOpen(false)}
        />
      )}

      <FloatingActionButton onPress={handleAddTransaction} testID="add-transaction-fab" />
    </View>
  );
}

const styles = StyleSheet.create({
  addButton: {
    alignItems: 'center',
    backgroundColor: C.primary,
    borderRadius: 16,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    marginHorizontal: 16,
    marginTop: 8,
    paddingVertical: 14,
  },
  addText: {
    color: C.white,
    fontSize: 16,
    fontWeight: '700',
  },
  amount: {
    fontSize: 15,
    fontWeight: '700',
  },
  bulkActions: {
    flexDirection: 'row',
    gap: 6,
  },
  bulkBar: {
    alignItems: 'center',
    backgroundColor: C.white,
    borderRadius: 18,
    elevation: 4,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    marginHorizontal: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowColor: C.textDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
  },
  bulkButton: {
    borderColor: C.border,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  bulkCount: {
    color: C.textDark,
    fontSize: 13,
    fontWeight: '700',
  },
  bulkDanger: {
    borderColor: C.red,
  },
  bulkDangerText: {
    color: C.red,
  },
  bulkDisabled: {
    opacity: 0.4,
  },
  bulkText: {
    color: C.textDark,
    fontSize: 13,
    fontWeight: '700',
  },
  check: {
    justifyContent: 'center',
    paddingTop: 8,
  },
  container: {
    backgroundColor: C.bg,
    flex: 1,
  },
  empty: {
    alignItems: 'center',
    gap: 8,
    padding: 24,
  },
  emptyText: {
    color: C.textMedium,
    fontSize: 13,
    textAlign: 'center',
  },
  emptyTitle: {
    color: C.textDark,
    fontSize: 16,
    fontWeight: '700',
  },
  filter: {
    marginHorizontal: 16,
    marginTop: 4,
  },
  headerAction: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  headerActionText: {
    color: C.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  iconBg: {
    alignItems: 'center',
    borderRadius: 20,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  message: {
    color: C.red,
    fontSize: 13,
    marginHorizontal: 20,
    marginTop: 8,
  },
  muted: {
    color: C.textLight,
  },
  ruleCard: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    padding: 16,
  },
  ruleInfo: {
    flex: 1,
    gap: 3,
  },
  ruleMeta: {
    color: C.textMedium,
    fontSize: 13,
  },
  ruleNext: {
    color: C.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  ruleStopped: {
    opacity: 0.6,
  },
  ruleTicked: {
    borderColor: C.primary,
    borderWidth: 2,
  },
  ruleTitle: {
    color: C.textDark,
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
  },
  ruleTop: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  ruleTouch: {
    alignItems: 'flex-start',
    flex: 1,
    flexDirection: 'row',
    gap: 12,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  selectAll: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: 20,
    marginTop: 10,
  },
  selectAllText: {
    color: C.textDark,
    fontSize: 14,
    fontWeight: '600',
  },
  stoppedPill: {
    alignSelf: 'flex-start',
    backgroundColor: C.grayLight,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  stoppedText: {
    color: C.textMedium,
    fontSize: 12,
    fontWeight: '700',
  },
  switch: {
    alignSelf: 'center',
  },
});
