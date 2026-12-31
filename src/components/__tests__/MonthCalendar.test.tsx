import React from 'react';
import { render, screen, fireEvent, within, act } from '@testing-library/react-native';
import { Gesture } from 'react-native-gesture-handler';
import MonthCalendar from '@components/MonthCalendar';
import { StyleSheet } from 'react-native';
import type { Transaction } from '@/types';
import { C } from '@theme/index';

const tx = (id: string, date: Date, type: 'income' | 'expense', amount: number): Transaction => ({
  id,
  userId: 'u',
  type,
  amount,
  category: 'food',
  description: 'x',
  date,
  createdAt: new Date(),
  updatedAt: new Date(),
});

const defaultProps = {
  month: 6,
  year: 2026,
  transactions: [] as Transaction[],
  onMonthChange: jest.fn(),
  onYearChange: jest.fn(),
  selectedDay: null as number | null,
  onDayPress: jest.fn(),
};

const collectTexts = (
  toJSONResult: ReturnType<typeof render>['toJSON'] extends () => infer R ? R : never
): string[] => {
  const texts: string[] = [];
  const walk = (node: unknown): void => {
    if (!node) return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    const n = node as { children?: unknown[] };
    if (n.children) n.children.forEach(walk);
    if (typeof node === 'string' || typeof node === 'number') texts.push(String(node));
  };
  walk(toJSONResult);
  return texts;
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 6, 15, 12, 0, 0));
});

afterEach(() => {
  jest.useRealTimers();
});

