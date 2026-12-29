import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useTransactionStore } from '@store/index';
import { useAuthStore } from '@store/index';
import { useTourStore } from '@store/tourStore';
import firebaseService from '@services/firebase';
import type { Transaction } from '@/types';
import {
  MonthCalendar,
  DayTransactionsModal,
  FloatingActionButton,
  ScreenBackground,
  ScreenHeader,
  NetTotalCard,
  FilteredTransactionList,
} from '@components/index';
import { getMonthStart, getMonthEnd } from '@utils/currency';
import { C } from '@theme/index';

export default function TransactionListScreen(): React.ReactElement {
  const { selectedUser } = useAuthStore();
  const {
    selectedMonth,
    selectedYear,
    setSelectedMonth,
    setSelectedYear,
    transactions,
    allTransactions,
  } = useTransactionStore();
  const navigation = useNavigation();
  const [popupDate, setPopupDate] = useState<Date | null>(null);

  useEffect(() => {
    if (!selectedUser) return;

    const startDate = getMonthStart(new Date(selectedYear, selectedMonth));
    const endDate = getMonthEnd(new Date(selectedYear, selectedMonth));
    useTransactionStore.getState().setPeriod(startDate, endDate);

    const unsubscribe = firebaseService.subscribeToTransactions(
      { userId: selectedUser.id },
      (transactions) => {
        useTransactionStore.getState().setAllTransactions(transactions);
      }
    );
    // Copies of disabled recurring rules stay saved but are hidden from lists and totals.
    const unsubscribeRules = firebaseService.subscribeToRecurringRules(selectedUser.id, (rules) => {
      useTransactionStore
        .getState()
        .setHiddenRuleIds(rules.filter((r) => !r.active).map((r) => r.id));
    });
    return () => {
      unsubscribe();
      unsubscribeRules();
    };
  }, [selectedUser]);

  useEffect(() => {
    if (!selectedUser) return;
    const startDate = getMonthStart(new Date(selectedYear, selectedMonth));
    const endDate = getMonthEnd(new Date(selectedYear, selectedMonth));
    useTransactionStore.getState().setPeriod(startDate, endDate);
  }, [selectedUser, selectedMonth, selectedYear]);

  const closePopup = useCallback(() => {
    setPopupDate(null);
  }, []);

  useFocusEffect(
    useCallback(() => {
      closePopup();
    }, [closePopup])
  );

  const handleDayPress = useCallback(
    (day: number | null) => {
      if (day === null) {
        setPopupDate(null);
        return;
      }
      setPopupDate(new Date(selectedYear, selectedMonth, day));
    },
    [selectedMonth, selectedYear]
  );

  const handleMonthChange = useCallback(
    (month: number) => {
      setSelectedMonth(month);
      closePopup();
    },
    [setSelectedMonth, closePopup]
  );

  const handleYearChange = useCallback(
    (year: number) => {
      setSelectedYear(year);
      closePopup();
    },
    [setSelectedYear, closePopup]
  );

  const handleAddTransaction = useCallback(() => {
    const date = popupDate;
    closePopup();
    (navigation as any).navigate('AddTransaction', date ? { date: date.toISOString() } : undefined);
  }, [navigation, closePopup, popupDate]);

  const handlePopupTransactionPress = useCallback(
    (transaction: Transaction) => {
      useTourStore.getState().notify('edit-opened', transaction.id);
      setPopupDate(null);
      (navigation.getParent() as any)?.navigate('EditTransaction', {
        transactionId: transaction.id,
      });
    },
    [navigation]
  );

  const handleHistoryTransactionPress = useCallback(
    (transaction: Transaction) => {
      (navigation.getParent() as any)?.navigate('EditTransaction', {
        transactionId: transaction.id,
      });
    },
    [navigation]
  );

  const netTotal = useMemo(
    () => transactions.reduce((sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount), 0),
    [transactions]
  );

  return (
    <View style={styles.container}>
      <ScreenBackground />
      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        testID="transaction-list-scroll"
      >
        <ScreenHeader icon="wallet" title="Transactions" testID="transactions-header" />
        <MonthCalendar
          month={selectedMonth}
          year={selectedYear}
          transactions={allTransactions}
          onMonthChange={handleMonthChange}
          onYearChange={handleYearChange}
          selectedDay={popupDate ? popupDate.getDate() : null}
          onDayPress={handleDayPress}
        />

        <NetTotalCard amount={netTotal} />

        <Text style={styles.historyTitle}>History</Text>
        <FilteredTransactionList
          filterMode="month"
          sortOrder="desc"
          onTransactionPress={handleHistoryTransactionPress}
        />
      </ScrollView>

      <DayTransactionsModal
        date={popupDate}
        onClose={closePopup}
        onTransactionPress={handlePopupTransactionPress}
        onAddPress={handleAddTransaction}
      />

      <FloatingActionButton onPress={handleAddTransaction} testID="add-transaction-fab" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: C.bg,
    flex: 1,
  },
  historyTitle: {
    color: C.textDark,
    fontSize: 16,
    fontWeight: '700',
    paddingBottom: 4,
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  scroll: {
    flex: 1,
  },
});
