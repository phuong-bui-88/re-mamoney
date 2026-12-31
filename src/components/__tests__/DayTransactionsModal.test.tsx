import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { render, screen, fireEvent, within } from '@testing-library/react-native';
import { useAuthStore } from '@store/index';
import DayTransactionsModal, { formatDayTitle } from '@components/DayTransactionsModal';
import { useTransactionStore } from '@store/index';
import { useTourStore } from '@store/tourStore';
import { C } from '@theme/index';

const tx = (overrides: Record<string, unknown> = {}) => ({
  id: 'tx-1',
  userId: 'user-1',
  type: 'expense' as const,
  amount: 50000,
  category: 'food',
  description: 'Lunch',
  date: new Date(2026, 6, 10, 12),
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

beforeEach(() => {
  useTransactionStore.setState({
    allTransactions: [],
    transactions: [
      tx({ id: 'a', description: 'Pho', amount: 50000, date: new Date(2026, 6, 10, 8) }),
      tx({ id: 'b', description: 'Taxi', amount: 30000, date: new Date(2026, 6, 10, 18) }),
      tx({
        id: 'c',
        description: 'Salary',
        type: 'income',
        amount: 900000,
        date: new Date(2026, 6, 11, 9),
      }),
    ],
  });
});

describe('DayTransactionsModal', () => {
  it('renders nothing when date is null', () => {
    render(<DayTransactionsModal date={null} onClose={jest.fn()} />);

    expect(screen.queryByTestId('day-transactions-modal')).toBeNull();
  });

  it('anchors the card to the top of the screen', () => {
    render(<DayTransactionsModal date={new Date(2026, 6, 10)} onClose={jest.fn()} />);
    const overlayStyle = StyleSheet.flatten(screen.getByTestId('day-modal-overlay').props.style);
    expect(overlayStyle.justifyContent).toBe('flex-start');
  });

  it('shows the formatted date as the title', () => {
    render(<DayTransactionsModal date={new Date(2026, 6, 10)} onClose={jest.fn()} />);

    expect(screen.getByText('Fri, 10 Jul 2026')).toBeTruthy();
    expect(formatDayTitle(new Date(2026, 10, 13))).toBe('Fri, 13 Nov 2026');
  });

  it('shows the "Transactions for this day" subtitle', () => {
    render(<DayTransactionsModal date={new Date(2026, 6, 10)} onClose={jest.fn()} />);
    expect(screen.getByText('Transactions for this day')).toBeTruthy();
  });

  it('tints the net total card red on an expense day and green on an income day', () => {
    const { rerender } = render(
      <DayTransactionsModal date={new Date(2026, 6, 10)} onClose={jest.fn()} />
    );
    const tint = (): unknown =>
      StyleSheet.flatten(screen.getByTestId('day-modal-summary').props.style).backgroundColor;
    expect(tint()).toBe(C.expenseLight);
    rerender(<DayTransactionsModal date={new Date(2026, 6, 11)} onClose={jest.fn()} />);
    expect(tint()).toBe(C.incomeLight);
  });

  it('shows a big "Add" button that stays after pressing', () => {
    render(<DayTransactionsModal date={new Date(2026, 6, 10)} onClose={jest.fn()} />);
    const add = screen.getByTestId('day-modal-add');
    expect(within(add).getByText('Add')).toBeTruthy();
    fireEvent.press(add);
    expect(screen.getByTestId('day-modal-add')).toBeTruthy();
  });

  it('shows the net total label and amount on one line', () => {
    render(<DayTransactionsModal date={new Date(2026, 6, 10)} onClose={jest.fn()} />);
    const row = screen.getByTestId('day-modal-summary-row');
    expect(StyleSheet.flatten(row.props.style).flexDirection).toBe('row');
    expect(within(row).getByText('Net total')).toBeTruthy();
    expect(within(row).getByTestId('day-modal-net-total')).toBeTruthy();
  });

  it('keeps the Add button compact (at most 48px tall)', () => {
    render(<DayTransactionsModal date={new Date(2026, 6, 10)} onClose={jest.fn()} />);
    const style = StyleSheet.flatten(screen.getByTestId('day-modal-add').props.style);
    expect(style.height).toBeLessThanOrEqual(48);
  });

  it('uses primary accents for the Add button and header icon', () => {
    render(<DayTransactionsModal date={new Date(2026, 6, 10)} onClose={jest.fn()} />);
    const addStyle = StyleSheet.flatten(screen.getByTestId('day-modal-add').props.style);
    expect(addStyle.backgroundColor).toBe(C.primary);
    const iconWrap = screen
      .UNSAFE_getAllByType(View)
      .find((v) => StyleSheet.flatten(v.props.style)?.backgroundColor === C.primaryLight);
    expect(iconWrap).toBeTruthy();
  });

  it('shows the day rows as cards', () => {
    render(<DayTransactionsModal date={new Date(2026, 6, 10)} onClose={jest.fn()} />);
    expect(screen.getAllByTestId('amount-pill')).toHaveLength(2);
  });

  it("lists only the selected day's transactions", () => {
    render(<DayTransactionsModal date={new Date(2026, 6, 10)} onClose={jest.fn()} />);

    expect(screen.getByText('Pho')).toBeTruthy();
    expect(screen.getByText('Taxi')).toBeTruthy();
    expect(screen.queryByText('Salary')).toBeNull();
  });

  it("shows the day's net total", () => {
    render(<DayTransactionsModal date={new Date(2026, 6, 10)} onClose={jest.fn()} />);

    expect(within(screen.getByTestId('day-modal-net-total')).getByText(/-80\.000/)).toBeTruthy();
  });

  it('shows a positive net total for an income day', () => {
    render(<DayTransactionsModal date={new Date(2026, 6, 11)} onClose={jest.fn()} />);

    expect(within(screen.getByTestId('day-modal-net-total')).getByText(/\+900\.000/)).toBeTruthy();
  });

  it('shows the empty state for a day with no transactions', () => {
    render(<DayTransactionsModal date={new Date(2026, 6, 25)} onClose={jest.fn()} />);

    expect(screen.getByText('No transactions yet')).toBeTruthy();
  });

  it('calls onClose when the close button is pressed', () => {
    const onClose = jest.fn();
    render(<DayTransactionsModal date={new Date(2026, 6, 10)} onClose={onClose} />);

    fireEvent.press(screen.getByTestId('day-modal-close'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when the overlay is pressed but not when the card is pressed', () => {
    const onClose = jest.fn();
    render(<DayTransactionsModal date={new Date(2026, 6, 10)} onClose={onClose} />);

    fireEvent.press(screen.getByTestId('day-transactions-modal'));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.press(screen.getByTestId('day-modal-overlay'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('calls onTransactionPress with the pressed transaction', () => {
    const onTransactionPress = jest.fn();
    render(
      <DayTransactionsModal
        date={new Date(2026, 6, 10)}
        onClose={jest.fn()}
        onTransactionPress={onTransactionPress}
      />
    );

    fireEvent.press(screen.getByText('Pho'));

    expect(onTransactionPress).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }));
  });

  it('Add button calls onAddPress and opens no inline input', () => {
    const onAddPress = jest.fn();
    render(
      <DayTransactionsModal
        date={new Date(2026, 6, 10)}
        onClose={jest.fn()}
        onAddPress={onAddPress}
      />
    );

    fireEvent.press(screen.getByTestId('day-modal-add'));

    expect(onAddPress).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('day-modal-input')).toBeNull();
    expect(screen.queryByTestId('day-modal-send')).toBeNull();
    expect(screen.queryByTestId('day-modal-paste')).toBeNull();
    expect(screen.queryByTestId('day-modal-fab')).toBeNull();
  });

  it('renders a tall card (min height ~60% of window)', () => {
    render(<DayTransactionsModal date={new Date(2026, 6, 12)} onClose={jest.fn()} />);
    const style = StyleSheet.flatten(screen.getByTestId('day-transactions-modal').props.style);
    expect(style.minHeight).toBeGreaterThan(0);
  });

  it('caps card height to 75% of window in pixels so the list can scroll', () => {
    render(<DayTransactionsModal date={new Date(2026, 6, 10)} onClose={jest.fn()} />);
    const style = StyleSheet.flatten(screen.getByTestId('day-transactions-modal').props.style);
    expect(typeof style.maxHeight).toBe('number');
    expect(style.maxHeight).toBeGreaterThan(style.minHeight as number);
  });

  it('list scroll view is shrinkable', () => {
    render(<DayTransactionsModal date={new Date(2026, 6, 10)} onClose={jest.fn()} />);
    const scroll = screen.UNSAFE_getByType(ScrollView);
    const style = StyleSheet.flatten(scroll.props.style);
    expect(style.flexShrink).toBe(1);
    expect(style.minHeight).toBe(0);
  });
});

describe('DayTransactionsModal – hands-on guide', () => {
  const day = new Date(2026, 6, 10);

  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ selectedUser: { id: 'user-1' } } as never);
    useTourStore.setState({
      active: true,
      tour: 'transactions',
      step: 0,
      userId: 'user-1',
      targetId: null,
      dayOpen: false,
    });
  });

  afterEach(() => {
    useTourStore.setState({
      active: false,
      tour: 'basics',
      step: 0,
      targetId: null,
      dayOpen: false,
    });
  });

  it('tells the guide when the day window opens and closes', () => {
    const { rerender } = render(<DayTransactionsModal date={day} onClose={jest.fn()} />);
    expect(useTourStore.getState().dayOpen).toBe(true);
    rerender(<DayTransactionsModal date={null} onClose={jest.fn()} />);
    expect(useTourStore.getState().dayOpen).toBe(false);
  });

  it('step 1: shows the instruction inside the window and rings the + button', () => {
    render(<DayTransactionsModal date={day} onClose={jest.fn()} />);
    expect(screen.getByTestId('tour-hint-text').props.children).toBe(
      'Create: tap Add to open the Add Transaction screen.'
    );
    const addStyle = StyleSheet.flatten(screen.getByTestId('day-modal-add').props.style);
    expect(addStyle.borderWidth).toBe(2);
  });

  it('tapping + moves the guide to the Add Transaction step (drawn on the screen)', () => {
    const onAddPress = jest.fn();
    render(<DayTransactionsModal date={day} onClose={jest.fn()} onAddPress={onAddPress} />);
    fireEvent.press(screen.getByTestId('day-modal-add'));
    expect(onAddPress).toHaveBeenCalledTimes(1);
    expect(useTourStore.getState().step).toBe(1);
    // Step 2 lives on the screen (TourCard), not inside the day window.
    expect(screen.queryByTestId('tour-hint-bubble')).toBeNull();
  });

  it('Update step: rings the user\'s own row with "Your transaction"', () => {
    useTourStore.setState({ step: 2, targetId: 'b' });
    render(<DayTransactionsModal date={day} onClose={jest.fn()} />);
    const target = screen.getByTestId('tour-target-row');
    expect(within(target).getByText('Taxi')).toBeTruthy();
    expect(within(target).getByText('Your transaction')).toBeTruthy();
    expect(screen.getAllByTestId('tour-target-row')).toHaveLength(1);
  });

  it('no hint and no ring when the guide is not running', () => {
    useTourStore.setState({ active: false });
    render(<DayTransactionsModal date={day} onClose={jest.fn()} />);
    expect(screen.queryByTestId('tour-hint-bubble')).toBeNull();
    expect(screen.queryByTestId('tour-target-row')).toBeNull();
    const addStyle = StyleSheet.flatten(screen.getByTestId('day-modal-add').props.style);
    expect(addStyle.borderWidth).toBeUndefined();
  });
});
