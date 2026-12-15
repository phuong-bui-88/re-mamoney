import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import DatePickerModal from '@components/DatePickerModal';
import SelectField, { type SelectOption } from '@components/SelectField';
import firebaseService from '@services/firebase';
import { deleteRule, generateDueRecurring, updateRule } from '@services/recurring';
import { parseAmount } from '@utils/amountParser';
import {
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  CATEGORY_LABELS,
  EXPENSE_CATEGORIES,
  FALLBACK_COLORS,
  INCOME_CATEGORIES,
} from '@utils/categories';
import { formatCurrency, formatDate } from '@utils/currency';
import { RECURRENCE_LABELS, RECURRENCE_OPTIONS, startOfDay } from '@utils/recurrence';
import { C } from '@theme/index';
import type { RecurrenceFrequency, RecurringRule, TransactionType } from '@/types';

interface RecurringFormModalProps {
  visible: boolean;
  userId: string;
  /** The rule to edit; omitted for a new one. */
  rule?: RecurringRule | null;
  /** Type a new form starts with (e.g. Income when opened from the Income tab). */
  initialType?: TransactionType;
  onClose: () => void;
}

/** One row of a new form: several can be saved at once. */
interface NewItem {
  id: number;
  description: string;
  amountInput: string;
  category: string;
  error: string | null;
}

const categoriesFor = (type: TransactionType): readonly string[] =>
  type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

const categoryOptions = (type: TransactionType): SelectOption<string>[] =>
  categoriesFor(type).map((key) => ({
    value: key,
    label: CATEGORY_LABELS[key] || key,
    icon: CATEGORY_ICONS[key] || 'ellipsis-horizontal-outline',
    color: CATEGORY_COLORS[key] || FALLBACK_COLORS[0],
  }));

const REPEAT_OPTIONS: SelectOption<RecurrenceFrequency>[] = RECURRENCE_OPTIONS.map((f) => ({
  value: f,
  label: RECURRENCE_LABELS[f],
  icon: 'repeat-outline',
}));

type Status = 'enabled' | 'disabled';
const STATUS_OPTIONS: SelectOption<Status>[] = [
  { value: 'enabled', label: 'Enabled', icon: 'ellipse', color: C.green },
  { value: 'disabled', label: 'Disabled', icon: 'ellipse', color: C.textLight },
];

/** "5tr", "200k", "1.200.000" → number; "5.000.000" style thousands dots are dropped. */
const parseAmountInput = (text: string): number =>
  parseAmount(text.replace(/\.(?=\d{3}(\D|$))/g, '')) ?? 0;

let nextItemId = 1;
const blankItem = (type: TransactionType): NewItem => ({
  id: nextItemId++,
  description: '',
  amountInput: '',
  category: categoriesFor(type)[0],
  error: null,
});

/** The amount as typed for an existing rule: 5000000 → "5000000". */
const amountText = (amount: number): string => (amount > 0 ? String(amount) : '');

/** Wait after the last change before an edit is written. */
export const AUTOSAVE_DELAY_MS = 600;

/** The edit form's values as one comparable string. */
const editKey = (
  type: TransactionType,
  description: string,
  amountInput: string,
  category: string,
  frequency: RecurrenceFrequency,
  begins: Date,
  status: Status
): string =>
  JSON.stringify([type, description, amountInput, category, frequency, begins.getTime(), status]);

