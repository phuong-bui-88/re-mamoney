import React from 'react';
import { StyleSheet } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import RecurringScreen, { sortRules } from '@screens/RecurringScreen';
import { C } from '@theme/index';
import firebaseService from '@services/firebase';
import { useAuthStore } from '@store/index';
import type { RecurringRule } from '@/types';
import type { ReactTestInstance } from 'react-test-renderer';

/** All text inside a rendered element, joined. */
const textOf = (node: ReactTestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(textOf).join('');

jest.mock('@services/recurring', () => ({
  ...jest.requireActual('@services/recurring'),
  generateDueRecurring: jest.fn(() => Promise.resolve(0)),
}));

jest.mock('@react-navigation/native', () => {
  const mockNavigate = jest.fn();
  return {
    useNavigation: () => ({ navigate: mockNavigate }),
    __mockNavigate: mockNavigate,
  };
});

const d = (y: number, m: number, day: number): Date => new Date(y, m - 1, day);

/** Copies written by the batched sync write, in order. */
const batchWrites = (): { id: string; transaction: Record<string, unknown> }[] =>
  (firebaseService.setTransactions as jest.Mock).mock.calls.flatMap((c) => c[0]);

const rule = (id: string, overrides: Partial<RecurringRule> = {}): RecurringRule => ({
  id,
  userId: 'u1',
  frequency: 'monthly',
  active: true,
  anchorDate: d(2026, 12, 1),
  lastDate: d(2026, 12, 1),
  template: { type: 'expense', amount: 5000000, category: 'food', description: 'Rent' },
  createdAt: d(2026, 12, 1),
  ...overrides,
});

let push: (rules: RecurringRule[]) => void = () => {};
const unsubscribe = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  (firebaseService.subscribeToRecurringRules as jest.Mock).mockImplementation((_uid, cb) => {
    push = cb;
    return unsubscribe;
  });
  useAuthStore.setState({
    selectedUser: { id: 'u1', email: 'a@b.c', createdAt: new Date(), updatedAt: new Date() },
  } as never);
});

const showRules = (rules: RecurringRule[]): void => {
  act(() => push(rules));
};

