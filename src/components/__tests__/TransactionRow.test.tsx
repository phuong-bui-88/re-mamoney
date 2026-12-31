import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen, within } from '@testing-library/react-native';
import { C } from '@theme/index';
import TransactionRow from '@components/TransactionRow';
import type { Transaction } from '@/types';

jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const MockSwipeable = ({ children }: { children: React.ReactNode }) => children;
  return MockSwipeable;
});

const baseTransaction: Transaction = {
  id: 'tx-1',
  userId: 'user-1',
  type: 'expense',
  amount: 50000,
  category: 'food',
  description: 'Lunch',
  date: new Date('2026-07-15T10:00:00'),
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('TransactionRow', () => {
  it('renders category text', () => {
    render(<TransactionRow transaction={baseTransaction} />);
    expect(screen.getByText('food')).toBeTruthy();
  });

  it('renders description text', () => {
    render(<TransactionRow transaction={baseTransaction} />);
    expect(screen.getByText('Lunch')).toBeTruthy();
  });

  it('renders formatted amount with minus sign for expense', () => {
    render(<TransactionRow transaction={baseTransaction} />);
    expect(screen.getByText(/-50.000/)).toBeTruthy();
  });

  it('renders formatted amount with plus sign for income', () => {
    render(<TransactionRow transaction={{ ...baseTransaction, type: 'income', amount: 200000 }} />);
    expect(screen.getByText(/\+200.000/)).toBeTruthy();
  });

  it('renders formatted date', () => {
    render(<TransactionRow transaction={baseTransaction} />);
    expect(screen.getByText('15/07/2026')).toBeTruthy();
  });

  it('renders without onDelete callback', () => {
    render(<TransactionRow transaction={baseTransaction} />);
    expect(screen.getByText('Lunch')).toBeTruthy();
  });

  it('renders with onDelete callback (Swipeable wrapper)', () => {
    const onDelete = jest.fn();
    render(<TransactionRow transaction={baseTransaction} onDelete={onDelete} />);
    expect(screen.getByText('Lunch')).toBeTruthy();
  });
});

describe('TransactionRow – card variant (day popup)', () => {
  it('shows the expense amount in a red-tinted pill', () => {
    render(<TransactionRow transaction={baseTransaction} variant="card" />);
    const pill = screen.getByTestId('amount-pill');
    expect(StyleSheet.flatten(pill.props.style).backgroundColor).toBe(C.expenseLight);
    expect(within(pill).getByText(/-50\.000/)).toBeTruthy();
  });

  it('shows the income amount in a green-tinted pill', () => {
    render(
      <TransactionRow
        transaction={{ ...baseTransaction, type: 'income', amount: 200000 }}
        variant="card"
      />
    );
    const pill = screen.getByTestId('amount-pill');
    expect(StyleSheet.flatten(pill.props.style).backgroundColor).toBe(C.incomeLight);
    expect(within(pill).getByText(/\+200\.000/)).toBeTruthy();
  });

  it('shows category then a one-line description, and no date (the popup header has it)', () => {
    render(<TransactionRow transaction={baseTransaction} variant="card" />);
    const row = screen.getByTestId('card-row-tx-1');
    expect(within(row).getByText('food')).toBeTruthy();
    expect(within(row).getByText('Lunch').props.numberOfLines).toBe(1);
    expect(within(row).queryByText('15/07/2026')).toBeNull();
  });

  it('keeps the category icon small (36px, at most 40px) so more rows fit', () => {
    render(<TransactionRow transaction={baseTransaction} variant="card" />);
    const row = screen.getByTestId('card-row-tx-1');
    const icon = row.children[0];
    if (typeof icon === 'string') throw new Error('expected the icon view first');
    const size = StyleSheet.flatten(icon.props.style);
    expect(size.height).toBeLessThanOrEqual(40);
  });

  it('default variant has no pill (main list unchanged)', () => {
    render(<TransactionRow transaction={baseTransaction} />);
    expect(screen.queryByTestId('amount-pill')).toBeNull();
    expect(screen.queryByTestId('card-row-tx-1')).toBeNull();
  });
});

describe('TransactionRow — recurring tag', () => {
  const recurringTx: Transaction = {
    ...baseTransaction,
    id: 'r-1',
    recurringId: 'rule-1',
    recurrence: 'weekly',
  };

  it.each(['default', 'card'] as const)(
    'recurring_row_shows_repeat_tag_with_frequency (%s)',
    (variant) => {
      render(<TransactionRow transaction={recurringTx} variant={variant} />);
      const tag = screen.getByTestId('recurring-tag-r-1');
      expect(within(tag).getByText('Every week')).toBeTruthy();
      expect(within(tag).getByText('repeat')).toBeTruthy();
    }
  );

  it('normal_row_has_no_repeat_tag', () => {
    render(<TransactionRow transaction={baseTransaction} variant="card" />);
    expect(screen.queryByTestId('recurring-tag-tx-1')).toBeNull();
  });

  it('missing_recurrence_falls_back_to_monthly_label', () => {
    render(
      <TransactionRow transaction={{ ...recurringTx, recurrence: undefined }} variant="card" />
    );
    expect(screen.getByText('Every month')).toBeTruthy();
  });

  it('recurring tag text uses the primary color', () => {
    render(<TransactionRow transaction={recurringTx} variant="card" />);
    const tag = screen.getByTestId('recurring-tag-r-1');
    const label = within(tag).getByText('Every week');
    expect(StyleSheet.flatten(label.props.style).color).toBe(C.primary);
  });
});
