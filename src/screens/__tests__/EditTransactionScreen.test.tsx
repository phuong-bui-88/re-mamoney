import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import EditTransactionScreen from '@screens/EditTransactionScreen';
import { useTransactionStore } from '@store/index';
import { useTourStore } from '@store/tourStore';
import firebaseService from '@services/firebase';

jest.useFakeTimers();

const mockGoBack = jest.fn();
const mockNavigate = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({
    goBack: mockGoBack,
    navigate: mockNavigate,
  }),
  useRoute: () => ({
    params: { transactionId: 'tx-1' },
  }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 16, left: 0, right: 0 }),
}));

jest.mock('@utils/currency', () => ({
  formatCurrency: jest.fn((v: number) => `${v}`),
  formatDate: jest.fn(() => '01/07/2026'),
  getMonthStart: jest.fn((d: Date) => d),
  getMonthEnd: jest.fn((d: Date) => d),
}));

jest.mock('@utils/dateParser', () => ({
  parseDate: jest.fn((d: string) => new Date(d)),
}));

jest.mock('@utils/categories', () => ({
  CATEGORY_ICONS: { food: 'restaurant-outline' },
  CATEGORY_LABELS: { food: 'Food' },
  CATEGORY_COLORS: { food: '#000' },
  FALLBACK_COLORS: ['#ccc'],
  EXPENSE_CATEGORIES: ['food'],
  INCOME_CATEGORIES: ['salary'],
}));

const mockTransaction = {
  id: 'tx-1',
  userId: 'user-1',
  type: 'expense' as const,
  amount: 50000,
  category: 'food',
  description: 'Lunch',
  date: new Date('2026-07-01T10:00:00'),
  createdAt: new Date('2026-07-01T10:00:00'),
  updatedAt: new Date('2026-07-01T10:00:00'),
};

beforeEach(() => {
  jest.clearAllTimers();
  jest.clearAllMocks();

  (firebaseService.updateTransaction as jest.Mock).mockResolvedValue(undefined);

  useTransactionStore.setState({
    allTransactions: [mockTransaction],
    transactions: [mockTransaction],
    periodStart: null,
    periodEnd: null,
    totalIncome: 0,
    totalExpense: 50000,
    balance: -50000,
    isLoading: false,
    error: null,
  });
});

