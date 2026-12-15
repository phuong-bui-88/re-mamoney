import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { C } from '@theme/index';
import { useTransactionStore } from '@store/index';
import { useAuthStore } from '@store/index';
import firebaseService from '@services/firebase';
import { generateDueRecurring } from '@services/recurring';
import {
  CategoryChart,
  PeriodFilter,
  StatisticsCard,
  FloatingActionButton,
  MonthlyChart,
  MonthlyLineChart,
  ScreenBackground,
  ScreenHeader,
} from '@components/index';
import type { ChartMode } from '@components/PeriodFilter';
import { getMonthStart, getMonthEnd } from '@utils/currency';

export default function HomeScreen(): React.ReactElement {
  const scrollRef = useRef<ScrollView>(null);
  const categoryChartY = useRef(0);
  const { selectedUser } = useAuthStore();
  const {
    selectedMonth,
    selectedYear,
    totalIncome,
    totalExpense,
    setSelectedMonth,
    setSelectedYear,
  } = useTransactionStore();
  const navigation = useNavigation();
  const [chartMode, setChartMode] = useState<ChartMode>('bar');

  const netChange = totalIncome - totalExpense;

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
    // Missed recurring occurrences are written to Firestore; the listener above shows them.
    generateDueRecurring(selectedUser.id);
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

  const handleExpensePress = useCallback(() => {
    scrollRef.current?.scrollTo({ y: categoryChartY.current, animated: true });
  }, []);

  const handleCategoryLayout = useCallback((e: { nativeEvent: { layout: { y: number } } }) => {
    categoryChartY.current = e.nativeEvent.layout.y;
  }, []);

  const handleAddTransaction = useCallback(() => {
    navigation.navigate('AddTransaction' as never);
  }, [navigation]);

  const handleActiveMonthPress = useCallback(() => {
    navigation.navigate('Transactions' as never);
  }, [navigation]);

  const handleInfo = useCallback(() => {
    Alert.alert(
      'Net Change',
      'Net Change is the difference between your total income and total expenses for the selected period.'
    );
  }, []);

  const handleChartModeToggle = useCallback(() => {
    setChartMode((mode) => (mode === 'bar' ? 'line' : 'bar'));
  }, []);

  const handleMonthlyInfo = useCallback(() => {
    Alert.alert(
      'Monthly Net',
      'Net amount per month is calculated as income minus expenses for that month in the selected year.'
    );
  }, []);

  return (
    <View style={styles.container}>
      <ScreenBackground />
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        testID="dashboard-scroll"
      >
        <ScreenHeader icon="stats-chart" title="Dashboard" testID="dashboard-header" />
        <PeriodFilter
          year={selectedYear}
          onYearChange={setSelectedYear}
          chartMode={chartMode}
          onChartModeToggle={handleChartModeToggle}
        />

        {chartMode === 'bar' ? (
          <MonthlyChart
            onMonthSelect={setSelectedMonth}
            onActiveMonthPress={handleActiveMonthPress}
            onInfoPress={handleMonthlyInfo}
          />
        ) : (
          <MonthlyLineChart
            onMonthSelect={setSelectedMonth}
            onActiveMonthPress={handleActiveMonthPress}
            onInfoPress={handleMonthlyInfo}
          />
        )}

        <StatisticsCard
          netChange={netChange}
          expense={totalExpense}
          income={totalIncome}
          onInfoPress={handleInfo}
          onExpensePress={handleExpensePress}
        />
        <View onLayout={handleCategoryLayout}>
          <CategoryChart />
        </View>
      </ScrollView>

      <FloatingActionButton onPress={handleAddTransaction} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: C.bg,
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
});