describe('MonthCalendar', () => {
  it('renders month and year in the header', () => {
    render(<MonthCalendar {...defaultProps} />);

    expect(screen.getByText('Jul 2026')).toBeTruthy();
  });

  it('renders monday-first weekday header', () => {
    render(<MonthCalendar {...defaultProps} />);

    ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].forEach((w) => {
      expect(screen.getByText(w)).toBeTruthy();
    });
  });

  it('renders correct number of days for a 31-day month', () => {
    render(<MonthCalendar {...defaultProps} month={7} />);

    expect(screen.queryAllByTestId(/^day-\d+$/)).toHaveLength(31);
  });

  it('renders 28 days for non-leap February', () => {
    render(<MonthCalendar {...defaultProps} month={1} />);

    expect(screen.queryAllByTestId(/^day-\d+$/)).toHaveLength(28);
  });

  it('renders 29 days for leap-year February', () => {
    render(<MonthCalendar {...defaultProps} month={1} year={2024} />);

    expect(screen.queryAllByTestId(/^day-\d+$/)).toHaveLength(29);
  });

  it('aligns first day to the correct weekday column (Aug 2026 starts Saturday)', () => {
    const { toJSON } = render(<MonthCalendar {...defaultProps} month={7} />);
    const texts = collectTexts(toJSON());

    expect(texts.indexOf('1') - texts.indexOf('Su')).toBe(1);
  });

  it('shows compact net amount on days with transactions', () => {
    const transactions = [
      tx('t1', new Date(2026, 6, 10, 12), 'expense', 20000),
      tx('t2', new Date(2026, 6, 11, 9), 'income', 50000),
    ];
    render(<MonthCalendar {...defaultProps} transactions={transactions} />);

    expect(within(screen.getByTestId('day-10')).getByText('-20k')).toBeTruthy();
    expect(within(screen.getByTestId('day-11')).getByText('+50k')).toBeTruthy();
  });

  it('formats millions compactly and small amounts as-is', () => {
    const transactions = [
      tx('m1', new Date(2026, 6, 20, 12), 'income', 1500000),
      tx('s1', new Date(2026, 6, 25, 12), 'income', 500),
    ];
    render(<MonthCalendar {...defaultProps} transactions={transactions} />);

    expect(within(screen.getByTestId('day-20')).getByText('+1.5M')).toBeTruthy();
    expect(within(screen.getByTestId('day-25')).getByText('+500')).toBeTruthy();
  });

  it('shows zero net without sign when income equals expense on a day', () => {
    const transactions = [
      tx('z1', new Date(2026, 6, 22, 8), 'income', 10000),
      tx('z2', new Date(2026, 6, 22, 14), 'expense', 10000),
    ];
    render(<MonthCalendar {...defaultProps} transactions={transactions} />);

    expect(within(screen.getByTestId('day-22')).getByText('0')).toBeTruthy();
  });

  it('does not show amount on days without transactions', () => {
    const transactions = [tx('t1', new Date(2026, 6, 10, 12), 'expense', 20000)];
    render(<MonthCalendar {...defaultProps} transactions={transactions} />);

    expect(within(screen.getByTestId('day-12')).queryByText(/k/)).toBeNull();
  });

  it('ignores transactions outside the displayed month', () => {
    const transactions = [tx('june', new Date(2026, 5, 10, 12), 'expense', 20000)];
    render(<MonthCalendar {...defaultProps} transactions={transactions} />);

    expect(within(screen.getByTestId('day-10')).queryByText(/k/)).toBeNull();
  });

  it('highlights today with circle in current month', () => {
    render(<MonthCalendar {...defaultProps} />);

    expect(within(screen.getByTestId('day-15')).getByTestId('today-circle')).toBeTruthy();
  });

  it('does not highlight today when displaying another month', () => {
    render(<MonthCalendar {...defaultProps} month={7} />);

    expect(screen.queryByTestId('today-circle')).toBeNull();
  });

  it('highlights the selected day', () => {
    render(<MonthCalendar {...defaultProps} selectedDay={18} />);

    expect(within(screen.getByTestId('day-18')).getByTestId('selected-circle')).toBeTruthy();
    expect(within(screen.getByTestId('day-17')).queryByTestId('selected-circle')).toBeNull();
  });

  it('calls onDayPress with the day number when tapped', () => {
    const onDayPress = jest.fn();
    render(<MonthCalendar {...defaultProps} onDayPress={onDayPress} />);

    fireEvent.press(screen.getByTestId('day-18'));

    expect(onDayPress).toHaveBeenCalledWith(18);
  });

  it('calls onDayPress with null when the active day is tapped again', () => {
    const onDayPress = jest.fn();
    render(<MonthCalendar {...defaultProps} selectedDay={18} onDayPress={onDayPress} />);

    fireEvent.press(screen.getByTestId('day-18'));

    expect(onDayPress).toHaveBeenCalledWith(null);
  });

  it('opens picker modal from header', () => {
    render(<MonthCalendar {...defaultProps} />);

    fireEvent.press(screen.getByTestId('calendar-header'));

    expect(screen.getByText('Select Month & Year')).toBeTruthy();
  });

  it('calls onMonthChange when a month is picked', () => {
    const onMonthChange = jest.fn();
    render(<MonthCalendar {...defaultProps} onMonthChange={onMonthChange} />);

    fireEvent.press(screen.getByTestId('calendar-header'));
    fireEvent.press(screen.getByText('Aug'));

    expect(onMonthChange).toHaveBeenCalledWith(7);
  });

  it('calls onYearChange when a year is picked', () => {
    const onYearChange = jest.fn();
    render(<MonthCalendar {...defaultProps} onYearChange={onYearChange} />);

    fireEvent.press(screen.getByTestId('calendar-header'));
    fireEvent.press(screen.getByText('2025'));

    expect(onYearChange).toHaveBeenCalledWith(2025);
  });

  it('marks active month in the picker grid', () => {
    render(<MonthCalendar {...defaultProps} />);

    fireEvent.press(screen.getByTestId('calendar-header'));

    const julItem = screen.getByText('Jul');
    expect(julItem.props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ fontWeight: '700' })])
    );
  });

  it('renders matching dot on dates with matching transactions', () => {
    render(<MonthCalendar {...defaultProps} matchingDays={[5, 15]} />);

    const day5 = screen.getByTestId('day-5');
    const day15 = screen.getByTestId('day-15');
    const day10 = screen.getByTestId('day-10');

    expect(within(day5).getByTestId('matching-dot')).toBeTruthy();
    expect(within(day15).getByTestId('matching-dot')).toBeTruthy();
    expect(() => within(day10).getByTestId('matching-dot')).toThrow();
  });

  it('does not render matching dot when matchingDays is empty', () => {
    render(<MonthCalendar {...defaultProps} matchingDays={[]} />);

    expect(() => screen.getByTestId('matching-dot')).toThrow();
  });

  describe('h1 redesign', () => {
    const bg = (testID: string): unknown =>
      StyleSheet.flatten(screen.getByTestId(testID).props.style).backgroundColor;

    it('prev arrow mid-year moves to the previous month only', () => {
      const onMonthChange = jest.fn();
      const onYearChange = jest.fn();
      render(
        <MonthCalendar
          {...defaultProps}
          onMonthChange={onMonthChange}
          onYearChange={onYearChange}
        />
      );

      fireEvent.press(screen.getByTestId('calendar-prev'));

      expect(onMonthChange).toHaveBeenCalledWith(5);
      expect(onYearChange).not.toHaveBeenCalled();
    });

    it('next arrow mid-year moves to the next month only', () => {
      const onMonthChange = jest.fn();
      const onYearChange = jest.fn();
      render(
        <MonthCalendar
          {...defaultProps}
          onMonthChange={onMonthChange}
          onYearChange={onYearChange}
        />
      );

      fireEvent.press(screen.getByTestId('calendar-next'));

      expect(onMonthChange).toHaveBeenCalledWith(7);
      expect(onYearChange).not.toHaveBeenCalled();
    });

    it('prev arrow in January wraps to December of the previous year', () => {
      const onMonthChange = jest.fn();
      const onYearChange = jest.fn();
      render(
        <MonthCalendar
          {...defaultProps}
          month={0}
          onMonthChange={onMonthChange}
          onYearChange={onYearChange}
        />
      );

      fireEvent.press(screen.getByTestId('calendar-prev'));

      expect(onYearChange).toHaveBeenCalledWith(2025);
      expect(onMonthChange).toHaveBeenCalledWith(11);
    });

    it('next arrow in December wraps to January of the next year', () => {
      const onMonthChange = jest.fn();
      const onYearChange = jest.fn();
      render(
        <MonthCalendar
          {...defaultProps}
          month={11}
          onMonthChange={onMonthChange}
          onYearChange={onYearChange}
        />
      );

      fireEvent.press(screen.getByTestId('calendar-next'));

      expect(onYearChange).toHaveBeenCalledWith(2027);
      expect(onMonthChange).toHaveBeenCalledWith(0);
    });

    it('does not show the net income / net expense legend', () => {
      render(<MonthCalendar {...defaultProps} />);

      expect(screen.queryByTestId('calendar-legend')).toBeNull();
      expect(screen.queryByText(/Net income/)).toBeNull();
      expect(screen.queryByText(/Net expense/)).toBeNull();
    });

    it('tints net-expense days red, net-income days green, and leaves empty days plain', () => {
      const txns = [
        tx('a', new Date(2026, 6, 10), 'expense', 20000),
        tx('b', new Date(2026, 6, 11), 'income', 50000),
      ];
      render(<MonthCalendar {...defaultProps} transactions={txns} />);

      expect(bg('day-pill-10')).toBe(C.expenseLight);
      expect(bg('day-pill-11')).toBe(C.incomeLight);
      expect(bg('day-pill-12')).toBeUndefined();
    });

    it('uses green accents for the selected day, today ring and matching dot', () => {
      render(<MonthCalendar {...defaultProps} selectedDay={18} matchingDays={[5]} />);

      expect(bg('selected-circle')).toBe(C.green);
      expect(bg('matching-dot')).toBe(C.green);
      const todayStyle = StyleSheet.flatten(screen.getByTestId('today-circle').props.style);
      expect(todayStyle.borderColor).toBe(C.green);
    });
  });

  describe('swipe to change month', () => {
    type SwipeEnd = (event: { translationX: number; velocityX: number }, success: boolean) => void;
    const swipe = (translationX: number, velocityX = 0, success = true): void => {
      const handlers = (Gesture.Pan as jest.Mock).mock.results.at(-1)?.value.handlers as {
        onEnd: SwipeEnd;
      };
      act(() => {
        handlers.onEnd({ translationX, velocityX }, success);
      });
    };
    const renderCalendar = (month = 6): { onMonthChange: jest.Mock; onYearChange: jest.Mock } => {
      const onMonthChange = jest.fn();
      const onYearChange = jest.fn();
      render(
        <MonthCalendar
          {...defaultProps}
          month={month}
          onMonthChange={onMonthChange}
          onYearChange={onYearChange}
        />
      );
      return { onMonthChange, onYearChange };
    };

    it('wraps the day grid in a swipe area', () => {
      renderCalendar();

      expect(screen.getByTestId('calendar-swipe-area')).toBeTruthy();
    });

    it('dragging right goes to the previous month', () => {
      const { onMonthChange, onYearChange } = renderCalendar(6);

      swipe(80);

      expect(onMonthChange).toHaveBeenCalledWith(5);
      expect(onYearChange).not.toHaveBeenCalled();
    });

    it('dragging left goes to the next month', () => {
      const { onMonthChange } = renderCalendar(6);

      swipe(-80);

      expect(onMonthChange).toHaveBeenCalledWith(7);
    });

    it('a short drag does not change the month', () => {
      const { onMonthChange } = renderCalendar(6);

      swipe(-20);
      swipe(20);

      expect(onMonthChange).not.toHaveBeenCalled();
    });

    it('a fast short flick still changes the month', () => {
      const { onMonthChange } = renderCalendar(6);

      swipe(20, 900);

      expect(onMonthChange).toHaveBeenCalledWith(5);
    });

    it('a flick against the drag direction does not change the month', () => {
      const { onMonthChange } = renderCalendar(6);

      swipe(-30, 900);

      expect(onMonthChange).not.toHaveBeenCalled();
    });

    it('dragging right in January goes to December of the previous year', () => {
      const { onMonthChange, onYearChange } = renderCalendar(0);

      swipe(80);

      expect(onYearChange).toHaveBeenCalledWith(2025);
      expect(onMonthChange).toHaveBeenCalledWith(11);
    });

    it('dragging left in December goes to January of the next year', () => {
      const { onMonthChange, onYearChange } = renderCalendar(11);

      swipe(-80);

      expect(onYearChange).toHaveBeenCalledWith(2027);
      expect(onMonthChange).toHaveBeenCalledWith(0);
    });

    it('a swipe that starts on a day does not also open that day', () => {
      const onDayPress = jest.fn();
      render(<MonthCalendar {...defaultProps} onDayPress={onDayPress} />);
      const handlers = (Gesture.Pan as jest.Mock).mock.results.at(-1)?.value.handlers as {
        onBegin: () => void;
        onStart: () => void;
      };

      act(() => {
        handlers.onBegin();
        handlers.onStart();
      });
      fireEvent.press(screen.getByTestId('day-14'));

      expect(onDayPress).not.toHaveBeenCalled();
    });

    it('a plain tap after a swipe still opens the day', () => {
      const onDayPress = jest.fn();
      render(<MonthCalendar {...defaultProps} onDayPress={onDayPress} />);
      const handlers = (Gesture.Pan as jest.Mock).mock.results.at(-1)?.value.handlers as {
        onBegin: () => void;
        onStart: () => void;
      };

      act(() => {
        handlers.onBegin();
        handlers.onStart();
      });
      fireEvent.press(screen.getByTestId('day-14'));
      act(() => {
        handlers.onBegin();
      });
      fireEvent.press(screen.getByTestId('day-14'));

      expect(onDayPress).toHaveBeenCalledTimes(1);
      expect(onDayPress).toHaveBeenCalledWith(14);
    });

    it('a day can be opened again once the swipe has finished, even without a new touch', () => {
      const onDayPress = jest.fn();
      render(<MonthCalendar {...defaultProps} onDayPress={onDayPress} />);
      const handlers = (Gesture.Pan as jest.Mock).mock.results.at(-1)?.value.handlers as {
        onBegin: () => void;
        onStart: () => void;
        onFinalize: () => void;
      };

      act(() => {
        handlers.onBegin();
        handlers.onStart();
        handlers.onFinalize();
        jest.runOnlyPendingTimers();
      });
      fireEvent.press(screen.getByTestId('day-14'));

      expect(onDayPress).toHaveBeenCalledWith(14);
    });

    it('a cancelled gesture does not change the month', () => {
      const { onMonthChange } = renderCalendar(6);

      swipe(-80, 0, false);

      expect(onMonthChange).not.toHaveBeenCalled();
    });

    it('only claims horizontal drags, so vertical page scroll keeps working', () => {
      renderCalendar();

      const gesture = (Gesture.Pan as jest.Mock).mock.results.at(-1)?.value;
      expect(gesture.handlers.onEnd).toBeDefined();
      expect(gesture.config).toEqual(
        expect.objectContaining({ activeOffsetX: [-15, 15], failOffsetY: [-12, 12] })
      );
    });
  });
});