/** Add or edit a recurring rule. An edit rewrites every copy the rule has saved. */
export default function RecurringFormModal({
  visible,
  userId,
  rule,
  initialType,
  onClose,
}: RecurringFormModalProps): React.ReactElement {
  const isEdit = !!rule;
  const [type, setType] = useState<TransactionType>('expense');
  const [description, setDescription] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [frequency, setFrequency] = useState<RecurrenceFrequency>('monthly');
  const [begins, setBegins] = useState(() => startOfDay(new Date()));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [status, setStatus] = useState<Status>('enabled');
  const [items, setItems] = useState<NewItem[]>(() => [blankItem('expense')]);
  const [autosave, setAutosave] = useState<'idle' | 'saving' | 'saved'>('idle');
  // Edit form: the values last written (or loaded), and the pending auto-save.
  const savedKey = useRef('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = (): void => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  // Each opening starts from the rule being edited, or from a blank form.
  useEffect(() => {
    if (!visible) return;
    const t = rule?.template;
    const startType = t?.type ?? initialType ?? 'expense';
    const startDescription = t?.description ?? '';
    const startAmount = amountText(t?.amount ?? 0);
    const startCategory = t?.category ?? EXPENSE_CATEGORIES[0];
    const startFrequency = rule?.frequency ?? 'monthly';
    const startBegins = startOfDay(rule?.anchorDate ?? new Date());
    const startStatus: Status = rule && !rule.active ? 'disabled' : 'enabled';
    setType(startType);
    setItems([blankItem(startType)]);
    setDescription(startDescription);
    setAmountInput(startAmount);
    setCategory(startCategory);
    setFrequency(startFrequency);
    setBegins(startBegins);
    setStatus(startStatus);
    setError(null);
    setSaving(false);
    setConfirmDelete(false);
    setAutosave('idle');
    savedKey.current = editKey(
      startType,
      startDescription,
      startAmount,
      startCategory,
      startFrequency,
      startBegins,
      startStatus
    );
  }, [visible, rule, initialType]);

  const amount = parseAmountInput(amountInput);
  const active = status === 'enabled';
  // Editing a rule that already made copies: those copies are rewritten to match.
  const hasCopies = isEdit && rule?.lastDate != null;
  const currentKey = editKey(type, description, amountInput, category, frequency, begins, status);

  const editError = (): string | null => {
    if (!description.trim()) return 'Enter a description';
    if (amount <= 0) return 'Enter an amount greater than 0';
    return null;
  };

  /** Edit form: write the current values and rewrite the rule's saved copies to match. */
  const saveEdit = async (): Promise<boolean> => {
    if (!rule) return true;
    const invalid = editError();
    if (invalid) {
      setError(invalid);
      return false;
    }
    setError(null);
    setAutosave('saving');
    const key = currentKey;
    const template = { type, amount, category, description: description.trim() };
    try {
      await updateRule(
        rule,
        {
          template: rule.template.userText
            ? { ...template, userText: rule.template.userText }
            : template,
          frequency,
          anchorDate: begins,
          active,
        },
        new Date()
      );
      savedKey.current = key;
      setAutosave('saved');
      return true;
    } catch {
      setError('Could not save. Try again.');
      setAutosave('idle');
      return false;
    }
  };

  // Edit form: any change is saved a moment after the last keystroke or pick.
  useEffect(() => {
    if (!visible || !rule) return;
    if (currentKey === savedKey.current) {
      setError(null);
      return;
    }
    timer.current = setTimeout(() => {
      timer.current = null;
      void saveEdit();
    }, AUTOSAVE_DELAY_MS);
    return clearTimer;
    // saveEdit reads the same values currentKey is built from.
  }, [visible, rule, currentKey]);

  /** Close; an edit still waiting to be written is saved first (if it is valid). */
  const handleClose = async (): Promise<void> => {
    const pending = !!rule && timer.current !== null;
    clearTimer();
    if (pending && currentKey !== savedKey.current && !editError()) {
      if (!(await saveEdit())) return;
    }
    onClose();
  };

  const changeType = (next: TransactionType): void => {
    setType(next);
    const valid = categoriesFor(next);
    if (!valid.includes(category)) setCategory(valid[0]);
    setItems((prev) =>
      prev.map((it) => (valid.includes(it.category) ? it : { ...it, category: valid[0] }))
    );
  };

  const updateItem = (id: number, patch: Partial<NewItem>): void => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const itemError = (it: NewItem): string | null => {
    if (!it.description.trim()) return 'Enter a description';
    if (parseAmountInput(it.amountInput) <= 0) return 'Enter an amount greater than 0';
    return null;
  };

  /** New form: one rule per item, then one run creates what is due. */
  const saveNewItems = async (): Promise<void> => {
    const checked = items.map((it) => ({ ...it, error: itemError(it) }));
    setItems(checked);
    if (checked.some((it) => it.error)) {
      setError(null);
      return;
    }
    setError(null);
    setSaving(true);
    const failed: NewItem[] = [];
    for (const it of checked) {
      try {
        await firebaseService.addRecurringRule({
          userId,
          frequency,
          active,
          anchorDate: begins,
          lastDate: null,
          template: {
            type,
            amount: parseAmountInput(it.amountInput),
            category: it.category,
            description: it.description.trim(),
          },
        });
      } catch {
        failed.push({ ...it, error: 'Could not save this item' });
      }
    }
    try {
      if (failed.length < checked.length) await generateDueRecurring(userId);
    } finally {
      setSaving(false);
    }
    if (failed.length === 0) {
      onClose();
      return;
    }
    // Saved items leave the form; the failed ones stay so they can be retried.
    setItems(failed);
    setError(
      failed.length === 1
        ? '1 item could not be saved'
        : `${failed.length} items could not be saved`
    );
  };

  const handleDelete = async (): Promise<void> => {
    if (!rule) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    clearTimer();
    setSaving(true);
    try {
      await deleteRule(rule);
      onClose();
    } catch {
      setError('Could not delete. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheet} testID="recurring-form">
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Text style={styles.title}>{isEdit ? 'Edit recurring' : 'New recurring'}</Text>
              {isEdit && autosave !== 'idle' && (
                <View style={styles.autosave} testID="form-autosave">
                  <Ionicons
                    name={autosave === 'saved' ? 'checkmark-circle' : 'sync-outline'}
                    size={14}
                    color={autosave === 'saved' ? C.green : C.textLight}
                  />
                  <Text style={styles.autosaveText}>
                    {autosave === 'saved' ? 'Saved' : 'Saving...'}
                  </Text>
                </View>
              )}
            </View>
            <TouchableOpacity
              onPress={handleClose}
              style={styles.close}
              testID="form-close"
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={20} color={C.textMedium} />
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
            <View style={styles.row}>
              {(['expense', 'income'] as const).map((t) => {
                const selected = type === t;
                const color = t === 'income' ? C.income : C.expense;
                return (
                  <TouchableOpacity
                    key={t}
                    testID={`form-type-${t}`}
                    onPress={() => changeType(t)}
                    style={[
                      styles.typePill,
                      selected && { backgroundColor: color, borderColor: color },
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                  >
                    <Ionicons
                      name={t === 'income' ? 'arrow-up-outline' : 'arrow-down-outline'}
                      size={14}
                      color={selected ? C.white : color}
                    />
                    <Text style={[styles.typeText, { color: selected ? C.white : color }]}>
                      {t === 'income' ? 'Income' : 'Expense'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {isEdit ? (
              <>
                <Text style={styles.label}>Description</Text>
                <TextInput
                  testID="form-description"
                  style={styles.input}
                  value={description}
                  onChangeText={setDescription}
                  placeholder="e.g. Rent"
                  placeholderTextColor={C.textLight}
                />

                <Text style={styles.label}>Amount</Text>
                <TextInput
                  testID="form-amount"
                  style={styles.input}
                  value={amountInput}
                  onChangeText={setAmountInput}
                  placeholder="e.g. 5tr, 200k, 50000"
                  placeholderTextColor={C.textLight}
                />
                {amount > 0 && (
                  <Text style={styles.preview} testID="form-amount-preview">
                    {formatCurrency(amount)}
                  </Text>
                )}

                <Text style={styles.label}>Category</Text>
                <SelectField
                  testID="form-category"
                  title="Select category"
                  value={category}
                  options={categoryOptions(type)}
                  onChange={setCategory}
                />
              </>
            ) : (
              <>
                {items.map((it, index) => {
                  const itemAmount = parseAmountInput(it.amountInput);
                  const prefix = `form-item-${index}`;
                  return (
                    <View key={it.id} style={styles.item} testID={prefix}>
                      <View style={styles.itemHeader}>
                        <Text style={styles.itemTitle}>Item {index + 1}</Text>
                        {items.length > 1 && (
                          <TouchableOpacity
                            testID={`${prefix}-remove`}
                            onPress={() => setItems((prev) => prev.filter((p) => p.id !== it.id))}
                            accessibilityLabel={`Remove item ${index + 1}`}
                            style={styles.close}
                          >
                            <Ionicons name="close" size={16} color={C.textMedium} />
                          </TouchableOpacity>
                        )}
                      </View>
                      <View style={styles.itemRow}>
                        <SelectField
                          compact
                          testID={`${prefix}-category`}
                          title="Select category"
                          value={it.category}
                          options={categoryOptions(type)}
                          onChange={(key) => updateItem(it.id, { category: key })}
                        />
                        <TextInput
                          testID={`${prefix}-description`}
                          style={[styles.input, styles.itemDescription]}
                          value={it.description}
                          onChangeText={(v) => updateItem(it.id, { description: v, error: null })}
                          placeholder="e.g. Rent"
                          placeholderTextColor={C.textLight}
                        />
                        <TextInput
                          testID={`${prefix}-amount`}
                          style={[styles.input, styles.itemAmount]}
                          value={it.amountInput}
                          onChangeText={(v) => updateItem(it.id, { amountInput: v, error: null })}
                          placeholder="5tr"
                          placeholderTextColor={C.textLight}
                        />
                      </View>
                      {itemAmount > 0 && (
                        <Text style={styles.preview} testID={`${prefix}-preview`}>
                          {formatCurrency(itemAmount)}
                        </Text>
                      )}
                      {it.error && (
                        <Text style={styles.error} testID={`${prefix}-error`}>
                          {it.error}
                        </Text>
                      )}
                    </View>
                  );
                })}
                <TouchableOpacity
                  testID="form-add-item"
                  onPress={() => setItems((prev) => [...prev, blankItem(type)])}
                  style={styles.addItem}
                  accessibilityRole="button"
                >
                  <Ionicons name="add" size={16} color={C.blue} />
                  <Text style={styles.addItemText}>Add another item</Text>
                </TouchableOpacity>
              </>
            )}

            <Text style={styles.label}>Repeat</Text>
            <SelectField
              testID="form-repeat"
              title="Select repeat"
              value={frequency}
              options={REPEAT_OPTIONS}
              onChange={setFrequency}
            />

            <Text style={styles.label}>Begins</Text>
            <TouchableOpacity
              testID="form-begins"
              onPress={() => setPickerOpen(true)}
              style={styles.dateButton}
              accessibilityRole="button"
              accessibilityLabel={`Begins ${formatDate(begins)}`}
            >
              <Ionicons name="calendar-outline" size={16} color={C.blue} />
              <Text style={styles.dateText}>{formatDate(begins)}</Text>
              <Ionicons name="chevron-forward" size={14} color={C.textLight} />
            </TouchableOpacity>
            {hasCopies && (
              <Text style={styles.hint} testID="form-begins-hint">
                Saved copies are updated to match.
              </Text>
            )}

            <Text style={styles.label}>Status</Text>
            <SelectField
              testID="form-status"
              title="Select status"
              value={status}
              options={STATUS_OPTIONS}
              onChange={setStatus}
            />

            {error && (
              <Text style={styles.error} testID="form-error">
                {error}
              </Text>
            )}

            {rule && (
              <View style={styles.row}>
                <TouchableOpacity
                  testID="form-delete"
                  onPress={handleDelete}
                  disabled={saving}
                  style={[styles.secondary, styles.flex, styles.danger]}
                >
                  <Ionicons name="trash-outline" size={16} color={C.red} />
                  <Text style={[styles.secondaryText, styles.dangerText]}>
                    {confirmDelete ? 'Tap again to delete' : 'Delete'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Edits save themselves; only a new form has a Save button. */}
            {!isEdit && (
              <TouchableOpacity
                testID="form-save"
                onPress={saveNewItems}
                disabled={saving}
                style={[styles.save, saving && styles.saveDisabled]}
              >
                <Text style={styles.saveText}>
                  {saving ? 'Saving...' : items.length > 1 ? `Save ${items.length} items` : 'Save'}
                </Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>

      <DatePickerModal
        visible={pickerOpen}
        value={begins}
        title="Repeat begins"
        onConfirm={(date) => {
          setBegins(startOfDay(date));
          setPickerOpen(false);
        }}
        onClose={() => setPickerOpen(false)}
      />
    </Modal>
  );
}

export const styles = StyleSheet.create({
  addItem: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexDirection: 'row',
    gap: 4,
    paddingVertical: 6,
  },
  addItemText: {
    color: C.blue,
    fontSize: 14,
    fontWeight: '700',
  },
  autosave: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  autosaveText: {
    color: C.textMedium,
    fontSize: 12,
    fontWeight: '600',
  },
  body: {
    gap: 8,
    paddingBottom: 24,
    paddingHorizontal: 20,
  },
  close: {
    padding: 6,
  },
  danger: {
    borderColor: C.red,
  },
  dangerText: {
    color: C.red,
  },
  dateButton: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderColor: C.border,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dateText: {
    color: C.textDark,
    fontSize: 15,
    fontWeight: '600',
  },
  error: {
    color: C.red,
    fontSize: 13,
  },
  flex: {
    flex: 1,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 8,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  hint: {
    color: C.textMedium,
    fontSize: 12,
  },
  input: {
    borderColor: C.border,
    borderRadius: 10,
    borderWidth: 1,
    color: C.textDark,
    fontSize: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  item: {
    backgroundColor: C.bg,
    borderRadius: 12,
    gap: 6,
    padding: 10,
  },
  itemAmount: {
    width: 88,
  },
  // minWidth 0 lets the field shrink: a web <input> otherwise keeps its default width and pushes
  // the amount box out of the card.
  itemDescription: {
    flex: 1,
    minWidth: 0,
  },
  itemHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  itemRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  itemTitle: {
    color: C.textMedium,
    fontSize: 12,
    fontWeight: '700',
  },
  label: {
    color: C.textMedium,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 6,
  },
  overlay: {
    backgroundColor: C.textDark + '66',
    flex: 1,
    justifyContent: 'flex-end',
  },
  preview: {
    color: C.blue,
    fontSize: 13,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  save: {
    alignItems: 'center',
    backgroundColor: C.blue,
    borderRadius: 12,
    marginTop: 8,
    paddingVertical: 14,
  },
  saveDisabled: {
    opacity: 0.6,
  },
  saveText: {
    color: C.white,
    fontSize: 16,
    fontWeight: '700',
  },
  secondary: {
    alignItems: 'center',
    borderColor: C.border,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    paddingVertical: 12,
  },
  secondaryText: {
    color: C.textDark,
    fontSize: 14,
    fontWeight: '600',
  },
  sheet: {
    backgroundColor: C.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '92%',
  },
  title: {
    color: C.textDark,
    fontSize: 18,
    fontWeight: '800',
  },
  titleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  typePill: {
    alignItems: 'center',
    borderColor: C.border,
    borderRadius: 16,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    paddingVertical: 8,
  },
  typeText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
