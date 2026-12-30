import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  Switch,
  Modal,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTransactionStore } from '@store/index';
import { useTourStore } from '@store/tourStore';
import TourHint from '@components/TourHint';
import DatePickerModal from '@components/DatePickerModal';
import { tourRing } from '@styles/index';
import { TOURS } from '@utils/tour';
import { formatCurrency, formatDate } from '@utils/currency';
import { parseDate } from '@utils/dateParser';
import { RECURRENCE_LABELS } from '@utils/recurrence';
import firebaseService from '@services/firebase';
import { setRuleActive } from '@services/recurring';
import {
  CATEGORY_LABELS,
  CATEGORY_ICONS,
  CATEGORY_COLORS,
  FALLBACK_COLORS,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
} from '@utils/categories';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { C } from '@theme/index';
import type { TransactionType } from '@/types';

const LABEL_WIDTH = 90;

export default function EditTransactionScreen(): React.ReactElement | null {
  const route = useRoute();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const savingRef = useRef(false);
  const { transactionId } = route.params as { transactionId: string };
  const transaction = useTransactionStore((s) =>
    s.transactions.find((t) => t.id === transactionId)
  );

  useEffect(() => {
    if (!transaction) {
      navigation.goBack();
    }
  }, [transaction, navigation]);

  // Leaving without saving sends the hands-on guide back to "tap your transaction".
  useEffect(() => () => useTourStore.getState().notify('edit-closed'), []);
  const tourWaitsForSave = useTourStore(
    (state) =>
      state.active && TOURS[state.tour].steps[state.step]?.waitFor === 'transaction-updated'
  );

  const initialAmount = transaction?.amount ?? 0;
  const initialDate = transaction?.date ?? new Date();
  const initialMultiply = initialAmount > 0 && initialAmount % 1000 === 0;
  const initialInput = initialMultiply
    ? (initialAmount / 1000).toString()
    : initialAmount.toString();

  const [type, setType] = useState<TransactionType>(transaction?.type ?? 'expense');
  const [description, setDescription] = useState(transaction?.description ?? '');
  const [amountInput, setAmountInput] = useState(initialInput);
  const [multiplyBy1000, setMultiplyBy1000] = useState(initialMultiply);
  const [selectedCategory, setSelectedCategory] = useState(transaction?.category ?? 'other');
  const [dateInput, setDateInput] = useState(formatDate(initialDate));
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [pickedDate, setPickedDate] = useState(initialDate);
  const [repeatStopped, setRepeatStopped] = useState(false);
  const computedAmount = useMemo(() => {
    const num = parseInt(amountInput.replace(/[.,\s]/g, ''), 10) || 0;
    return multiplyBy1000 ? num * 1000 : num;
  }, [amountInput, multiplyBy1000]);

  if (!transaction) return null;

  const isExpense = type === 'expense';
  const categoryKeys = isExpense ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const categoryOptions = categoryKeys.map((key) => ({
    key,
    label: CATEGORY_LABELS[key] || key,
    icon: CATEGORY_ICONS[key] || 'ellipsis-horizontal-outline',
    color: CATEGORY_COLORS[key] || FALLBACK_COLORS[0],
  }));

  const preview = formatCurrency(computedAmount);

  const handleStopRepeat = async () => {
    if (!transaction.recurringId) return;
    try {
      const rule = await firebaseService.getRecurringRule(transaction.recurringId);
      if (rule) {
        // Hides every copy of the rule, this one too; the screen then closes by itself.
        await setRuleActive(rule, false);
      }
      setRepeatStopped(true);
    } catch {
      Alert.alert('Error', 'Failed to stop repeating');
    }
  };

  const handleSave = async () => {
    if (savingRef.current) return;
    const trimmedDesc = description.trim();
    if (!trimmedDesc) {
      Alert.alert('Validation', 'Description is required');
      return;
    }

    const amountNum = parseInt(amountInput.replace(/[.,\s]/g, ''), 10);
    if (!amountNum || amountNum <= 0) {
      Alert.alert('Validation', 'Amount must be a positive number');
      return;
    }

    const finalAmount = multiplyBy1000 ? amountNum * 1000 : amountNum;

    const parsedDate = parseDate(dateInput.replace(/\//g, '-'));
    if (!parsedDate) {
      Alert.alert('Validation', 'Invalid date. Use dd/MM/yyyy format');
      return;
    }

    savingRef.current = true;
    Keyboard.dismiss();
    setIsSaving(true);
    try {
      await useTransactionStore.getState().updateTransaction(transaction.id, {
        type,
        description: trimmedDesc,
        amount: finalAmount,
        category: selectedCategory,
        date: parsedDate,
      });
      useTourStore.getState().notify('transaction-updated', transaction.id);
      navigation.goBack();
    } catch {
      Alert.alert('Error', 'Failed to update transaction');
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={24} color={C.textDark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit Transaction</Text>
      </View>
      <ScrollView
        nestedScrollEnabled
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 24 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.fieldRow}>
          <Text style={styles.label}>Description:</Text>
          <TextInput
            style={styles.input}
            value={description}
            onChangeText={setDescription}
            placeholder="Enter description"
            placeholderTextColor={C.textLight}
          />
        </View>

        <View style={styles.fieldRow}>
          <Text style={styles.label}>Amount:</Text>
          <View style={styles.amountCol}>
            <View style={styles.amountRow} testID="edit-amount-row">
              <TextInput
                style={[styles.input, styles.amountInput]}
                value={amountInput}
                onChangeText={setAmountInput}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={C.textLight}
              />
              <Switch
                testID="edit-amount-multiply"
                value={multiplyBy1000}
                onValueChange={setMultiplyBy1000}
                trackColor={{ false: C.border, true: C.blue }}
                thumbColor={C.white}
              />
            </View>
            <Text style={styles.preview}>Preview: {preview}</Text>
          </View>
        </View>

        <View style={styles.fieldRow}>
          <Text style={styles.label}>Type:</Text>
          <TouchableOpacity
            testID="edit-type-toggle"
            onPress={() => setType((t) => (t === 'expense' ? 'income' : 'expense'))}
            style={[
              styles.typeBadge,
              { backgroundColor: isExpense ? C.expenseLight : C.incomeLight },
            ]}
            accessibilityRole="button"
            accessibilityLabel={isExpense ? 'Expense' : 'Income'}
            accessibilityHint={isExpense ? 'Switch to Income' : 'Switch to Expense'}
            activeOpacity={0.7}
          >
            <Ionicons
              name={isExpense ? 'arrow-down-outline' : 'arrow-up-outline'}
              size={14}
              color={isExpense ? C.expense : C.income}
            />
            <Text style={[styles.typeBadgeText, { color: isExpense ? C.expense : C.income }]}>
              {isExpense ? 'Expense' : 'Income'}
            </Text>
          </TouchableOpacity>
        </View>

        {transaction.recurringId && (
          <View style={styles.fieldRow} testID="edit-recurring-row">
            <Text style={styles.label}>Repeat:</Text>
            <View style={styles.repeatRow}>
              <Ionicons name="repeat" size={14} color={repeatStopped ? C.textLight : C.blue} />
              <Text style={styles.repeatText}>
                {repeatStopped
                  ? 'Repeat stopped'
                  : RECURRENCE_LABELS[transaction.recurrence ?? 'monthly']}
              </Text>
              {!repeatStopped && (
                <TouchableOpacity
                  testID="edit-stop-recurring"
                  onPress={handleStopRepeat}
                  style={styles.repeatStop}
                  accessibilityRole="button"
                  accessibilityLabel="Stop repeating"
                >
                  <Text style={styles.repeatStopText}>Stop</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        <View style={styles.fieldRow}>
          <Text style={styles.label}>Category:</Text>
          <TouchableOpacity
            style={styles.categoryTrigger}
            onPress={() => setCategoryOpen(true)}
            activeOpacity={0.7}
          >
            <View style={styles.categoryTriggerInner}>
              <Ionicons
                name={CATEGORY_ICONS[selectedCategory] as any}
                size={16}
                color={CATEGORY_COLORS[selectedCategory] || C.textDark}
              />
              <Text style={styles.categoryTriggerText} numberOfLines={1}>
                {CATEGORY_LABELS[selectedCategory] || selectedCategory}
              </Text>
            </View>
            <Ionicons name="chevron-down" size={16} color={C.textMedium} />
          </TouchableOpacity>
        </View>

        <Modal visible={categoryOpen} transparent animationType="fade">
          <TouchableOpacity
            style={styles.overlayBase}
            onPress={() => setCategoryOpen(false)}
            activeOpacity={1}
          >
            <View style={styles.pickerContainer}>
              <Text style={styles.pickerTitle}>Select Category</Text>
              <ScrollView>
                {categoryOptions.map(({ key, label, icon, color }) => {
                  const isSelected = selectedCategory === key;
                  return (
                    <TouchableOpacity
                      key={key}
                      style={[styles.pickerItem, isSelected && styles.pickerItemActive]}
                      onPress={() => {
                        setSelectedCategory(key);
                        setCategoryOpen(false);
                      }}
                    >
                      <View style={styles.pickerItemLeft}>
                        <Ionicons name={icon as any} size={18} color={color} />
                        <Text style={styles.pickerItemText}>{label}</Text>
                      </View>
                      {isSelected && <Ionicons name="checkmark" size={20} color={C.primary} />}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </TouchableOpacity>
        </Modal>

        <View style={styles.fieldRow}>
          <Text style={styles.label}>Date:</Text>
          <TouchableOpacity
            style={styles.dateTrigger}
            onPress={() => setDateModalOpen(true)}
            activeOpacity={0.7}
          >
            <View style={styles.dateTriggerInner}>
              <Ionicons name="calendar-outline" size={16} color={C.blue} />
              <Text style={styles.dateTriggerText}>{dateInput}</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={C.textMedium} />
          </TouchableOpacity>
        </View>

        <DatePickerModal
          visible={dateModalOpen}
          value={pickedDate}
          onConfirm={(date) => {
            setPickedDate(date);
            setDateInput(formatDate(date));
            setDateModalOpen(false);
          }}
          onClose={() => setDateModalOpen(false)}
        />

        <TourHint where="edit" />
        <View style={styles.saveRow}>
          <TouchableOpacity
            style={[
              styles.saveButton,
              isSaving && styles.saveButtonDisabled,
              tourWaitsForSave && tourRing.ring,
            ]}
            onPressIn={handleSave}
            onPress={handleSave}
            disabled={isSaving}
            activeOpacity={0.8}
            testID="edit-save"
          >
            <Text style={styles.saveButtonText}>{isSaving ? 'Saving...' : 'Save Changes'}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export const styles = StyleSheet.create({
  amountCol: {
    flex: 1,
  },
  amountInput: {
    flex: 1,
    marginRight: 12,
    minWidth: 0,
  },
  amountRow: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  backButton: {
    padding: 4,
  },
  categoryTrigger: {
    alignItems: 'center',
    backgroundColor: C.white,
    borderColor: C.border,
    borderRadius: 10,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  categoryTriggerInner: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    marginRight: 8,
  },
  categoryTriggerText: {
    color: C.textDark,
    flex: 1,
    fontSize: 15,
  },
  container: {
    backgroundColor: C.bg,
    flex: 1,
  },
  dateTrigger: {
    alignItems: 'center',
    backgroundColor: C.white,
    borderColor: C.border,
    borderRadius: 10,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  dateTriggerInner: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    marginRight: 8,
  },
  dateTriggerText: {
    color: C.textDark,
    flex: 1,
    fontSize: 15,
  },
  fieldRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    marginBottom: 20,
  },
  header: {
    alignItems: 'center',
    backgroundColor: C.white,
    borderBottomColor: C.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 12,
    paddingHorizontal: 12,
  },
  headerTitle: {
    color: C.textDark,
    fontSize: 18,
    fontWeight: '700',
  },
  input: {
    backgroundColor: C.white,
    borderColor: C.border,
    borderRadius: 10,
    borderWidth: 1,
    color: C.textDark,
    flex: 1,
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  label: {
    color: C.textDark,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 46,
    marginRight: 8,
    width: LABEL_WIDTH,
  },
  overlayBase: {
    alignItems: 'center',
    backgroundColor: C.textDark + '66',
    flex: 1,
    justifyContent: 'center',
  },
  pickerContainer: {
    backgroundColor: C.white,
    borderRadius: 14,
    maxHeight: '60%',
    paddingVertical: 16,
    width: '80%',
  },
  pickerItem: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  pickerItemActive: {
    backgroundColor: C.primaryLight,
  },
  pickerItemLeft: {
    alignItems: 'center',
    flexDirection: 'row',
    flex: 1,
    gap: 10,
  },
  pickerItemText: {
    color: C.textDark,
    flex: 1,
    fontSize: 15,
  },
  pickerTitle: {
    color: C.textDark,
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 12,
    textAlign: 'center',
  },
  preview: {
    color: C.blue,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 6,
  },
  repeatRow: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 6,
  },
  repeatStop: {
    borderColor: C.red,
    borderRadius: 12,
    borderWidth: 1,
    marginLeft: 'auto',
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  repeatStopText: {
    color: C.red,
    fontSize: 12,
    fontWeight: '600',
  },
  repeatText: {
    color: C.textDark,
    fontSize: 14,
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: C.blue,
    borderRadius: 12,
    paddingVertical: 14,
  },
  saveButtonDisabled: {
    opacity: 0.5,
  },
  saveButtonText: {
    color: C.white,
    fontSize: 16,
    fontWeight: '700',
  },
  saveRow: {
    marginTop: 8,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 24,
  },
  typeBadge: {
    alignItems: 'center',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  typeBadgeText: {
    fontSize: 14,
    fontWeight: '500',
  },
});
