import React from 'react';
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react-native';
import AddTransactionScreen, {
  applyType,
  INPUT_MIN_HEIGHT,
  INPUT_MAX_HEIGHT,
} from '@screens/AddTransactionScreen';
import { useAuthStore, useTransactionStore } from '@store/index';
import { useTourStore } from '@store/tourStore';
import { parseTransactionMessage } from '@services/aiTransactionParser';
import { parseDate } from '@utils/dateParser';
import firebaseService from '@services/firebase';
import * as Clipboard from 'expo-clipboard';
import { ScrollView, StyleSheet } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';

const mockSwipeCalls: Array<((id: string) => void) | null> = [];
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  return ({ children, onSwipeableOpen }: any) => {
    React.useEffect(() => {
      mockSwipeCalls.push(onSwipeableOpen || null);
      return () => {
        mockSwipeCalls.length = 0;
      };
    }, []);
    return children;
  };
});

jest.useFakeTimers();

// The feed window is by createdAt (last 3 days): fixture timestamps must be
// recent while preserving the ordering the tests assert.
const recentCreatedAt = (hour: number, minute: number): Date => {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  if (d.getTime() > Date.now()) d.setDate(d.getDate() - 1);
  return d;
};

jest.mock('@utils/dateParser', () => ({
  parseDate: jest.fn((d: string) => new Date(d)),
}));

jest.mock('@utils/currency', () => ({
  formatCurrency: jest.fn((v: number) => `${v}`),
  formatDate: jest.fn(() => 'Jan 1'),
  getMonthStart: jest.fn((d: Date) => d),
  getMonthEnd: jest.fn((d: Date) => d),
}));

jest.mock('@react-navigation/native', () => {
  const mockNavigate = jest.fn();
  const state = { params: {} as Record<string, unknown> };
  let focusCallback: (() => void | (() => void)) | null = null;
  let focusCleanup: (() => void) | null = null;
  return {
    useNavigation: () => ({ navigate: mockNavigate }),
    useRoute: () => ({ params: state.params }),
    useFocusEffect: (callback: () => void | (() => void)) => {
      focusCallback = callback;
    },
    __mockNavigate: mockNavigate,
    __setRouteParams: (p: Record<string, unknown>) => {
      state.params = p;
    },
    __triggerFocus: () => {
      const cleanup = focusCallback?.();
      focusCleanup = typeof cleanup === 'function' ? cleanup : null;
    },
    __triggerBlur: () => {
      focusCleanup?.();
      focusCleanup = null;
    },
  };
});

jest.mock('@utils/categories', () => ({
  CATEGORY_ICONS: { food: 'restaurant' },
  CATEGORY_LABELS: { food: 'Food' },
  CATEGORY_COLORS: { food: '#000' },
  FALLBACK_COLORS: ['#ccc'],
  INCOME_CATEGORIES: ['salary', 'bonus', 'freelance', 'investment', 'other'],
}));

