import React from 'react';
import { render, screen } from '@testing-library/react-native';
import IncomeExpenseChart from '@components/IncomeExpenseChart';
import { useTransactionStore } from '@store/index';
import type { Transaction } from '@/types';

jest.mock('react-native-svg', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { View, Text } = require('react-native');
  const passthrough = ({ children, testID }: { children?: React.ReactNode; testID?: string }) =>
    React.createElement(View, { testID }, children);
  return {
    __esModule: true,
    default: passthrough,
    G: passthrough,
    Line: () => null,
    Rect: (props: Record<string, unknown>) =>
      React.createElement(View, { testID: props.testID }),
    Text: ({ children }: { children?: React.ReactNode }) =>
      React.createElement(Text, null, children),
  };
});

const tx = (overrides: Partial<Transaction>): Transaction => ({
  id: 'tx',
  userId: 'u',
  type: 'income',
  amount: 100000,
  category: 'salary',
  description: '',
  date: new Date(2026, 5, 15),
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

const seed = (allTransactions: Transaction[]): void => {
  useTransactionStore.setState({ allTransactions, transactions: [], selectedYear: 2026 });
};

beforeEach(() => seed([]));

describe('IncomeExpenseChart', () => {
  it('shows title, legend and empty state when the year has no data', () => {
    render(<IncomeExpenseChart />);
    expect(screen.getByText('Income vs Expense')).toBeTruthy();
    expect(screen.getByText('Income')).toBeTruthy();
    expect(screen.getByText('Expense')).toBeTruthy();
    expect(screen.getByText('No transactions in 2026')).toBeTruthy();
    expect(screen.queryByTestId('ie-income-5')).toBeNull();
  });

  it('draws an income and an expense bar for months with data', () => {
    seed([
      tx({ id: '1', amount: 500000, date: new Date(2026, 5, 10) }),
      tx({ id: '2', type: 'expense', amount: 200000, date: new Date(2026, 5, 20) }),
    ]);
    render(<IncomeExpenseChart />);

    expect(screen.getByTestId('ie-income-5')).toBeTruthy();
    expect(screen.getByTestId('ie-expense-5')).toBeTruthy();
    expect(screen.queryByTestId('ie-income-0')).toBeNull();
    expect(screen.queryByTestId('ie-expense-0')).toBeNull();
  });

  it('updates when the selected year changes', () => {
    seed([tx({ id: '1', amount: 500000, date: new Date(2025, 0, 10) })]);
    const { rerender } = render(<IncomeExpenseChart />);
    expect(screen.queryByTestId('ie-income-0')).toBeNull();

    useTransactionStore.setState({ selectedYear: 2025 });
    rerender(<IncomeExpenseChart />);
    expect(screen.getByTestId('ie-income-0')).toBeTruthy();
  });
});