describe('MonthCalendar — recurring mark', () => {
  const recurring = (id: string, date: Date, amount: number): Transaction => ({
    ...tx(id, date, 'expense', amount),
    recurringId: 'rule-1',
    recurrence: 'weekly',
  });

  it('marks_days_with_a_recurring_transaction', () => {
    render(
      <MonthCalendar
        {...defaultProps}
        transactions={[recurring('r1', new Date(2026, 6, 1, 9), 2000000)]}
      />
    );
    expect(screen.getByTestId('day-recurring-1')).toBeTruthy();
    expect(screen.getByTestId('day-1').props.accessibilityLabel).toBe('1, has recurring');
  });

  it('no_mark_for_days_with_only_normal_transactions', () => {
    render(
      <MonthCalendar
        {...defaultProps}
        transactions={[tx('n1', new Date(2026, 6, 14, 9), 'expense', 106000)]}
      />
    );
    expect(screen.queryByTestId('day-recurring-14')).toBeNull();
    expect(screen.getByTestId('day-14').props.accessibilityLabel).toBe('14');
  });

  it('mixed_day_is_marked_and_keeps_its_net_amount', () => {
    render(
      <MonthCalendar
        {...defaultProps}
        transactions={[
          recurring('r1', new Date(2026, 6, 3, 9), 20000),
          tx('n1', new Date(2026, 6, 3, 12), 'expense', 10000),
        ]}
      />
    );
    expect(screen.getByTestId('day-recurring-3')).toBeTruthy();
    expect(within(screen.getByTestId('day-pill-3')).getByText('-30k')).toBeTruthy();
  });

  it('ignores_recurring_transactions_of_other_months', () => {
    render(
      <MonthCalendar
        {...defaultProps}
        transactions={[recurring('r1', new Date(2026, 7, 1, 9), 2000000)]}
      />
    );
    expect(screen.queryByTestId('day-recurring-1')).toBeNull();
  });
});