beforeEach(() => {
  jest.clearAllTimers();
  jest.clearAllMocks();
  jest.requireMock('@react-navigation/native').__setRouteParams({});

  (firebaseService.addTransaction as jest.Mock).mockResolvedValue({
    id: 'tx-1',
    userId: 'test-user',
    type: 'expense',
    amount: 30000,
    category: 'food',
    description: 'Coffee',
    date: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  (firebaseService.subscribeToTransactions as jest.Mock).mockReturnValue(jest.fn());

  useAuthStore.setState({
    user: {
      id: 'test-user',
      email: 'test@example.com',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    selectedUser: {
      id: 'test-user',
      email: 'test@example.com',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    isLoading: false,
    error: null,
  });

  useTransactionStore.setState({
    allTransactions: [],
    transactions: [],
    selectedMonth: 6,
    selectedYear: 2026,
    periodStart: null,
    periodEnd: null,
    totalIncome: 0,
    totalExpense: 0,
    balance: 0,
    isLoading: false,
    error: null,
  });
});

describe('AddTransactionScreen - keyboard re-focus', () => {
  it('input has autoFocus on mount', () => {
    render(<AddTransactionScreen />);
    const input = screen.getByPlaceholderText('What did you spend?');
    expect(input.props.autoFocus).toBe(true);
  });

  it('clears input after successful submit and loading returns to false', async () => {
    (parseTransactionMessage as jest.Mock).mockResolvedValue({
      transactions: [
        {
          type: 'expense',
          amount: 30000,
          category: 'food',
          description: 'Coffee',
          date: '2026-01-01',
        },
      ],
      followUpQuestion: null,
    });

    render(<AddTransactionScreen />);
    const input = screen.getByPlaceholderText('What did you spend?');

    await act(async () => {
      fireEvent.changeText(input, 'Coffee 30k');
    });

    await act(async () => {
      fireEvent.press(screen.getByText('Send'));
    });

    await waitFor(() => {
      expect(input.props.value).toBe('');
    });

    expect(useTransactionStore.getState().isLoading).toBe(false);
  });

  it('clears input after parse error and loading returns to false', async () => {
    (parseTransactionMessage as jest.Mock).mockResolvedValue({
      transactions: [],
      followUpQuestion: 'Could you clarify?',
    });

    render(<AddTransactionScreen />);
    const input = screen.getByPlaceholderText('What did you spend?');

    await act(async () => {
      fireEvent.changeText(input, 'blah blah');
    });

    await act(async () => {
      fireEvent.press(screen.getByText('Send'));
    });

    await waitFor(() => {
      expect(input.props.value).toBe('');
    });

    expect(useTransactionStore.getState().isLoading).toBe(false);
  });

  it('clears input after addTransaction throws and loading returns to false', async () => {
    (parseTransactionMessage as jest.Mock).mockResolvedValue({
      transactions: [
        {
          type: 'expense',
          amount: 10000,
          category: 'food',
          description: 'Snack',
          date: '2026-01-01',
        },
      ],
      followUpQuestion: null,
    });

    (firebaseService.addTransaction as jest.Mock).mockRejectedValue(new Error('Network error'));

    render(<AddTransactionScreen />);
    const input = screen.getByPlaceholderText('What did you spend?');

    await act(async () => {
      fireEvent.changeText(input, 'Snack 10k');
    });

    await act(async () => {
      fireEvent.press(screen.getByText('Send'));
    });

    await waitFor(() => {
      expect(input.props.value).toBe('');
    });

    expect(useTransactionStore.getState().isLoading).toBe(false);
  });

  it('send button is disabled when input is empty', () => {
    render(<AddTransactionScreen />);
    const sendButton = screen.getByText('Send');
    expect(sendButton.parent?.props.accessibilityState?.disabled ?? true).toBe(true);
  });
});

describe('AddTransactionScreen - focus scroll', () => {
  const spyOnScrollToEnd = () => {
    const scroll = screen.UNSAFE_getByType(ScrollView);
    const scrollToEnd = jest.fn();
    const instance = scroll.instance as unknown as {
      scrollToEnd: (options?: { animated?: boolean }) => void;
    };
    instance.scrollToEnd = scrollToEnd;
    return { scroll, scrollToEnd };
  };

  beforeEach(() => {
    const now = new Date();
    useTransactionStore.setState({
      allTransactions: [
        {
          id: 'tx-old',
          userId: 'test-user',
          type: 'expense',
          amount: 1000,
          category: 'food',
          description: 'Old',
          date: now,
          createdAt: new Date(now.getTime() - 60000),
          updatedAt: now,
        },
        {
          id: 'tx-new',
          userId: 'test-user',
          type: 'expense',
          amount: 2000,
          category: 'food',
          description: 'New',
          date: now,
          createdAt: now,
          updatedAt: now,
        },
      ],
    });
  });

  it('scrolls feed to bottom when the screen gains focus', () => {
    const { __triggerFocus } = jest.requireMock('@react-navigation/native');
    render(<AddTransactionScreen />);
    const { scrollToEnd } = spyOnScrollToEnd();

    act(() => {
      __triggerFocus();
      jest.runOnlyPendingTimers();
    });

    expect(scrollToEnd).toHaveBeenCalledTimes(1);
    expect(scrollToEnd).toHaveBeenCalledWith({ animated: false });
  });

  it('scrolls feed to bottom when content size changes after focus', () => {
    const { __triggerFocus } = jest.requireMock('@react-navigation/native');
    render(<AddTransactionScreen />);
    const { scroll, scrollToEnd } = spyOnScrollToEnd();

    act(() => {
      __triggerFocus();
    });
    act(() => {
      scroll.props.onContentSizeChange({
        nativeEvent: { contentSize: { width: 0, height: 500 } },
      });
    });

    expect(scrollToEnd).toHaveBeenCalledTimes(1);
    expect(scrollToEnd).toHaveBeenCalledWith({ animated: false });
  });

  it('waits for feed items before consuming the focus scroll', () => {
    const { __triggerFocus } = jest.requireMock('@react-navigation/native');
    useTransactionStore.setState({ allTransactions: [] });
    render(<AddTransactionScreen />);
    const { scrollToEnd } = spyOnScrollToEnd();

    act(() => {
      __triggerFocus();
    });
    act(() => {
      screen.UNSAFE_getByType(ScrollView).props.onContentSizeChange({
        nativeEvent: { contentSize: { width: 0, height: 100 } },
      });
    });
    expect(scrollToEnd).not.toHaveBeenCalled();

    act(() => {
      useTransactionStore.setState({
        allTransactions: [
          {
            id: 'tx-late',
            userId: 'test-user',
            type: 'expense',
            amount: 3000,
            category: 'food',
            description: 'Late',
            date: new Date(),
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
      });
    });
    act(() => {
      screen.UNSAFE_getByType(ScrollView).props.onContentSizeChange({
        nativeEvent: { contentSize: { width: 0, height: 500 } },
      });
    });

    expect(scrollToEnd).toHaveBeenCalledTimes(1);
    expect(scrollToEnd).toHaveBeenCalledWith({ animated: false });
  });

  it('does not scroll again after the focus scroll is handled', () => {
    const { __triggerFocus } = jest.requireMock('@react-navigation/native');
    render(<AddTransactionScreen />);
    const { scroll, scrollToEnd } = spyOnScrollToEnd();

    act(() => {
      __triggerFocus();
    });
    act(() => {
      scroll.props.onContentSizeChange({
        nativeEvent: { contentSize: { width: 0, height: 500 } },
      });
      jest.runOnlyPendingTimers();
    });
    act(() => {
      scroll.props.onContentSizeChange({
        nativeEvent: { contentSize: { width: 0, height: 600 } },
      });
    });

    expect(scrollToEnd).toHaveBeenCalledTimes(1);
  });

  it('cancels pending bottom scroll on blur', () => {
    const { __triggerFocus, __triggerBlur } = jest.requireMock('@react-navigation/native');
    render(<AddTransactionScreen />);
    const { scrollToEnd } = spyOnScrollToEnd();

    act(() => {
      __triggerFocus();
      __triggerBlur();
      jest.runOnlyPendingTimers();
    });

    expect(scrollToEnd).not.toHaveBeenCalled();
  });
});

describe('AddTransactionScreen - feed sort order', () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  it('same-date items appear in createdAt order (oldest first)', () => {
    const txA = {
      id: 'tx-a',
      userId: 'test-user',
      type: 'expense' as const,
      amount: 10000,
      category: 'food',
      description: 'First',
      date: new Date(today),
      createdAt: recentCreatedAt(10, 0),
      updatedAt: new Date(),
    };
    const txB = {
      id: 'tx-b',
      userId: 'test-user',
      type: 'expense' as const,
      amount: 20000,
      category: 'food',
      description: 'Second',
      date: new Date(today),
      createdAt: recentCreatedAt(10, 5),
      updatedAt: new Date(),
    };
    const txC = {
      id: 'tx-c',
      userId: 'test-user',
      type: 'expense' as const,
      amount: 30000,
      category: 'food',
      description: 'Third',
      date: new Date(today),
      createdAt: recentCreatedAt(10, 10),
      updatedAt: new Date(),
    };

    useTransactionStore.setState({
      allTransactions: [txC, txA, txB],
      transactions: [txC, txA, txB],
    });

    render(<AddTransactionScreen />);

    const descriptions = screen.getAllByText(/^(First|Second|Third)$/);
    expect(descriptions).toHaveLength(3);
    expect(descriptions[0].props.children).toBe('First');
    expect(descriptions[1].props.children).toBe('Second');
    expect(descriptions[2].props.children).toBe('Third');
  });

  it('items sort by createdAt regardless of transaction date', () => {
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const txOld = {
      id: 'tx-old',
      userId: 'test-user',
      type: 'expense' as const,
      amount: 10000,
      category: 'food',
      description: 'Yesterday',
      date: new Date(yesterday),
      createdAt: recentCreatedAt(10, 10),
      updatedAt: new Date(),
    };
    const txNew1 = {
      id: 'tx-new1',
      userId: 'test-user',
      type: 'expense' as const,
      amount: 20000,
      category: 'food',
      description: 'Today-First',
      date: new Date(today),
      createdAt: recentCreatedAt(10, 0),
      updatedAt: new Date(),
    };
    const txNew2 = {
      id: 'tx-new2',
      userId: 'test-user',
      type: 'expense' as const,
      amount: 30000,
      category: 'food',
      description: 'Today-Second',
      date: new Date(today),
      createdAt: recentCreatedAt(10, 5),
      updatedAt: new Date(),
    };

    useTransactionStore.setState({
      allTransactions: [txNew2, txOld, txNew1],
      transactions: [txNew2, txOld, txNew1],
    });

    render(<AddTransactionScreen />);

    const descriptions = screen.getAllByText(/^(Yesterday|Today-First|Today-Second)$/);
    expect(descriptions).toHaveLength(3);
    expect(descriptions[0].props.children).toBe('Today-First');
    expect(descriptions[1].props.children).toBe('Today-Second');
    expect(descriptions[2].props.children).toBe('Yesterday');
  });
});

describe('AddTransactionScreen - paste button', () => {
  it('renders paste button when input is empty', () => {
    render(<AddTransactionScreen />);
    const pasteButton = screen.getByLabelText('Paste from clipboard');
    expect(pasteButton).toBeTruthy();
  });

  it('pastes clipboard content into input', async () => {
    (Clipboard.getStringAsync as jest.Mock).mockResolvedValue('Coffee 30k');
    render(<AddTransactionScreen />);

    const pasteButton = screen.getByLabelText('Paste from clipboard');
    await act(async () => {
      fireEvent.press(pasteButton);
    });

    const input = screen.getByPlaceholderText('What did you spend?');
    expect(input.props.value).toBe('Coffee 30k');
  });

  it('does not paste when clipboard is empty', async () => {
    (Clipboard.getStringAsync as jest.Mock).mockResolvedValue('');
    render(<AddTransactionScreen />);

    const pasteButton = screen.getByLabelText('Paste from clipboard');
    await act(async () => {
      fireEvent.press(pasteButton);
    });

    const input = screen.getByPlaceholderText('What did you spend?');
    expect(input.props.value).toBe('');
  });

  const typeText = async (text: string): Promise<void> => {
    await act(async () => {
      fireEvent.changeText(screen.getByPlaceholderText('What did you spend?'), text);
    });
  };

  const pressPaste = async (): Promise<void> => {
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Paste from clipboard'));
    });
  };

  it('paste_stays_visible_while_typing', async () => {
    render(<AddTransactionScreen />);
    await typeText('Coffee 30k');
    expect(screen.getByLabelText('Paste from clipboard')).toBeTruthy();
    expect(within(screen.getByTestId('today-row')).getByTestId('tx-paste')).toBeTruthy();
  });

  it('paste_with_text_adds_clipboard_on_new_line', async () => {
    (Clipboard.getStringAsync as jest.Mock).mockResolvedValue('Tea 20k');
    render(<AddTransactionScreen />);
    await typeText('Coffee 30k  ');
    await pressPaste();
    expect(screen.getByPlaceholderText('What did you spend?').props.value).toBe(
      'Coffee 30k\nTea 20k'
    );
  });

  it('paste_with_empty_clipboard_keeps_typed_text', async () => {
    (Clipboard.getStringAsync as jest.Mock).mockResolvedValue('');
    render(<AddTransactionScreen />);
    await typeText('Coffee 30k');
    await pressPaste();
    expect(screen.getByPlaceholderText('What did you spend?').props.value).toBe('Coffee 30k');
  });

  it('paste_disabled_while_saving', async () => {
    let resolveSave: () => void = () => {};
    (firebaseService.addTransaction as jest.Mock).mockReturnValue(
      new Promise<void>((r) => {
        resolveSave = r;
      })
    );
    render(<AddTransactionScreen />);
    await typeText('Coffee 30k');
    await act(async () => {
      fireEvent.press(screen.getByText('Send'));
    });
    await waitFor(() => expect(screen.getByText('Saving...')).toBeTruthy());
    expect(StyleSheet.flatten(screen.getByTestId('tx-paste-wrap').props.style).opacity).toBe(0.4);
    expect(screen.getByTestId('tx-paste').props.accessibilityState).toEqual(
      expect.objectContaining({ disabled: true })
    );
    await pressPaste();
    expect(Clipboard.getStringAsync).not.toHaveBeenCalled();
    await act(async () => {
      resolveSave();
    });
  });

  it('paste_wrapper_keeps_input_focus_on_mousedown', () => {
    render(<AddTransactionScreen />);
    const wrap = screen.getByTestId('tx-paste-wrap');
    expect(within(wrap).getByTestId('tx-paste')).toBeTruthy();
    const preventDefault = jest.fn();
    wrap.props.onMouseDown({ preventDefault });
    expect(preventDefault).toHaveBeenCalledTimes(1);
  });

  it('type_and_paste_icons_in_today_row', () => {
    render(<AddTransactionScreen />);
    const row = screen.getByTestId('today-row');
    expect(within(row).getByTestId('tx-type-toggle')).toBeTruthy();
    expect(within(row).getByTestId('tx-paste')).toBeTruthy();
  });
});

describe('AddTransactionScreen - tap to edit', () => {
  it('navigates to EditTransaction when stored transaction bubble is tapped', () => {
    const { __mockNavigate: mockNavigate } = jest.requireMock('@react-navigation/native');
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    useTransactionStore.setState({
      allTransactions: [
        {
          id: 'tx-edit-1',
          userId: 'test-user',
          type: 'expense',
          amount: 30000,
          category: 'food',
          description: 'Coffee',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      transactions: [
        {
          id: 'tx-edit-1',
          userId: 'test-user',
          type: 'expense',
          amount: 30000,
          category: 'food',
          description: 'Coffee',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    });

    render(<AddTransactionScreen />);

    const bubble = screen.getByText('Coffee');
    fireEvent.press(bubble);

    expect(mockNavigate).toHaveBeenCalledWith('EditTransaction', { transactionId: 'tx-edit-1' });
  });

  it('error bubbles are not tappable for edit', async () => {
    const { __mockNavigate: mockNavigate } = jest.requireMock('@react-navigation/native');

    (parseTransactionMessage as jest.Mock).mockResolvedValue({
      transactions: [],
      followUpQuestion: 'Could you clarify?',
    });

    render(<AddTransactionScreen />);
    const input = screen.getByPlaceholderText('What did you spend?');

    await act(async () => {
      fireEvent.changeText(input, 'blah blah');
    });
    await act(async () => {
      fireEvent.press(screen.getByText('Send'));
    });

    await waitFor(() => {
      expect(screen.getByText(/Could you clarify/)).toBeTruthy();
    });

    const errorBubble = screen.getByText(/Could you clarify/);
    fireEvent.press(errorBubble);

    expect(mockNavigate).not.toHaveBeenCalled();
  });
});

describe('AddTransactionScreen - swipe to delete', () => {
  it('renders Swipeable wrapper for each stored feed item', () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    useTransactionStore.setState({
      allTransactions: [
        {
          id: 'tx-s1',
          userId: 'test-user',
          type: 'expense',
          amount: 30000,
          category: 'food',
          description: 'SwipeMe',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'tx-s2',
          userId: 'test-user',
          type: 'expense',
          amount: 50000,
          category: 'food',
          description: 'SwipeMeToo',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      transactions: [
        {
          id: 'tx-s1',
          userId: 'test-user',
          type: 'expense',
          amount: 30000,
          category: 'food',
          description: 'SwipeMe',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'tx-s2',
          userId: 'test-user',
          type: 'expense',
          amount: 50000,
          category: 'food',
          description: 'SwipeMeToo',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    });

    render(<AddTransactionScreen />);

    expect(screen.getByText('SwipeMe')).toBeTruthy();
    expect(screen.getByText('SwipeMeToo')).toBeTruthy();
    expect(mockSwipeCalls.length).toBe(2);
    mockSwipeCalls.forEach((cb) => {
      expect(cb).toEqual(expect.any(Function));
    });
  });

  it('deleting a transaction removes it from the feed', async () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const endOfDay = new Date(today);
    endOfDay.setHours(23, 59, 59, 999);

    useTransactionStore.setState({
      periodStart: today,
      periodEnd: endOfDay,
      // The store keeps every Firestore transaction in storedTransactions.
      storedTransactions: [
        {
          id: 'tx-d1',
          userId: 'test-user',
          type: 'expense',
          amount: 30000,
          category: 'food',
          description: 'ToDelete',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'tx-d2',
          userId: 'test-user',
          type: 'expense',
          amount: 50000,
          category: 'food',
          description: 'KeepMe',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      transactions: [
        {
          id: 'tx-d1',
          userId: 'test-user',
          type: 'expense',
          amount: 30000,
          category: 'food',
          description: 'ToDelete',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'tx-d2',
          userId: 'test-user',
          type: 'expense',
          amount: 50000,
          category: 'food',
          description: 'KeepMe',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    });
    // Derives allTransactions from storedTransactions, as the Firestore listener does.
    useTransactionStore
      .getState()
      .setAllTransactions(useTransactionStore.getState().storedTransactions);

    render(<AddTransactionScreen />);

    expect(screen.getByText('ToDelete')).toBeTruthy();
    expect(screen.getByText('KeepMe')).toBeTruthy();

    await act(async () => {
      await useTransactionStore.getState().deleteTransaction('tx-d1');
    });

    expect(screen.queryByText('ToDelete')).toBeNull();
    expect(screen.getByText('KeepMe')).toBeTruthy();
  });

  it('add_screen_mock_captures_left_open_callback', () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    useTransactionStore.setState({
      allTransactions: [
        {
          id: 'tx-l1',
          userId: 'test-user',
          type: 'expense',
          amount: 10000,
          category: 'food',
          description: 'LeftSwipe',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      transactions: [
        {
          id: 'tx-l1',
          userId: 'test-user',
          type: 'expense',
          amount: 10000,
          category: 'food',
          description: 'LeftSwipe',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    });
    render(<AddTransactionScreen />);
    expect(screen.getByText('LeftSwipe')).toBeTruthy();
    expect(mockSwipeCalls.length).toBe(1);
    expect(mockSwipeCalls[0]).toEqual(expect.any(Function));
  });
});

describe('AddTransactionScreen - raw lines panel', () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  it('shows raw lines when userText has multiple lines', () => {
    const userText = 'Coffee 30k\nTea 15k\nSnack 10k';
    useTransactionStore.setState({
      allTransactions: [
        {
          id: 'tx-rl1',
          userId: 'test-user',
          type: 'expense',
          amount: 30000,
          category: 'food',
          description: 'Coffee',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
          userText,
        },
      ],
      transactions: [
        {
          id: 'tx-rl1',
          userId: 'test-user',
          type: 'expense',
          amount: 30000,
          category: 'food',
          description: 'Coffee',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
          userText,
        },
      ],
    });

    render(<AddTransactionScreen />);

    expect(screen.getByText('Coffee 30k')).toBeTruthy();
    expect(screen.getByText('Tea 15k')).toBeTruthy();
    expect(screen.getByText('Snack 10k')).toBeTruthy();
  });

  it('limits raw lines to 5 when more than 5 lines', () => {
    const userText =
      'Line1 10k\nLine2 20k\nLine3 30k\nLine4 40k\nLine5 50k\nLine6 60k\nLine7 70k\nLine8 80k';
    useTransactionStore.setState({
      allTransactions: [
        {
          id: 'tx-rl2',
          userId: 'test-user',
          type: 'expense',
          amount: 10000,
          category: 'food',
          description: 'Line1',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
          userText,
        },
      ],
      transactions: [
        {
          id: 'tx-rl2',
          userId: 'test-user',
          type: 'expense',
          amount: 10000,
          category: 'food',
          description: 'Line1',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
          userText,
        },
      ],
    });

    render(<AddTransactionScreen />);

    expect(screen.getByText('Line1 10k')).toBeTruthy();
    expect(screen.getByText('Line2 20k')).toBeTruthy();
    expect(screen.getByText('Line3 30k')).toBeTruthy();
    expect(screen.getByText('Line4 40k')).toBeTruthy();
    expect(screen.getByText('Line5 50k')).toBeTruthy();
    expect(screen.queryByText('Line6 60k')).toBeNull();
    expect(screen.queryByText('Line7 70k')).toBeNull();
    expect(screen.queryByText('Line8 80k')).toBeNull();
  });

  it('highlights only the matching line in the raw lines panel', () => {
    const userText = 'Hủ tiếu 25k\nCơm 60k\nKẹo 16k';
    useTransactionStore.setState({
      allTransactions: [
        {
          id: 'tx-rl3',
          userId: 'test-user',
          type: 'expense',
          amount: 60000,
          category: 'food',
          description: 'Cơm',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
          userText,
        },
      ],
      transactions: [
        {
          id: 'tx-rl3',
          userId: 'test-user',
          type: 'expense',
          amount: 60000,
          category: 'food',
          description: 'Cơm',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
          userText,
        },
      ],
    });

    render(<AddTransactionScreen />);

    const LINES = ['Hủ tiếu 25k', 'Cơm 60k', 'Kẹo 16k'];
    const rawNodes = screen.root.findAll(
      (node: any) =>
        typeof node.children?.join('') === 'string' && LINES.includes(node.children.join(''))
    );
    expect(rawNodes).toHaveLength(3);

    const highlighted: number[] = [];
    rawNodes.forEach((node: any, i: number) => {
      const style = node.props.style;
      const isMatch =
        Array.isArray(style) &&
        style.some((s: any) => s && s.borderLeftWidth === 3 && s.borderLeftColor === '#2196F3');
      if (isMatch) highlighted.push(i);
    });

    expect(highlighted).toEqual([1]);
    expect(rawNodes[1].children.join('')).toBe('Cơm 60k');
  });

  it('shows single-line userText without raw lines panel', () => {
    const userText = 'Coffee 30k';
    useTransactionStore.setState({
      allTransactions: [
        {
          id: 'tx-rl4',
          userId: 'test-user',
          type: 'expense',
          amount: 30000,
          category: 'food',
          description: 'Coffee',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
          userText,
        },
      ],
      transactions: [
        {
          id: 'tx-rl4',
          userId: 'test-user',
          type: 'expense',
          amount: 30000,
          category: 'food',
          description: 'Coffee',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
          userText,
        },
      ],
    });

    render(<AddTransactionScreen />);

    const coffeeTexts = screen.getAllByText('Coffee 30k');
    expect(coffeeTexts.length).toBe(1);
  });

  it('does not show raw lines panel when userText is missing', () => {
    useTransactionStore.setState({
      allTransactions: [
        {
          id: 'tx-rl5',
          userId: 'test-user',
          type: 'expense',
          amount: 30000,
          category: 'food',
          description: 'NoText',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      transactions: [
        {
          id: 'tx-rl5',
          userId: 'test-user',
          type: 'expense',
          amount: 30000,
          category: 'food',
          description: 'NoText',
          date: today,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    });

    render(<AddTransactionScreen />);

    expect(screen.getByText('NoText')).toBeTruthy();
    expect(screen.getByText('-30000')).toBeTruthy();
  });

  it('highlights each duplicate-description card on its own line', () => {
    const userText = 'Hủ tiếu 25k\nHủ tiếu 25k\nĐổ xăng 50k';
    useTransactionStore.setState({
      allTransactions: [
        {
          id: 'tx-rl7a',
          userId: 'test-user',
          type: 'expense',
          amount: 25000,
          category: 'food',
          description: 'Hủ tiếu',
          date: today,
          createdAt: recentCreatedAt(10, 0),
          updatedAt: new Date(),
          userText,
        },
        {
          id: 'tx-rl7b',
          userId: 'test-user',
          type: 'expense',
          amount: 25000,
          category: 'food',
          description: 'Hủ tiếu',
          date: today,
          createdAt: recentCreatedAt(10, 1),
          updatedAt: new Date(),
          userText,
        },
      ],
      transactions: [
        {
          id: 'tx-rl7a',
          userId: 'test-user',
          type: 'expense',
          amount: 25000,
          category: 'food',
          description: 'Hủ tiếu',
          date: today,
          createdAt: recentCreatedAt(10, 0),
          updatedAt: new Date(),
          userText,
        },
        {
          id: 'tx-rl7b',
          userId: 'test-user',
          type: 'expense',
          amount: 25000,
          category: 'food',
          description: 'Hủ tiếu',
          date: today,
          createdAt: recentCreatedAt(10, 1),
          updatedAt: new Date(),
          userText,
        },
      ],
    });

    render(<AddTransactionScreen />);

    const LINES = ['Hủ tiếu 25k', 'Đổ xăng 50k'];
    const rawLineNodes = screen.root.findAll(
      (node: any) =>
        typeof node.children?.join('') === 'string' && LINES.includes(node.children.join(''))
    );
    const texts = rawLineNodes.map((n: any) => n.children.join(''));

    expect(texts.filter((t: string) => t === 'Hủ tiếu 25k').length).toBe(4);

    const isMatch = (n: any): boolean => {
      const style = n.props.style;
      return (
        Array.isArray(style) &&
        style.some((s: any) => s && s.borderLeftWidth === 3 && s.borderLeftColor === '#2196F3')
      );
    };
    const highlighted: number[] = [];
    rawLineNodes.forEach((n: any, i: number) => {
      if (isMatch(n)) highlighted.push(i);
    });
    expect(highlighted).toEqual([0, 4]);
    expect(highlighted.map((i: number) => texts[i])).toEqual(['Hủ tiếu 25k', 'Hủ tiếu 25k']);
  });

  it('jumps to page [4-7] for cards matching lines 5-6 (8-line paste)', () => {
    const userText =
      'Line0 10k\nLine1 20k\nLine2 30k\nLine3 40k\nLine4 50k\nLine5 60k\nLine6 70k\nLine7 80k';
    useTransactionStore.setState({
      allTransactions: [
        {
          id: 'tx-rl6a',
          userId: 'test-user',
          type: 'expense',
          amount: 60000,
          category: 'food',
          description: 'Line5',
          date: today,
          createdAt: recentCreatedAt(10, 0),
          updatedAt: new Date(),
          userText,
        },
        {
          id: 'tx-rl6b',
          userId: 'test-user',
          type: 'expense',
          amount: 70000,
          category: 'food',
          description: 'Line6',
          date: today,
          createdAt: recentCreatedAt(10, 1),
          updatedAt: new Date(),
          userText,
        },
      ],
      transactions: [
        {
          id: 'tx-rl6a',
          userId: 'test-user',
          type: 'expense',
          amount: 60000,
          category: 'food',
          description: 'Line5',
          date: today,
          createdAt: recentCreatedAt(10, 0),
          updatedAt: new Date(),
          userText,
        },
        {
          id: 'tx-rl6b',
          userId: 'test-user',
          type: 'expense',
          amount: 70000,
          category: 'food',
          description: 'Line6',
          date: today,
          createdAt: recentCreatedAt(10, 1),
          updatedAt: new Date(),
          userText,
        },
      ],
    });

    render(<AddTransactionScreen />);

    const LINES = ['Line4 50k', 'Line5 60k', 'Line6 70k', 'Line7 80k'];
    const rawNodes = screen.root.findAll(
      (node: any) =>
        typeof node.children?.join('') === 'string' && LINES.includes(node.children.join(''))
    );
    const texts = rawNodes.map((n: any) => n.children.join(''));

    expect(texts).toHaveLength(8);
    expect(texts.filter((t: string) => t === 'Line4 50k').length).toBe(2);
    expect(texts.filter((t: string) => t === 'Line5 60k').length).toBe(2);
    expect(texts.filter((t: string) => t === 'Line6 70k').length).toBe(2);
    expect(texts.filter((t: string) => t === 'Line7 80k').length).toBe(2);

    expect(screen.queryByText('Line0 10k')).toBeNull();
    expect(screen.queryByText('Line1 20k')).toBeNull();

    const isMatch = (n: any): boolean => {
      const style = n.props.style;
      return (
        Array.isArray(style) &&
        style.some((s: any) => s && s.borderLeftWidth === 3 && s.borderLeftColor === '#2196F3')
      );
    };
    const highlighted: number[] = [];
    rawNodes.forEach((n: any, i: number) => {
      if (isMatch(n)) highlighted.push(i);
    });
    expect(highlighted).toEqual([1, 6]);
    expect(rawNodes[1].children.join('')).toBe('Line5 60k');
    expect(rawNodes[6].children.join('')).toBe('Line6 70k');
  });

  it('keeps page-jump windows across a 6-line batch', () => {
    const userText =
      'Hủ tiếu 25k\nHủ tiếu 25k\nĐổ xăng 50k\nĐổi bình nước 50 K\nĐặt xe 40 K\nBánh tráng trộn 20k';
    const mkTx = (id: string, description: string, amount: number, createdAt: Date) => ({
      id,
      userId: 'test-user',
      type: 'expense' as const,
      amount,
      category: 'food',
      description,
      date: today,
      createdAt,
      updatedAt: new Date(),
      userText,
    });
    const all = [
      mkTx('tx-6a', 'Hủ tiếu', 25000, recentCreatedAt(10, 0)),
      mkTx('tx-6b', 'Hủ tiếu', 25000, recentCreatedAt(10, 1)),
      mkTx('tx-6c', 'Đổ xăng', 50000, recentCreatedAt(10, 2)),
      mkTx('tx-6d', 'Đổi bình nước', 50000, recentCreatedAt(10, 3)),
      mkTx('tx-6e', 'Đặt xe', 40000, recentCreatedAt(10, 4)),
      mkTx('tx-6f', 'Bánh tráng trộn', 20000, recentCreatedAt(10, 5)),
    ];
    useTransactionStore.setState({ allTransactions: all, transactions: all });

    render(<AddTransactionScreen />);

    const LINES = [
      'Hủ tiếu 25k',
      'Đổ xăng 50k',
      'Đổi bình nước 50 K',
      'Đặt xe 40 K',
      'Bánh tráng trộn 20k',
    ];
    const rawLineNodes = screen.root.findAll(
      (node: any) =>
        typeof node.children?.join('') === 'string' && LINES.includes(node.children.join(''))
    );

    const texts = rawLineNodes.map((n: any) => n.children.join(''));

    expect(texts.filter((t: string) => t === 'Hủ tiếu 25k').length).toBe(10);
    expect(texts.filter((t: string) => t === 'Đổ xăng 50k').length).toBe(5);
    expect(texts.filter((t: string) => t === 'Đổi bình nước 50 K').length).toBe(5);
    expect(texts.filter((t: string) => t === 'Đặt xe 40 K').length).toBe(6);
    expect(texts.filter((t: string) => t === 'Bánh tráng trộn 20k').length).toBe(1);

    const lastTwo = texts.slice(-2);
    expect(lastTwo).toEqual(['Đặt xe 40 K', 'Bánh tráng trộn 20k']);

    const isMatch = (n: any): boolean => {
      const style = n.props.style;
      return (
        Array.isArray(style) &&
        style.some((s: any) => s && s.borderLeftWidth === 3 && s.borderLeftColor === '#2196F3')
      );
    };
    const highlighted: number[] = [];
    rawLineNodes.forEach((n: any, i: number) => {
      if (isMatch(n)) highlighted.push(i);
    });
    expect(highlighted).toEqual([0, 6, 12, 18, 24, 26]);
    expect(isMatch(rawLineNodes[rawLineNodes.length - 1])).toBe(true);
  });

  it('13-line paste: 13 cards page through [0-4]/[4-8]/[8-12], each highlights its own line', () => {
    const pasteLines = [
      'Hủ tiếu 25k',
      'Chè mè đen 15k',
      'Hủ tiếu 25k',
      'Hủ tiếu 25 K',
      'Bánh mì 30 K',
      'Hủ tiếu 25 K',
      'Cơm 60k',
      'Cơm sườn 30k',
      'Kẹo 16k',
      'Dầu gió 20k',
      'Khoai lang 20k',
      'Hủ tiếu 25 K',
      'Bánh bèo 15k',
    ];
    const userText = pasteLines.join('\n');

    const mkTx = (id: string, description: string, amount: number, min: number) => ({
      id,
      userId: 'test-user',
      type: 'expense' as const,
      amount,
      category: 'food',
      description,
      date: today,
      createdAt: recentCreatedAt(10, min),
      updatedAt: new Date(),
      userText,
    });
    const all = [
      mkTx('tx-13a', 'Hủ tiếu', 25000, 0),
      mkTx('tx-13b', 'Chè mè đen', 15000, 1),
      mkTx('tx-13c', 'Hủ tiếu', 25000, 2),
      mkTx('tx-13d', 'Hủ tiếu', 25000, 3),
      mkTx('tx-13e', 'Bánh mì', 30000, 4),
      mkTx('tx-13f', 'Hủ tiếu', 25000, 5),
      mkTx('tx-13g', 'Cơm', 60000, 6),
      mkTx('tx-13h', 'Cơm sườn', 30000, 7),
      mkTx('tx-13i', 'Kẹo', 16000, 8),
      mkTx('tx-13j', 'Dầu gió', 20000, 9),
      mkTx('tx-13k', 'Khoai lang', 20000, 10),
      mkTx('tx-13l', 'Hủ tiếu', 25000, 11),
      mkTx('tx-13m', 'Bánh bèo', 15000, 12),
    ];
    useTransactionStore.setState({ allTransactions: all, transactions: all });

    render(<AddTransactionScreen />);

    const DISTINCT_LINES = [
      'Hủ tiếu 25k',
      'Chè mè đen 15k',
      'Hủ tiếu 25 K',
      'Bánh mì 30 K',
      'Cơm 60k',
      'Cơm sườn 30k',
      'Kẹo 16k',
      'Dầu gió 20k',
      'Khoai lang 20k',
      'Bánh bèo 15k',
    ];
    const rawLineNodes = screen.root.findAll(
      (node: any) =>
        typeof node.children?.join('') === 'string' &&
        DISTINCT_LINES.includes(node.children.join(''))
    );
    const texts = rawLineNodes.map((n: any) => n.children.join(''));

    expect(texts).toHaveLength(65);

    const count = (t: string): number => texts.filter((x: string) => x === t).length;
    expect(count('Hủ tiếu 25k')).toBe(10);
    expect(count('Hủ tiếu 25 K')).toBe(13);
    expect(count('Bánh mì 30 K')).toBe(9);
    expect(count('Kẹo 16k')).toBe(8);
    expect(count('Chè mè đen 15k')).toBe(5);
    expect(count('Cơm 60k')).toBe(4);
    expect(count('Cơm sườn 30k')).toBe(4);
    expect(count('Dầu gió 20k')).toBe(4);
    expect(count('Khoai lang 20k')).toBe(4);
    expect(count('Bánh bèo 15k')).toBe(4);

    const isMatch = (n: any): boolean => {
      const style = n.props.style;
      return (
        Array.isArray(style) &&
        style.some((s: any) => s && s.borderLeftWidth === 3 && s.borderLeftColor === '#2196F3')
      );
    };
    const highlighted: number[] = [];
    rawLineNodes.forEach((n: any, i: number) => {
      if (isMatch(n)) highlighted.push(i);
    });

    expect(highlighted).toEqual([0, 6, 12, 18, 24, 26, 32, 38, 44, 46, 52, 58, 64]);

    const highlightedTexts = highlighted.map((i: number) => texts[i]);
    expect(highlightedTexts).toEqual(pasteLines);
  });
});

describe('AddTransactionScreen - grouped multi-input feed', () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const mkTx = (
    id: string,
    description: string,
    amount: number,
    userText: string,
    createdAt = recentCreatedAt(10, 0)
  ) => ({
    id,
    userId: 'test-user',
    type: 'expense' as const,
    amount,
    category: 'food',
    description,
    date: today,
    createdAt,
    updatedAt: new Date(),
    userText,
  });

  const setTransactions = (txs: any[]) => {
    useTransactionStore.setState({ allTransactions: txs, transactions: txs });
  };

  it('wraps multiple items from one multi-line input in a single teal group container', () => {
    const userText = 'Hủ tiếu 25k\nCơm 60k\nKẹo 16k';
    setTransactions([
      mkTx('tx-g1', 'Hủ tiếu', 25000, userText, recentCreatedAt(10, 0)),
      mkTx('tx-g2', 'Cơm', 60000, userText, recentCreatedAt(10, 1)),
      mkTx('tx-g3', 'Kẹo', 16000, userText, recentCreatedAt(10, 2)),
    ]);

    render(<AddTransactionScreen />);

    const group = screen.getByTestId('group-tx-g1');
    expect(group).toBeTruthy();
    expect(screen.getByText('GROUP')).toBeTruthy();
    expect(screen.getByText(/3 transactions/)).toBeTruthy();
    expect(screen.getByText(/3 transactions · -101000/)).toBeTruthy();

    const style = group.props.style;
    const flattened = Array.isArray(style) ? style : [style];
    expect(flattened.some((s: any) => s && s.backgroundColor === '#E0F2F1')).toBe(true);
    expect(screen.getAllByText(/transactions/)).toHaveLength(1);
  });

  it('renders each item bubble and Swipeable inside the group', () => {
    const userText = 'Hủ tiếu 25k\nCơm 60k';
    setTransactions([
      mkTx('tx-gs1', 'Hủ tiếu', 25000, userText, recentCreatedAt(10, 0)),
      mkTx('tx-gs2', 'Cơm', 60000, userText, recentCreatedAt(10, 1)),
    ]);

    render(<AddTransactionScreen />);

    expect(screen.getByText('Hủ tiếu')).toBeTruthy();
    expect(screen.getByText('Cơm')).toBeTruthy();
    expect(mockSwipeCalls.length).toBe(2);
  });

  it('does not group a single-line input', () => {
    const userText = 'Coffee 30k';
    setTransactions([mkTx('tx-sg1', 'Coffee', 30000, userText)]);

    render(<AddTransactionScreen />);

    expect(screen.queryByText('GROUP')).toBeNull();
    expect(screen.queryAllByTestId(/group-/)).toHaveLength(0);
  });

  it('does not group multiple items sharing a single-line userText', () => {
    const userText = 'Coffee 30k';
    setTransactions([
      mkTx('tx-sg2a', 'Coffee', 30000, userText, recentCreatedAt(10, 0)),
      mkTx('tx-sg2b', 'Coffee', 30000, userText, recentCreatedAt(10, 1)),
    ]);

    render(<AddTransactionScreen />);

    expect(screen.queryByText('GROUP')).toBeNull();
    expect(screen.queryAllByTestId(/group-/)).toHaveLength(0);
    expect(screen.getAllByText('Coffee')).toHaveLength(2);
  });

  it('creates two separate groups for two different multi-line inputs', () => {
    const ut1 = 'A 10k\nB 20k';
    const ut2 = 'C 30k\nD 40k';
    setTransactions([
      mkTx('tx-2a', 'A', 10000, ut1, recentCreatedAt(10, 0)),
      mkTx('tx-2b', 'B', 20000, ut1, recentCreatedAt(10, 1)),
      mkTx('tx-2c', 'C', 30000, ut2, recentCreatedAt(10, 2)),
      mkTx('tx-2d', 'D', 40000, ut2, recentCreatedAt(10, 3)),
    ]);

    render(<AddTransactionScreen />);

    const groups = screen.queryAllByTestId(/group-/);
    expect(groups).toHaveLength(2);
    expect(screen.getAllByText('GROUP')).toHaveLength(2);
  });

  it('shows the summed total of the group in the header', () => {
    const userText = 'Hủ tiếu 25k\nCơm 60k';
    setTransactions([
      mkTx('tx-t1', 'Hủ tiếu', 25000, userText, recentCreatedAt(10, 0)),
      mkTx('tx-t2', 'Cơm', 60000, userText, recentCreatedAt(10, 1)),
    ]);

    render(<AddTransactionScreen />);

    expect(screen.getByText(/2 transactions/)).toBeTruthy();
    expect(screen.getByText(/-85000/)).toBeTruthy();
  });

  it('tapping a bubble inside a group still navigates to EditTransaction', () => {
    const { __mockNavigate: mockNavigate } = jest.requireMock('@react-navigation/native');
    const userText = 'Hủ tiếu 25k\nCơm 60k';
    setTransactions([
      mkTx('tx-ge1', 'Hủ tiếu', 25000, userText, recentCreatedAt(10, 0)),
      mkTx('tx-ge2', 'Cơm', 60000, userText, recentCreatedAt(10, 1)),
    ]);

    render(<AddTransactionScreen />);

    fireEvent.press(screen.getByText('Cơm'));
    expect(mockNavigate).toHaveBeenCalledWith('EditTransaction', { transactionId: 'tx-ge2' });
  });
});

describe('AddTransactionScreen - dashboard month reset', () => {
  const sendText = async (text: string): Promise<void> => {
    render(<AddTransactionScreen />);
    const input = screen.getByPlaceholderText('What did you spend?');

    await act(async () => {
      fireEvent.changeText(input, text);
    });

    await act(async () => {
      fireEvent.press(screen.getByText('Send'));
    });

    await waitFor(() => {
      expect(useTransactionStore.getState().isLoading).toBe(false);
    });
  };

  const mockParsedTransactions = (count: number): void => {
    (parseTransactionMessage as jest.Mock).mockResolvedValue({
      transactions: Array.from({ length: count }, (_, i) => ({
        type: 'expense',
        amount: 30000,
        category: 'food',
        description: `Coffee ${i + 1}`,
        date: '2026-01-01',
      })),
      followUpQuestion: null,
    });
  };

  it('resets selected month and year to current after successful add', async () => {
    mockParsedTransactions(1);

    await sendText('Coffee 30k');

    await waitFor(() => {
      expect(firebaseService.addTransaction).toHaveBeenCalledTimes(1);
    });
    expect(useTransactionStore.getState().selectedMonth).toBe(new Date().getMonth());
    expect(useTransactionStore.getState().selectedYear).toBe(new Date().getFullYear());
  });

  it('resets selected year when viewing different year', async () => {
    useTransactionStore.setState({ selectedMonth: 11, selectedYear: 2025 });
    mockParsedTransactions(1);

    await sendText('Coffee 30k');

    await waitFor(() => {
      expect(firebaseService.addTransaction).toHaveBeenCalledTimes(1);
    });
    expect(useTransactionStore.getState().selectedMonth).toBe(new Date().getMonth());
    expect(useTransactionStore.getState().selectedYear).toBe(new Date().getFullYear());
  });

  it('keeps selected month when parse fails', async () => {
    (parseTransactionMessage as jest.Mock).mockResolvedValue({
      transactions: [],
      followUpQuestion: 'Could you clarify?',
    });

    await sendText('blah blah');

    expect(firebaseService.addTransaction).not.toHaveBeenCalled();
    expect(useTransactionStore.getState().selectedMonth).toBe(6);
    expect(useTransactionStore.getState().selectedYear).toBe(2026);
  });

  it('keeps selected month when save fails', async () => {
    mockParsedTransactions(1);
    (firebaseService.addTransaction as jest.Mock).mockRejectedValue(new Error('Network error'));

    await sendText('Coffee 30k');

    await waitFor(() => {
      expect(firebaseService.addTransaction).toHaveBeenCalledTimes(1);
    });
    expect(useTransactionStore.getState().selectedMonth).toBe(6);
    expect(useTransactionStore.getState().selectedYear).toBe(2026);
  });

  it('resets month once after multi-transaction message', async () => {
    mockParsedTransactions(2);
    const setMonthSpy = jest.spyOn(useTransactionStore.getState(), 'setSelectedMonth');

    await sendText('Coffee 30k\nTea 20k');

    await waitFor(() => {
      expect(firebaseService.addTransaction).toHaveBeenCalledTimes(2);
    });
    expect(setMonthSpy).toHaveBeenCalledTimes(1);
    expect(setMonthSpy).toHaveBeenCalledWith(new Date().getMonth());
    expect(useTransactionStore.getState().selectedMonth).toBe(new Date().getMonth());
    setMonthSpy.mockRestore();
  });

  it('shows new transaction in feed regardless of selected month', () => {
    const now = new Date();
    useTransactionStore.setState({
      allTransactions: [
        {
          id: 'tx-feed1',
          userId: 'test-user',
          type: 'expense',
          amount: 30000,
          category: 'food',
          description: 'Fresh Coffee',
          date: now,
          createdAt: now,
          updatedAt: now,
        },
      ],
      transactions: [],
    });

    render(<AddTransactionScreen />);

    expect(screen.getByText('Fresh Coffee')).toBeTruthy();
  });
});

describe('AddTransactionScreen - input size', () => {
  const heightOf = (input: ReactTestInstance): number =>
    (StyleSheet.flatten(input.props.style) as { height: number }).height;
  const grow = (input: ReactTestInstance, height: number): void =>
    fireEvent(input, 'contentSizeChange', {
      nativeEvent: { contentSize: { width: 200, height } },
    });

  it('starts as a single row matching the Send button height', () => {
    render(<AddTransactionScreen />);
    const input = screen.getByPlaceholderText('What did you spend?');
    expect(heightOf(input)).toBe(INPUT_MIN_HEIGHT);
  });

  it('grows with content up to the max height', () => {
    render(<AddTransactionScreen />);
    const input = screen.getByPlaceholderText('What did you spend?');
    fireEvent.changeText(input, 'Coffee 30k\nLunch 50k');
    grow(input, 70);
    expect(heightOf(screen.getByPlaceholderText('What did you spend?'))).toBe(70);
    grow(input, 400);
    expect(heightOf(screen.getByPlaceholderText('What did you spend?'))).toBe(INPUT_MAX_HEIGHT);
  });

  it('shrinks back to one row after sending', async () => {
    (parseTransactionMessage as jest.Mock).mockResolvedValue({
      transactions: [
        {
          type: 'expense',
          amount: 30000,
          category: 'food',
          description: 'Coffee',
          date: '2026-01-01',
        },
      ],
      followUpQuestion: null,
    });
    render(<AddTransactionScreen />);
    const input = screen.getByPlaceholderText('What did you spend?');
    fireEvent.changeText(input, 'Coffee 30k\nLunch 50k\nGrab 20k');
    grow(input, 90);
    expect(heightOf(screen.getByPlaceholderText('What did you spend?'))).toBe(90);
    await act(async () => {
      fireEvent.press(screen.getByText('Send'));
    });
    expect(heightOf(screen.getByPlaceholderText('What did you spend?'))).toBe(INPUT_MIN_HEIGHT);
  });

  it('stays one row while empty even if the browser reports a tall placeholder', () => {
    render(<AddTransactionScreen />);
    const input = screen.getByPlaceholderText('What did you spend?');
    grow(input, 100);
    expect(heightOf(screen.getByPlaceholderText('What did you spend?'))).toBe(INPUT_MIN_HEIGHT);
  });

  it('shrinks back to one row when the text is deleted', () => {
    render(<AddTransactionScreen />);
    const input = screen.getByPlaceholderText('What did you spend?');
    fireEvent.changeText(input, 'Coffee 30k\nLunch 50k');
    grow(input, 70);
    fireEvent.changeText(screen.getByPlaceholderText('What did you spend?'), '');
    expect(heightOf(screen.getByPlaceholderText('What did you spend?'))).toBe(INPUT_MIN_HEIGHT);
  });

  it('never shrinks below the min height', () => {
    render(<AddTransactionScreen />);
    const input = screen.getByPlaceholderText('What did you spend?');
    fireEvent.changeText(input, 'Coffee 30k');
    grow(input, 10);
    expect(heightOf(screen.getByPlaceholderText('What did you spend?'))).toBe(INPUT_MIN_HEIGHT);
  });
});

describe('AddTransactionScreen - expense / income toggle', () => {
  const sendText = async (text: string): Promise<void> => {
    const input = screen.getByPlaceholderText(/What did you (spend|earn)\?/);
    await act(async () => {
      fireEvent.changeText(input, text);
    });
    await act(async () => {
      fireEvent.press(screen.getByText('Send'));
    });
    await waitFor(() => expect(firebaseService.addTransaction).toHaveBeenCalled());
  };

  const aiReturns = (category: string, type: 'income' | 'expense'): void => {
    (parseTransactionMessage as jest.Mock).mockResolvedValue({
      transactions: [{ type, amount: 5000000, category, description: 'Pay', date: '2026-01-01' }],
      followUpQuestion: null,
    });
  };

  it('defaults_to_expense_with_spend_placeholder', () => {
    render(<AddTransactionScreen />);
    const toggle = screen.getByTestId('tx-type-toggle');
    expect(toggle.props.accessibilityLabel).toBe('Expense');
    expect(screen.getByPlaceholderText('What did you spend?')).toBeTruthy();
  });

  it('saves_expense_by_default', async () => {
    render(<AddTransactionScreen />);
    await sendText('Coffee 30k');
    expect(firebaseService.addTransaction).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'expense', category: 'food', amount: 30000 })
    );
  });

  it('tapping_toggle_flips_to_income', () => {
    render(<AddTransactionScreen />);
    fireEvent.press(screen.getByTestId('tx-type-toggle'));
    expect(screen.getByTestId('tx-type-toggle').props.accessibilityLabel).toBe('Income');
    expect(screen.getByPlaceholderText('What did you earn?')).toBeTruthy();
  });

  it('tapping_toggle_again_flips_back_to_expense', () => {
    render(<AddTransactionScreen />);
    fireEvent.press(screen.getByTestId('tx-type-toggle'));
    fireEvent.press(screen.getByTestId('tx-type-toggle'));
    expect(screen.getByTestId('tx-type-toggle').props.accessibilityLabel).toBe('Expense');
    expect(screen.getByPlaceholderText('What did you spend?')).toBeTruthy();
  });

  it('income_overrides_local_parse_and_maps_category_to_other', async () => {
    render(<AddTransactionScreen />);
    fireEvent.press(screen.getByTestId('tx-type-toggle'));
    await sendText('Salary 10tr');
    expect(firebaseService.addTransaction).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'income', category: 'other', amount: 10000000 })
    );
  });

  it('income_overrides_ai_parsed_expense', async () => {
    aiReturns('food', 'expense');
    render(<AddTransactionScreen />);
    fireEvent.press(screen.getByTestId('tx-type-toggle'));
    await sendText('got paid by client');
    expect(firebaseService.addTransaction).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'income', category: 'other' })
    );
  });

  it('income_keeps_valid_income_category', async () => {
    aiReturns('salary', 'income');
    render(<AddTransactionScreen />);
    fireEvent.press(screen.getByTestId('tx-type-toggle'));
    await sendText('monthly salary arrived');
    expect(firebaseService.addTransaction).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'income', category: 'salary' })
    );
  });

  it('expense_overrides_ai_parsed_income', async () => {
    aiReturns('salary', 'income');
    render(<AddTransactionScreen />);
    await sendText('monthly salary arrived');
    expect(firebaseService.addTransaction).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'expense', category: 'salary' })
    );
  });

  it('keeps_income_selected_after_send', async () => {
    render(<AddTransactionScreen />);
    fireEvent.press(screen.getByTestId('tx-type-toggle'));
    await sendText('Salary 10tr');
    await waitFor(() => expect(useTransactionStore.getState().isLoading).toBe(false));
    expect(screen.getByPlaceholderText('What did you earn?')).toBeTruthy();
  });

  it('toggle_is_single_button_in_spent_today_row', () => {
    render(<AddTransactionScreen />);
    const row = screen.getByTestId('today-row');
    expect(within(row).getAllByTestId('tx-type-toggle')).toHaveLength(1);
    expect(within(row).getByText(/Spent today/)).toBeTruthy();
    expect(screen.getAllByLabelText(/^(Expense|Income)$/)).toHaveLength(1);
    expect(screen.queryByText('Income')).toBeNull();
    expect(screen.queryByText('Expense')).toBeNull();
  });

  it('toggle_has_no_background_and_matches_paste_style', () => {
    render(<AddTransactionScreen />);
    const toggleStyle = StyleSheet.flatten(screen.getByTestId('tx-type-toggle').props.style);
    const pasteStyle = StyleSheet.flatten(
      screen.getByLabelText('Paste from clipboard').props.style
    );
    expect(toggleStyle.backgroundColor).toBeUndefined();
    expect(toggleStyle.padding).toBe(pasteStyle.padding);
  });

  it('toggle_wrapper_keeps_input_focus_on_mousedown', () => {
    render(<AddTransactionScreen />);
    const wrap = screen.getByTestId('tx-type-toggle-wrap');
    expect(within(wrap).getByTestId('tx-type-toggle')).toBeTruthy();
    const preventDefault = jest.fn();
    wrap.props.onMouseDown({ preventDefault });
    expect(preventDefault).toHaveBeenCalledTimes(1);
  });

  it('toggle_still_flips_after_typing', async () => {
    render(<AddTransactionScreen />);
    const input = screen.getByPlaceholderText('What did you spend?');
    await act(async () => {
      fireEvent.changeText(input, 'Salary 10tr');
    });
    fireEvent.press(screen.getByTestId('tx-type-toggle'));
    expect(screen.getByTestId('tx-type-toggle').props.accessibilityLabel).toBe('Income');
    const after = screen.getByPlaceholderText('What did you earn?');
    expect(after.props.value).toBe('Salary 10tr');
  });

  it('toggle_disabled_while_loading', async () => {
    let resolveSave: () => void = () => {};
    (firebaseService.addTransaction as jest.Mock).mockReturnValue(
      new Promise<void>((r) => {
        resolveSave = r;
      })
    );
    render(<AddTransactionScreen />);
    await act(async () => {
      fireEvent.changeText(screen.getByPlaceholderText('What did you spend?'), 'Coffee 30k');
    });
    await act(async () => {
      fireEvent.press(screen.getByText('Send'));
    });
    await waitFor(() => expect(screen.getByText('Saving...')).toBeTruthy());
    fireEvent.press(screen.getByTestId('tx-type-toggle'));
    expect(screen.getByTestId('tx-type-toggle').props.accessibilityLabel).toBe('Expense');
    await act(async () => {
      resolveSave();
    });
  });

  it('applyType_is_pure_and_maps_categories', () => {
    const tx = { type: 'expense' as const, category: 'food', amount: 1 };
    expect(applyType(tx, 'income')).toEqual({ type: 'income', category: 'other', amount: 1 });
    expect(applyType(tx, 'expense')).toEqual(tx);
    expect(tx.type).toBe('expense');
  });
});

describe('Recurring (moved to its own tab)', () => {
  it('add_screen_has_no_recurring_toggle', () => {
    render(<AddTransactionScreen />);
    expect(screen.queryByTestId('tx-recurring-toggle')).toBeNull();
    expect(screen.queryByTestId('recurring-options')).toBeNull();
  });

  it('recurring_transactions_show_repeat_badge_in_feed', () => {
    const now = new Date();
    const base = {
      userId: 'test-user',
      type: 'expense' as const,
      category: 'food',
      date: now,
      createdAt: now,
      updatedAt: now,
    };
    useTransactionStore.setState({
      allTransactions: [
        {
          ...base,
          id: 'r1',
          amount: 100,
          description: 'Rent',
          recurringId: 'rule-1',
          recurrence: 'monthly',
        },
        { ...base, id: 'n1', amount: 50, description: 'Tea' },
      ],
    });
    render(<AddTransactionScreen />);
    expect(screen.getByTestId('recurring-badge-r1')).toBeTruthy();
    expect(screen.queryByTestId('recurring-badge-n1')).toBeNull();
  });
});

describe('AddTransactionScreen - route date and tour notify', () => {
  const sendText = async (text: string): Promise<void> => {
    render(<AddTransactionScreen />);
    const input = screen.getByPlaceholderText('What did you spend?');
    await act(async () => {
      fireEvent.changeText(input, text);
    });
    await act(async () => {
      fireEvent.press(screen.getByText('Send'));
    });
  };

  it('uses the route date as fallback when the parsed transaction has no date', async () => {
    jest
      .requireMock('@react-navigation/native')
      .__setRouteParams({ date: '2026-07-10T00:00:00.000Z' });
    // No local amount token → remote parser path; no date on the tx → route date wins.
    (parseDate as jest.Mock).mockReturnValue(null);
    (parseTransactionMessage as jest.Mock).mockResolvedValue({
      transactions: [{ type: 'expense', amount: 30000, category: 'food', description: 'Coffee' }],
      followUpQuestion: null,
    });

    await sendText('unparseable words');

    await waitFor(() => expect(firebaseService.addTransaction).toHaveBeenCalled());
    const saved = (firebaseService.addTransaction as jest.Mock).mock.calls[0][0];
    expect(saved.date).toEqual(new Date('2026-07-10T00:00:00.000Z'));
  });

  it('keeps an explicit parsed date over the route date', async () => {
    jest
      .requireMock('@react-navigation/native')
      .__setRouteParams({ date: '2026-07-10T00:00:00.000Z' });
    (parseDate as jest.Mock).mockImplementation((d?: string) => (d ? new Date(d) : null));
    (parseTransactionMessage as jest.Mock).mockResolvedValue({
      transactions: [
        {
          type: 'expense',
          amount: 30000,
          category: 'food',
          description: 'Coffee',
          date: '2026-01-05',
        },
      ],
      followUpQuestion: null,
    });

    await sendText('unparseable words');

    await waitFor(() => expect(firebaseService.addTransaction).toHaveBeenCalled());
    const saved = (firebaseService.addTransaction as jest.Mock).mock.calls[0][0];
    expect(saved.date).toEqual(new Date('2026-01-05'));
  });

  const mockRealParseDate = (): void => {
    (parseDate as jest.Mock).mockImplementation((d?: string) => {
      const m = d?.match(/^(\d{2})-(\d{2})-(\d{4})$/);
      return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null;
    });
  };

  it('uses the route date for locally parsed transactions (day popup Add)', async () => {
    jest
      .requireMock('@react-navigation/native')
      .__setRouteParams({ date: '2026-12-25T12:00:00.000Z' });
    mockRealParseDate();
    // 'snack 25k' parses locally — the parser's "today" must be the popup's day.

    await sendText('snack 25k');

    await waitFor(() => expect(firebaseService.addTransaction).toHaveBeenCalled());
    const saved = (firebaseService.addTransaction as jest.Mock).mock.calls[0][0];
    expect(saved.date).toEqual(new Date(2026, 11, 25));
  });

  it('locally parsed transactions still land on today without a route date', async () => {
    mockRealParseDate();

    await sendText('snack 25k');

    await waitFor(() => expect(firebaseService.addTransaction).toHaveBeenCalled());
    const saved = (firebaseService.addTransaction as jest.Mock).mock.calls[0][0];
    const now = new Date();
    expect(saved.date).toEqual(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
  });

  it('shows feed items from the route date day even when older than 3 days', () => {
    const popupDay = new Date();
    popupDay.setDate(popupDay.getDate() - 10);
    popupDay.setHours(12, 0, 0, 0);
    const otherOldDay = new Date(popupDay);
    otherOldDay.setDate(otherOldDay.getDate() - 1);
    const recent = new Date();

    jest.requireMock('@react-navigation/native').__setRouteParams({ date: popupDay.toISOString() });

    const makeTx = (id: string, description: string, date: Date) => ({
      id,
      userId: 'test-user',
      type: 'expense' as const,
      amount: 10000,
      category: 'food',
      description,
      date,
      createdAt: date,
      updatedAt: date,
    });
    useTransactionStore.setState({
      allTransactions: [
        makeTx('tx-target', 'Popup day item', popupDay),
        makeTx('tx-other', 'Other old item', otherOldDay),
        makeTx('tx-recent', 'Recent item', recent),
      ],
    });

    render(<AddTransactionScreen />);

    expect(screen.getByText('Popup day item')).toBeTruthy();
    expect(screen.getByText('Recent item')).toBeTruthy();
    expect(screen.queryByText('Other old item')).toBeNull();
  });

  it('hides transactions created over 3 days ago even when their date is recent', () => {
    const oldCreatedAt = new Date();
    oldCreatedAt.setDate(oldCreatedAt.getDate() - 10);
    useTransactionStore.setState({
      allTransactions: [
        {
          id: 'tx-old-entry',
          userId: 'test-user',
          type: 'expense' as const,
          amount: 10000,
          category: 'food',
          description: 'Old entry recent date',
          date: new Date(),
          createdAt: oldCreatedAt,
          updatedAt: oldCreatedAt,
        },
      ],
      transactions: [],
    });

    render(<AddTransactionScreen />);

    expect(screen.queryByText('Old entry recent date')).toBeNull();
  });

  it('shows transactions created within 3 days even when their date is old', () => {
    const oldDate = new Date();
    oldDate.setDate(oldDate.getDate() - 10);
    useTransactionStore.setState({
      allTransactions: [
        {
          id: 'tx-backdated',
          userId: 'test-user',
          type: 'expense' as const,
          amount: 10000,
          category: 'food',
          description: 'Backdated entry',
          date: oldDate,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      transactions: [],
    });

    render(<AddTransactionScreen />);

    expect(screen.getByText('Backdated entry')).toBeTruthy();
  });

  it('notifies transaction-added with the saved id for the hands-on guide', async () => {
    useTourStore.setState({
      active: true,
      tour: 'transactions',
      step: 1,
      targetId: null,
      dayOpen: false,
    });
    (parseTransactionMessage as jest.Mock).mockResolvedValue({
      transactions: [
        {
          type: 'expense',
          amount: 30000,
          category: 'food',
          description: 'Coffee',
          date: '2026-01-01',
        },
      ],
      followUpQuestion: null,
    });

    await sendText('Coffee 30k');

    await waitFor(() => expect(useTourStore.getState().step).toBe(2));
    expect(useTourStore.getState().targetId).toBe('tx-1');
    useTourStore.setState({ active: false, tour: 'basics', step: 0, targetId: null });
  });
});