describe('RecurringScreen', () => {
  it('subscribes_for_the_user_and_unsubscribes_on_unmount', () => {
    const { unmount } = render(<RecurringScreen />);
    expect(firebaseService.subscribeToRecurringRules).toHaveBeenCalledWith(
      'u1',
      expect.any(Function)
    );
    unmount();
    expect(unsubscribe).toHaveBeenCalled();
  });

  it('shows_header_and_empty_state', () => {
    render(<RecurringScreen />);
    expect(screen.getByTestId('recurring-header')).toBeTruthy();
    expect(screen.getByTestId('recurring-empty')).toBeTruthy();
    expect(screen.getByTestId('recurring-add')).toBeTruthy();
  });

  it('card_shows_amount_frequency_start_and_next', () => {
    render(<RecurringScreen />);
    showRules([rule('r1')]);
    const card = screen.getByTestId('recurring-rule-r1');
    expect(within(card).getByText('Rent')).toBeTruthy();
    expect(textOf(within(card).getByText(/^-/))).toMatch(/5\.000\.000/);
    expect(within(card).getByText('Every month · from 01/12/2026')).toBeTruthy();
    expect(textOf(screen.getByTestId('recurring-next-r1'))).toMatch('Next: 01/01/2027');
    expect(screen.queryByTestId('recurring-empty')).toBeNull();
  });

  it('disabled_rule_shows_disabled_not_next', () => {
    render(<RecurringScreen />);
    showRules([rule('r2', { active: false })]);
    expect(textOf(screen.getByTestId('recurring-disabled-r2'))).toMatch('Disabled');
    expect(screen.queryByTestId('recurring-next-r2')).toBeNull();
  });

  it('sorts_active_by_next_date_then_stopped', () => {
    const later = rule('later', { lastDate: d(2026, 12, 20), anchorDate: d(2026, 11, 20) });
    const sooner = rule('sooner', { lastDate: d(2026, 12, 5), anchorDate: d(2026, 11, 5) });
    const stopped = rule('stopped', { active: false });
    expect(sortRules([stopped, later, sooner]).map((r) => r.id)).toEqual([
      'sooner',
      'later',
      'stopped',
    ]);
  });

  it('add_opens_a_blank_form', () => {
    render(<RecurringScreen />);
    fireEvent.press(screen.getByTestId('recurring-add'));
    expect(screen.getByText('New recurring')).toBeTruthy();
  });

  it('floating_add_button_navigates_to_AddTransaction', () => {
    const { __mockNavigate: mockNavigate } = jest.requireMock('@react-navigation/native');
    render(<RecurringScreen />);
    fireEvent.press(screen.getByTestId('add-transaction-fab'));
    expect(mockNavigate).toHaveBeenCalledWith('AddTransaction');
  });

  it('tapping_a_card_opens_it_for_editing', () => {
    render(<RecurringScreen />);
    showRules([rule('r1')]);
    fireEvent.press(screen.getByTestId('recurring-rule-r1'));
    expect(screen.getByText('Edit recurring')).toBeTruthy();
    expect(screen.getByTestId('form-description').props.value).toBe('Rent');
  });

  const income = (id: string, overrides: Partial<RecurringRule> = {}): RecurringRule =>
    rule(id, {
      template: { type: 'income', amount: 20000000, category: 'salary', description: 'Salary' },
      ...overrides,
    });

  it('tabs_filter_by_type_with_counts', () => {
    render(<RecurringScreen />);
    showRules([rule('e1'), income('i1'), income('i2')]);
    expect(screen.getByText('All (3)')).toBeTruthy();
    expect(screen.getByText('Income (2)')).toBeTruthy();
    expect(screen.getByText('Expense (1)')).toBeTruthy();
    fireEvent.press(screen.getByText('Income (2)'));
    expect(screen.queryByTestId('recurring-rule-e1')).toBeNull();
    expect(screen.getByTestId('recurring-rule-i1')).toBeTruthy();
    fireEvent.press(screen.getByText('Expense (1)'));
    expect(screen.getByTestId('recurring-rule-e1')).toBeTruthy();
    expect(screen.queryByTestId('recurring-rule-i1')).toBeNull();
  });

  it('empty_tab_says_what_is_missing', () => {
    render(<RecurringScreen />);
    showRules([rule('e1')]);
    fireEvent.press(screen.getByText('Income (0)'));
    expect(
      within(screen.getByTestId('recurring-empty')).getByText('No recurring income yet')
    ).toBeTruthy();
  });

  it('add_from_income_tab_starts_the_form_as_income', () => {
    render(<RecurringScreen />);
    fireEvent.press(screen.getByText('Income (0)'));
    expect(
      within(screen.getByTestId('recurring-add')).getByText('Add recurring income')
    ).toBeTruthy();
    fireEvent.press(screen.getByTestId('recurring-add'));
    expect(screen.getByTestId('form-type-income').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true })
    );
  });

  it('tapping_the_switch_does_not_open_the_form', () => {
    render(<RecurringScreen />);
    showRules([rule('r1')]);
    fireEvent.press(screen.getByTestId('recurring-switch-r1'));
    expect(screen.queryByText('Edit recurring')).toBeNull();
  });

  it('switch_off_stops_the_rule', async () => {
    render(<RecurringScreen />);
    showRules([rule('r1')]);
    expect(screen.getByTestId('recurring-switch-r1').props.value).toBe(true);
    await act(async () => {
      fireEvent(screen.getByTestId('recurring-switch-r1'), 'valueChange', false);
    });
    expect(firebaseService.updateRecurringRule).toHaveBeenCalledWith('r1', { active: false });
  });

  it('switch_off_keeps_the_rules_copies', async () => {
    render(<RecurringScreen />);
    showRules([rule('r1')]);
    await act(async () => {
      fireEvent(screen.getByTestId('recurring-switch-r1'), 'valueChange', false);
    });
    expect(firebaseService.updateRecurringRule).toHaveBeenCalledWith('r1', { active: false });
    expect(firebaseService.deleteTransactions).not.toHaveBeenCalled();
  });

  it('switch_on_recreates_copies_from_begins', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 14, 10));
    render(<RecurringScreen />);
    showRules([rule('r1', { active: false, frequency: 'weekly', lastDate: null })]);
    await act(async () => {
      fireEvent(screen.getByTestId('recurring-switch-r1'), 'valueChange', true);
    });
    expect(firebaseService.updateRecurringRule).toHaveBeenCalledWith('r1', { active: true });
    const written = batchWrites().map((e) => e.id);
    expect(written).toEqual(['r1_2026-12-01', 'r1_2026-12-08']);
    jest.useRealTimers();
  });

  it('switch_failure_shows_message_and_reverts', async () => {
    (firebaseService.updateRecurringRule as jest.Mock).mockRejectedValueOnce(new Error('x'));
    render(<RecurringScreen />);
    showRules([rule('r1')]);
    await act(async () => {
      fireEvent(screen.getByTestId('recurring-switch-r1'), 'valueChange', false);
    });
    expect(
      within(screen.getByTestId('recurring-message')).getByText('Could not disable Rent')
    ).toBeTruthy();
    expect(screen.getByTestId('recurring-switch-r1').props.value).toBe(true);
  });

  it('select_mode_shows_checkboxes_and_hides_switches_and_add', () => {
    render(<RecurringScreen />);
    showRules([rule('r1')]);
    fireEvent.press(screen.getByTestId('recurring-select'));
    expect(screen.getByTestId('recurring-check-r1')).toBeTruthy();
    expect(screen.queryByTestId('recurring-switch-r1')).toBeNull();
    expect(screen.queryByTestId('recurring-add')).toBeNull();
    expect(screen.getByTestId('recurring-bulk-bar')).toBeTruthy();
    expect(within(screen.getByTestId('recurring-select')).getByText('Cancel')).toBeTruthy();
  });

  it('tapping_a_card_in_select_mode_ticks_it_instead_of_opening', () => {
    render(<RecurringScreen />);
    showRules([rule('r1'), rule('r2')]);
    fireEvent.press(screen.getByTestId('recurring-select'));
    fireEvent.press(screen.getByTestId('recurring-rule-r1'));
    expect(screen.queryByText('Edit recurring')).toBeNull();
    expect(screen.getByTestId('recurring-rule-r1').props.accessibilityState).toEqual(
      expect.objectContaining({ checked: true })
    );
    expect(within(screen.getByTestId('recurring-bulk-bar')).getByText('1 selected')).toBeTruthy();
    fireEvent.press(screen.getByTestId('recurring-rule-r1'));
    expect(within(screen.getByTestId('recurring-bulk-bar')).getByText('0 selected')).toBeTruthy();
  });

  it('bulk_buttons_are_disabled_with_nothing_ticked', () => {
    render(<RecurringScreen />);
    showRules([rule('r1')]);
    fireEvent.press(screen.getByTestId('recurring-select'));
    for (const id of ['bulk-enable', 'bulk-disable', 'bulk-delete']) {
      expect(screen.getByTestId(id).props.accessibilityState).toEqual(
        expect.objectContaining({ disabled: true })
      );
    }
  });

  it('select_all_ticks_only_the_current_tab', () => {
    render(<RecurringScreen />);
    showRules([rule('e1'), income('i1'), income('i2')]);
    fireEvent.press(screen.getByText('Income (2)'));
    fireEvent.press(screen.getByTestId('recurring-select'));
    fireEvent.press(screen.getByTestId('recurring-select-all'));
    expect(within(screen.getByTestId('recurring-bulk-bar')).getByText('2 selected')).toBeTruthy();
    expect(within(screen.getByTestId('recurring-select-all')).getByText('Clear')).toBeTruthy();
    fireEvent.press(screen.getByTestId('recurring-select-all'));
    expect(within(screen.getByTestId('recurring-bulk-bar')).getByText('0 selected')).toBeTruthy();
  });

  it('changing_tab_drops_ticks_that_are_no_longer_shown', () => {
    render(<RecurringScreen />);
    showRules([rule('e1'), income('i1')]);
    fireEvent.press(screen.getByTestId('recurring-select'));
    fireEvent.press(screen.getByTestId('recurring-select-all'));
    expect(within(screen.getByTestId('recurring-bulk-bar')).getByText('2 selected')).toBeTruthy();
    fireEvent.press(screen.getByText('Income (1)'));
    expect(within(screen.getByTestId('recurring-bulk-bar')).getByText('1 selected')).toBeTruthy();
  });

  it('bulk_disable_and_enable_act_on_ticked_only_then_exit', async () => {
    render(<RecurringScreen />);
    showRules([rule('r1'), rule('r2'), rule('r3')]);
    fireEvent.press(screen.getByTestId('recurring-select'));
    fireEvent.press(screen.getByTestId('recurring-rule-r1'));
    fireEvent.press(screen.getByTestId('recurring-rule-r3'));
    await act(async () => {
      fireEvent.press(screen.getByTestId('bulk-disable'));
    });
    const ids = (firebaseService.updateRecurringRule as jest.Mock).mock.calls.map((c) => c[0]);
    expect([...new Set(ids)].sort()).toEqual(['r1', 'r3']);
    expect(screen.queryByTestId('recurring-bulk-bar')).toBeNull();

    (firebaseService.updateRecurringRule as jest.Mock).mockClear();
    fireEvent.press(screen.getByTestId('recurring-select'));
    fireEvent.press(screen.getByTestId('recurring-rule-r2'));
    await act(async () => {
      fireEvent.press(screen.getByTestId('bulk-enable'));
    });
    expect(firebaseService.updateRecurringRule).toHaveBeenCalledWith(
      'r2',
      expect.objectContaining({ active: true })
    );
  });

  it('bulk_delete_needs_a_second_tap', async () => {
    render(<RecurringScreen />);
    showRules([rule('r1'), rule('r2'), rule('r3')]);
    fireEvent.press(screen.getByTestId('recurring-select'));
    fireEvent.press(screen.getByTestId('recurring-rule-r1'));
    fireEvent.press(screen.getByTestId('recurring-rule-r2'));
    await act(async () => {
      fireEvent.press(screen.getByTestId('bulk-delete'));
    });
    expect(firebaseService.deleteRecurringRule).not.toHaveBeenCalled();
    expect(
      within(screen.getByTestId('bulk-delete')).getByText('Tap again to delete 2')
    ).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByTestId('bulk-delete'));
    });
    const ids = (firebaseService.deleteRecurringRule as jest.Mock).mock.calls.map((c) => c[0]);
    expect(ids.sort()).toEqual(['r1', 'r2']);
    const copiesOf = (firebaseService.getRecurringCopyIds as jest.Mock).mock.calls.map((c) => c[1]);
    expect(copiesOf.sort()).toEqual(['r1', 'r2']);
    expect(screen.queryByTestId('recurring-bulk-bar')).toBeNull();
  });

  it('bulk_failures_are_reported', async () => {
    (firebaseService.deleteRecurringRule as jest.Mock)
      .mockRejectedValueOnce(new Error('x'))
      .mockResolvedValueOnce(undefined);
    render(<RecurringScreen />);
    showRules([rule('r1'), rule('r2')]);
    fireEvent.press(screen.getByTestId('recurring-select'));
    fireEvent.press(screen.getByTestId('recurring-select-all'));
    await act(async () => {
      fireEvent.press(screen.getByTestId('bulk-delete'));
    });
    await act(async () => {
      fireEvent.press(screen.getByTestId('bulk-delete'));
    });
    expect(
      within(screen.getByTestId('recurring-message')).getByText('1 item could not be deleted')
    ).toBeTruthy();
  });

  it('uses the primary teal for the add button and next-date accents', () => {
    render(<RecurringScreen />);
    showRules([rule('r1')]);
    const addStyle = StyleSheet.flatten(screen.getByTestId('recurring-add').props.style);
    expect(addStyle.backgroundColor).toBe(C.primary);
    const nextStyle = StyleSheet.flatten(screen.getByTestId('recurring-next-r1').props.style);
    expect(nextStyle.color).toBe(C.primary);
  });

  it('cancel_leaves_select_mode_and_clears_ticks', () => {
    render(<RecurringScreen />);
    showRules([rule('r1')]);
    fireEvent.press(screen.getByTestId('recurring-select'));
    fireEvent.press(screen.getByTestId('recurring-rule-r1'));
    fireEvent.press(screen.getByTestId('recurring-select'));
    expect(screen.queryByTestId('recurring-check-r1')).toBeNull();
    fireEvent.press(screen.getByTestId('recurring-select'));
    expect(within(screen.getByTestId('recurring-bulk-bar')).getByText('0 selected')).toBeTruthy();
  });
});
