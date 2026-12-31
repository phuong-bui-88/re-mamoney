import React, { useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { useTransactionStore } from '@store/index';
import { useTourStore } from '@store/tourStore';
import type { Transaction } from '@/types';
import { formatCurrency } from '@utils/currency';
import { C } from '@theme/index';
import { TOURS } from '@utils/tour';
import FilteredTransactionList from './FilteredTransactionList';
import TourHint from './TourHint';
import { tourRing } from '@styles/index';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

interface DayTransactionsModalProps {
  date: Date | null;
  onClose: () => void;
  onTransactionPress?: (transaction: Transaction) => void;
  onAddPress?: () => void;
}

export function formatDayTitle(date: Date): string {
  return `${WEEKDAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export default function DayTransactionsModal({
  date,
  onClose,
  onTransactionPress,
  onAddPress,
}: DayTransactionsModalProps): React.ReactElement {
  const { transactions } = useTransactionStore();
  const { height: windowHeight } = useWindowDimensions();
  const minHeight = Math.round(windowHeight * 0.6);
  const maxHeight = Math.round(windowHeight * 0.75);

  // Tell the hands-on guide whether a day window is open.
  const isOpen = date !== null;
  useEffect(() => {
    const { notify } = useTourStore.getState();
    notify(isOpen ? 'day-opened' : 'day-closed');
    return () => {
      if (isOpen) useTourStore.getState().notify('day-closed');
    };
  }, [isOpen]);

  // The control the current hands-on guide step points at, if any.
  const tourWaitFor = useTourStore((state) =>
    state.active ? TOURS[state.tour].steps[state.step]?.waitFor : undefined
  );
  const tourTargetId = useTourStore((state) => (state.active ? state.targetId : null));

  const netTotal = useMemo(() => {
    if (!date) return 0;
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);
    return transactions
      .filter((t) => t.date >= startOfDay && t.date <= endOfDay)
      .reduce((sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount), 0);
  }, [transactions, date]);

  return (
    <Modal visible={date !== null} transparent animationType="fade" onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.root}>
        <Pressable style={styles.overlay} onPress={onClose} testID="day-modal-overlay">
          <KeyboardAvoidingView
            behavior={
              Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined
            }
            style={styles.kav}
          >
            <Pressable
              style={[styles.card, { minHeight, maxHeight }]}
              onPress={() => {}}
              testID="day-transactions-modal"
            >
              {date && (
                <>
                  <View style={styles.header}>
                    <View style={styles.headerIcon}>
                      <Ionicons name="calendar-outline" size={20} color={C.primary} />
                    </View>
                    <View style={styles.headerText}>
                      <Text style={styles.title} numberOfLines={1}>
                        {formatDayTitle(date)}
                      </Text>
                      <Text style={styles.subtitle}>Transactions for this day</Text>
                    </View>
                    <TouchableOpacity
                      onPress={onClose}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      style={styles.closeBtn}
                      testID="day-modal-close"
                      accessibilityLabel="Close"
                    >
                      <Ionicons name="close" size={18} color={C.textDark} />
                    </TouchableOpacity>
                  </View>
                  <View
                    style={[
                      styles.summary,
                      { backgroundColor: netTotal < 0 ? C.expenseLight : C.incomeLight },
                    ]}
                    testID="day-modal-summary"
                  >
                    <View style={StyleSheet.absoluteFill} pointerEvents="none">
                      <Svg width="100%" height="100%">
                        <Defs>
                          <LinearGradient id="dayNetFade" x1="0" y1="0" x2="1" y2="0">
                            <Stop offset="0" stopColor={C.white} stopOpacity={0.5} />
                            <Stop offset="1" stopColor={C.white} stopOpacity={0} />
                          </LinearGradient>
                        </Defs>
                        <Rect x="0" y="0" width="100%" height="100%" fill="url(#dayNetFade)" />
                      </Svg>
                    </View>
                    <Ionicons
                      name="wallet"
                      size={22}
                      color={netTotal < 0 ? C.expenseStrong : C.green}
                    />
                    <View style={styles.summaryText} testID="day-modal-summary-row">
                      <Text style={styles.summaryLabel}>Net total</Text>
                      <Text
                        testID="day-modal-net-total"
                        style={[
                          styles.summaryAmount,
                          netTotal >= 0 ? styles.income : styles.expense,
                        ]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                      >
                        {netTotal >= 0 ? '+' : ''}
                        {formatCurrency(netTotal)}
                      </Text>
                    </View>
                  </View>
                  <TourHint where="day-modal" />
                  <ScrollView
                    style={styles.list}
                    contentContainerStyle={styles.listContent}
                    keyboardShouldPersistTaps="handled"
                  >
                    <FilteredTransactionList
                      filterMode="day"
                      selectedDate={date}
                      onTransactionPress={onTransactionPress}
                      variant="card"
                      highlightId={
                        tourWaitFor === 'edit-opened' || tourWaitFor === 'transaction-deleted'
                          ? tourTargetId
                          : null
                      }
                    />
                  </ScrollView>
                  <TouchableOpacity
                    onPress={() => {
                      useTourStore.getState().notify('add-opened');
                      onAddPress?.();
                    }}
                    style={[styles.addBtn, tourWaitFor === 'add-opened' && tourRing.ring]}
                    activeOpacity={0.85}
                    testID="day-modal-add"
                    accessibilityRole="button"
                    accessibilityLabel="Add transaction"
                  >
                    <Ionicons name="add" size={22} color={C.white} />
                    <Text style={styles.addText}>Add</Text>
                  </TouchableOpacity>
                </>
              )}
            </Pressable>
          </KeyboardAvoidingView>
        </Pressable>
      </GestureHandlerRootView>
    </Modal>
  );
}

export const styles = StyleSheet.create({
  addBtn: {
    alignItems: 'center',
    backgroundColor: C.primary,
    borderRadius: 22,
    elevation: 3,
    flexDirection: 'row',
    gap: 6,
    height: 44,
    justifyContent: 'center',
    marginTop: 8,
    shadowColor: C.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
  },
  addText: {
    color: C.white,
    fontSize: 16,
    fontWeight: '700',
  },
  card: {
    backgroundColor: C.cardBg,
    borderRadius: 24,
    overflow: 'hidden',
    padding: 12,
    width: '100%',
  },
  closeBtn: {
    alignItems: 'center',
    backgroundColor: C.grayLight,
    borderRadius: 16,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  expense: {
    color: C.expenseStrong,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    paddingBottom: 10,
    paddingHorizontal: 2,
  },
  headerIcon: {
    alignItems: 'center',
    backgroundColor: C.primaryLight,
    borderRadius: 20,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  headerText: {
    flex: 1,
  },
  income: {
    color: C.green,
  },
  kav: {
    width: '100%',
  },
  list: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
  },
  listContent: {
    paddingVertical: 4,
  },
  overlay: {
    alignItems: 'center',
    backgroundColor: C.overlay,
    flex: 1,
    justifyContent: 'flex-start',
    padding: 16,
    paddingTop: 48,
  },
  root: {
    flex: 1,
  },
  subtitle: {
    color: C.textLight,
    fontSize: 12,
    marginTop: 1,
  },
  summary: {
    alignItems: 'center',
    borderRadius: 16,
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
    overflow: 'hidden',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  summaryAmount: {
    flexShrink: 1,
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'right',
  },
  summaryLabel: {
    color: C.textDark,
    fontSize: 14,
    fontWeight: '600',
  },
  summaryText: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
  },
  title: {
    color: C.textDark,
    fontSize: 17,
    fontWeight: '800',
  },
});