describe('EditTransactionScreen', () => {
  it('renders with correct fields when navigated to with valid transactionId', () => {
    render(<EditTransactionScreen />);

    expect(screen.getByDisplayValue('Lunch')).toBeTruthy();
    expect(screen.getByDisplayValue('50')).toBeTruthy();
    expect(screen.getByText('Expense')).toBeTruthy();
    expect(screen.getByText('Food')).toBeTruthy();
  });

  it('renders in-screen header, all five field labels and the save button', () => {
    render(<EditTransactionScreen />);

    expect(screen.getByText('Edit Transaction')).toBeTruthy();
    ['Description:', 'Amount:', 'Type:', 'Category:', 'Date:'].forEach((l) =>
      expect(screen.getByText(l)).toBeTruthy()
    );
    expect(screen.getByText('Save Changes')).toBeTruthy();
  });

  it('back button in header navigates back', () => {
    render(<EditTransactionScreen />);
    fireEvent.press(screen.getByLabelText('Go back'));
    expect(mockGoBack).toHaveBeenCalled();
  });

  it('goes back gracefully if transactionId not found in store', () => {
    useTransactionStore.setState({
      allTransactions: [],
      transactions: [],
    });

    render(<EditTransactionScreen />);

    expect(mockGoBack).toHaveBeenCalled();
  });

  it('save calls updateTransaction with correct id', async () => {
    render(<EditTransactionScreen />);

    const saveButton = screen.getByText('Save Changes');
    fireEvent.press(saveButton);

    await waitFor(() => {
      expect(firebaseService.updateTransaction).toHaveBeenCalledWith(
        'tx-1',
        expect.objectContaining({
          description: 'Lunch',
          amount: 50000,
          category: 'food',
        })
      );
    });
  });

  it('saves on a single pressIn (first tap while keyboard is open)', async () => {
    render(<EditTransactionScreen />);

    fireEvent(screen.getByText('Save Changes'), 'pressIn');

    await waitFor(() => {
      expect(firebaseService.updateTransaction).toHaveBeenCalledTimes(1);
    });
  });

  it('saves only once when pressIn and press fire for one tap', async () => {
    render(<EditTransactionScreen />);

    const saveButton = screen.getByText('Save Changes');
    fireEvent(saveButton, 'pressIn');
    fireEvent.press(saveButton);

    await waitFor(() => {
      expect(mockGoBack).toHaveBeenCalled();
    });
    expect(firebaseService.updateTransaction).toHaveBeenCalledTimes(1);
  });

  it('navigates back after successful save', async () => {
    render(<EditTransactionScreen />);

    const saveButton = screen.getByText('Save Changes');
    fireEvent.press(saveButton);

    await waitFor(() => {
      expect(mockGoBack).toHaveBeenCalled();
    });
  });

  it('opens calendar modal when date trigger is pressed', () => {
    render(<EditTransactionScreen />);

    const dateTrigger = screen.getByText('01/07/2026');
    fireEvent.press(dateTrigger);

    expect(screen.getByText('Select Date')).toBeTruthy();
    expect(screen.getByText('July 2026')).toBeTruthy();
  });

  it('closes calendar modal when cancel is pressed', () => {
    render(<EditTransactionScreen />);

    const dateTrigger = screen.getByText('01/07/2026');
    fireEvent.press(dateTrigger);
    expect(screen.getByText('Select Date')).toBeTruthy();

    const cancelBtn = screen.getByText('Cancel');
    fireEvent.press(cancelBtn);

    expect(screen.queryByText('Select Date')).toBeNull();
  });

  it('navigates months in calendar', () => {
    render(<EditTransactionScreen />);

    const dateTrigger = screen.getByText('01/07/2026');
    fireEvent.press(dateTrigger);

    expect(screen.getByText('July 2026')).toBeTruthy();

    const nextBtn = screen.getByTestId('calendar-next-month');
    fireEvent.press(nextBtn);

    expect(screen.getByText('August 2026')).toBeTruthy();
  });
});

describe('EditTransactionScreen – hands-on guide', () => {
  beforeEach(() => {
    useTourStore.setState({
      active: true,
      tour: 'transactions',
      step: 3,
      userId: 'user-1',
      targetId: 'tx-1',
      dayOpen: false,
    });
  });

  afterEach(() => {
    useTourStore.setState({ active: false, tour: 'basics', step: 0, targetId: null });
  });

  it('shows the Update instruction above Save and rings the Save button', () => {
    render(<EditTransactionScreen />);
    expect(screen.getByTestId('tour-hint-text').props.children).toBe(
      'Change the amount, category or date, then tap Save Changes.'
    );
    expect(StyleSheet.flatten(screen.getByTestId('edit-save').props.style).borderWidth).toBe(2);
  });

  it('saving moves the guide on to Delete', async () => {
    render(<EditTransactionScreen />);
    fireEvent.press(screen.getByText('Save Changes'));
    await waitFor(() => expect(useTourStore.getState().step).toBe(4));
    expect(mockGoBack).toHaveBeenCalled();
  });

  it('leaving without saving goes back to "tap your transaction"', () => {
    const { unmount } = render(<EditTransactionScreen />);
    unmount();
    expect(useTourStore.getState().step).toBe(2);
  });

  it('no hint and no ring when the guide is not running', () => {
    useTourStore.setState({ active: false });
    render(<EditTransactionScreen />);
    expect(screen.queryByTestId('tour-hint-bubble')).toBeNull();
    expect(
      StyleSheet.flatten(screen.getByTestId('edit-save').props.style).borderWidth
    ).toBeUndefined();
  });
});
