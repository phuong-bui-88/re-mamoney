import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import RecurringFormModal, { AUTOSAVE_DELAY_MS } from '@components/RecurringFormModal';
import firebaseService from '@services/firebase';
import { generateDueRecurring } from '@services/recurring';
import type { RecurringRule } from '@/types';
import type { ReactTestInstance } from 'react-test-renderer';

/** All text inside a rendered element, joined. */
const textOf = (node: ReactTestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(textOf).join('');

jest.mock('@services/recurring', () => ({
  ...jest.requireActual('@services/recurring'),
  generateDueRecurring: jest.fn(() => Promise.resolve(0)),
}));

const TODAY = new Date(2026, 11, 14, 10, 0);
const d = (y: number, m: number, day: number): Date => new Date(y, m - 1, day);

/** Copies written by the batched sync write, in order. */
const batchWrites = (): { id: string; transaction: Record<string, unknown> }[] =>
  (firebaseService.setTransactions as jest.Mock).mock.calls.flatMap((c) => c[0]);

const rule = (overrides: Partial<RecurringRule> = {}): RecurringRule => ({
  id: 'rule-1',
  userId: 'u1',
  frequency: 'monthly',
  active: true,
  anchorDate: d(2026, 12, 1),
  lastDate: d(2026, 12, 1),
  template: { type: 'expense', amount: 5000000, category: 'food', description: 'Rent' },
  createdAt: d(2026, 12, 1),
  ...overrides,
});

const renderForm = (r?: RecurringRule) => {
  const onClose = jest.fn();
  render(<RecurringFormModal visible userId="u1" rule={r ?? null} onClose={onClose} />);
  return { onClose };
};

const save = async (): Promise<void> => {
  await act(async () => {
    fireEvent.press(screen.getByTestId('form-save'));
  });
};

/** Edit form: let the autosave timer fire and its writes finish. */
const autosave = async (): Promise<void> => {
  await act(async () => {
    jest.advanceTimersByTime(AUTOSAVE_DELAY_MS);
  });
  await act(async () => {
    await Promise.resolve();
  });
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(TODAY);
  jest.clearAllMocks();
});

afterEach(() => {
  jest.useRealTimers();
});

const pick = (field: string, value: string): void => {
  fireEvent.press(screen.getByTestId(field));
  fireEvent.press(screen.getByTestId(`${field}-option-${value}`));
};

const fillItem = (i: number, description: string, amount: string): void => {
  fireEvent.changeText(screen.getByTestId(`form-item-${i}-description`), description);
  fireEvent.changeText(screen.getByTestId(`form-item-${i}-amount`), amount);
};

describe('RecurringFormModal — new', () => {
  it('starts_blank_with_one_item_monthly_enabled_and_today', () => {
    renderForm();
    expect(screen.getByText('New recurring')).toBeTruthy();
    expect(screen.getByTestId('form-item-0-description').props.value).toBe('');
    expect(screen.queryByTestId('form-item-1')).toBeNull();
    expect(screen.queryByTestId('form-item-0-remove')).toBeNull();
    expect(screen.getByTestId('form-repeat').props.accessibilityLabel).toBe(
      'Select repeat: Every month'
    );
    expect(screen.getByTestId('form-status').props.accessibilityLabel).toBe(
      'Select status: Enabled'
    );
    expect(textOf(screen.getByTestId('form-begins'))).toMatch(/14\/12\/2026/);
    expect(screen.queryByTestId('form-begins-hint')).toBeNull();
    expect(screen.queryByTestId('form-delete')).toBeNull();
  });
  it('starts_as_income_when_asked', () => {
    render(
      <RecurringFormModal
        visible
        userId="u1"
        rule={null}
        initialType="income"
        onClose={jest.fn()}
      />
    );
    expect(screen.getByTestId('form-type-income').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true })
    );
    fireEvent.press(screen.getByTestId('form-item-0-category'));
    expect(screen.getByTestId('form-item-0-category-option-salary')).toBeTruthy();
  });
  it('requires_a_description_per_item', async () => {
    renderForm();
    fireEvent.changeText(screen.getByTestId('form-item-0-amount'), '200k');
    await save();
    expect(textOf(screen.getByTestId('form-item-0-error'))).toMatch('Enter a description');
    expect(firebaseService.addRecurringRule).not.toHaveBeenCalled();
  });

  it('requires_an_amount_above_zero_per_item', async () => {
    renderForm();
    fillItem(0, 'Gym', 'abc');
    await save();
    expect(textOf(screen.getByTestId('form-item-0-error'))).toMatch(
      'Enter an amount greater than 0'
    );
  });

  it('one_bad_item_blocks_saving_all', async () => {
    renderForm();
    fillItem(0, 'Rent', '5tr');
    fireEvent.press(screen.getByTestId('form-add-item'));
    fillItem(1, '', '300k');
    await save();
    expect(screen.queryByTestId('form-item-0-error')).toBeNull();
    expect(textOf(screen.getByTestId('form-item-1-error'))).toMatch('Enter a description');
    expect(firebaseService.addRecurringRule).not.toHaveBeenCalled();
  });

  it('reads_short_amounts', () => {
    renderForm();
    fireEvent.changeText(screen.getByTestId('form-item-0-amount'), '5tr');
    expect(textOf(screen.getByTestId('form-item-0-preview'))).toMatch(/5\.000\.000/);
    fireEvent.changeText(screen.getByTestId('form-item-0-amount'), '1.200.000');
    expect(textOf(screen.getByTestId('form-item-0-preview'))).toMatch(/1\.200\.000/);
  });

  it('item_category_is_a_select_list', () => {
    renderForm();
    expect(screen.queryByTestId('form-item-0-category-option-transport')).toBeNull();
    pick('form-item-0-category', 'transport');
    expect(screen.queryByTestId('form-item-0-category-option-transport')).toBeNull();
    expect(screen.getByTestId('form-item-0-category').props.accessibilityLabel).toBe(
      'Select category: Transport'
    );
  });

  it('repeat_and_status_are_select_lists', () => {
    renderForm();
    pick('form-repeat', 'daily');
    expect(screen.getByTestId('form-repeat').props.accessibilityLabel).toBe(
      'Select repeat: Every day'
    );
    pick('form-status', 'disabled');
    expect(screen.getByTestId('form-status').props.accessibilityLabel).toBe(
      'Select status: Disabled'
    );
  });

  it('disabled_status_creates_inactive_rules', async () => {
    renderForm();
    fillItem(0, 'Gym', '200k');
    pick('form-status', 'disabled');
    await save();
    expect(firebaseService.addRecurringRule).toHaveBeenCalledWith(
      expect.objectContaining({ active: false, lastDate: null })
    );
  });
  it('switching_to_income_resets_expense_categories_on_every_item', () => {
    renderForm();
    pick('form-item-0-category', 'transport');
    fireEvent.press(screen.getByTestId('form-type-income'));
    expect(screen.getByTestId('form-item-0-category').props.accessibilityLabel).toBe(
      'Select category: Salary'
    );
  });
  it('add_and_remove_items_updates_save_label', () => {
    renderForm();
    fireEvent.press(screen.getByTestId('form-add-item'));
    fireEvent.press(screen.getByTestId('form-add-item'));
    expect(screen.getByTestId('form-item-2')).toBeTruthy();
    expect(textOf(screen.getByTestId('form-save'))).toMatch('Save 3 items');
    fireEvent.press(screen.getByTestId('form-item-1-remove'));
    expect(screen.queryByTestId('form-item-2')).toBeNull();
    expect(textOf(screen.getByTestId('form-save'))).toMatch('Save 2 items');
  });

  it('save_creates_one_rule_per_item_then_generates_once', async () => {
    const { onClose } = renderForm();
    fillItem(0, ' Rent ', '5tr');
    fireEvent.press(screen.getByTestId('form-add-item'));
    fillItem(1, 'Internet', '300k');
    pick('form-item-1-category', 'utilities');
    fireEvent.press(screen.getByTestId('form-add-item'));
    fillItem(2, 'Gym', '200k');
    pick('form-repeat', 'weekly');
    fireEvent.press(screen.getByTestId('form-begins'));
    fireEvent.press(screen.getByTestId('calendar-day-11'));
    fireEvent.press(screen.getByTestId('calendar-ok'));
    await save();
    const calls = (firebaseService.addRecurringRule as jest.Mock).mock.calls.map((c) => c[0]);
    expect(calls).toHaveLength(3);
    expect(calls[0]).toEqual({
      userId: 'u1',
      frequency: 'weekly',
      active: true,
      anchorDate: d(2026, 12, 11),
      lastDate: null,
      template: { type: 'expense', amount: 5000000, category: 'food', description: 'Rent' },
    });
    expect(calls[1].template).toEqual(
      expect.objectContaining({ description: 'Internet', amount: 300000, category: 'utilities' })
    );
    expect(calls[2].template.description).toBe('Gym');
    expect(generateDueRecurring).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalled();
  });

  it('partial_failure_keeps_only_failed_items', async () => {
    (firebaseService.addRecurringRule as jest.Mock)
      .mockImplementationOnce((r) => Promise.resolve({ ...r, id: 'a', createdAt: new Date() }))
      .mockRejectedValueOnce(new Error('x'));
    const { onClose } = renderForm();
    fillItem(0, 'Rent', '5tr');
    fireEvent.press(screen.getByTestId('form-add-item'));
    fillItem(1, 'Internet', '300k');
    await save();
    expect(onClose).not.toHaveBeenCalled();
    expect(generateDueRecurring).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('form-item-0-description').props.value).toBe('Internet');
    expect(screen.queryByTestId('form-item-1')).toBeNull();
    expect(textOf(screen.getByTestId('form-item-0-error'))).toMatch('Could not save this item');
    expect(textOf(screen.getByTestId('form-error'))).toMatch('1 item could not be saved');
  });

  it('all_failed_does_not_generate', async () => {
    (firebaseService.addRecurringRule as jest.Mock).mockRejectedValueOnce(new Error('x'));
    renderForm();
    fillItem(0, 'Gym', '200k');
    await save();
    expect(generateDueRecurring).not.toHaveBeenCalled();
    expect(textOf(screen.getByTestId('form-item-0-error'))).toMatch('Could not save this item');
  });
});

describe('RecurringFormModal — edit', () => {
  it('fills_the_form_from_the_rule', () => {
    renderForm(rule({ active: false }));
    expect(screen.getByText('Edit recurring')).toBeTruthy();
    expect(screen.getByTestId('form-description').props.value).toBe('Rent');
    expect(screen.getByTestId('form-amount').props.value).toBe('5000000');
    expect(screen.getByTestId('form-category').props.accessibilityLabel).toBe(
      'Select category: Food & Dining'
    );
    expect(screen.getByTestId('form-status').props.accessibilityLabel).toBe(
      'Select status: Disabled'
    );
    expect(screen.queryByTestId('form-toggle-active')).toBeNull();
  });
  it('begins_stays_editable_after_the_first_copy', () => {
    renderForm(rule());
    expect(textOf(screen.getByTestId('form-begins'))).toMatch('01/12/2026');
    expect(textOf(screen.getByTestId('form-begins-hint'))).toMatch(
      'Saved copies are updated to match.'
    );
    fireEvent.press(screen.getByTestId('form-begins'));
    fireEvent.press(screen.getByTestId('calendar-day-5'));
    fireEvent.press(screen.getByTestId('calendar-ok'));
    expect(textOf(screen.getByTestId('form-begins'))).toMatch('05/12/2026');
  });
  it('begins_is_editable_before_the_first_copy', () => {
    renderForm(rule({ lastDate: null, anchorDate: d(2027, 1, 1) }));
    expect(textOf(screen.getByTestId('form-begins'))).toMatch(/01\/01\/2027/);
    expect(screen.queryByTestId('form-begins-hint')).toBeNull();
  });

  it('save_rewrites_every_copy_with_the_new_values', async () => {
    renderForm(rule({ template: { ...rule().template, userText: 'Rent 5tr' } }));
    fireEvent.changeText(screen.getByTestId('form-amount'), '6tr');
    pick('form-category', 'utilities');
    await autosave();
    expect(firebaseService.updateRecurringRule).toHaveBeenCalledWith('rule-1', {
      template: {
        type: 'expense',
        amount: 6000000,
        category: 'utilities',
        description: 'Rent',
        userText: 'Rent 5tr',
      },
      frequency: 'monthly',
      anchorDate: d(2026, 12, 1),
      active: true,
    });
    expect(batchWrites()).toEqual([
      {
        id: 'rule-1_2026-12-01',
        transaction: expect.objectContaining({
          amount: 6000000,
          category: 'utilities',
          recurringId: 'rule-1',
        }),
      },
    ]);
    expect(firebaseService.addRecurringRule).not.toHaveBeenCalled();
    expect(generateDueRecurring).not.toHaveBeenCalled();
  });

  it('moving_begins_later_deletes_the_earlier_copies', async () => {
    (firebaseService.getRecurringCopyIds as jest.Mock).mockResolvedValueOnce(['rule-1_2026-12-01']);
    renderForm(rule());
    fireEvent.press(screen.getByTestId('form-begins'));
    fireEvent.press(screen.getByTestId('calendar-next-month'));
    fireEvent.press(screen.getByTestId('calendar-day-10'));
    fireEvent.press(screen.getByTestId('calendar-ok'));
    await autosave();
    expect(firebaseService.updateRecurringRule).toHaveBeenCalledWith(
      'rule-1',
      expect.objectContaining({ anchorDate: d(2027, 1, 10) })
    );
    expect(firebaseService.setTransactions).not.toHaveBeenCalled();
    expect(firebaseService.deleteTransactions).toHaveBeenCalledWith(['rule-1_2026-12-01']);
    expect(firebaseService.updateRecurringRule).toHaveBeenLastCalledWith('rule-1', {
      lastDate: null,
    });
  });

  it('changing_repeat_rewrites_copies_on_the_new_schedule', async () => {
    (firebaseService.getRecurringCopyIds as jest.Mock).mockResolvedValueOnce([
      'rule-1_2026-11-01',
      'rule-1_2026-12-01',
    ]);
    renderForm(rule({ anchorDate: d(2026, 11, 1), lastDate: d(2026, 12, 1) }));
    pick('form-repeat', 'weekly');
    await autosave();
    const written = batchWrites().map((e) => e.id);
    expect(written).toEqual([
      'rule-1_2026-11-01',
      'rule-1_2026-11-08',
      'rule-1_2026-11-15',
      'rule-1_2026-11-22',
      'rule-1_2026-11-29',
      'rule-1_2026-12-06',
      'rule-1_2026-12-13',
    ]);
    expect(firebaseService.deleteTransactions).toHaveBeenCalledWith(['rule-1_2026-12-01']);
  });
  it('status_disabled_on_save_keeps_copies', async () => {
    renderForm(rule());
    pick('form-status', 'disabled');
    await autosave();
    expect(firebaseService.updateRecurringRule).toHaveBeenCalledWith(
      'rule-1',
      expect.objectContaining({ active: false })
    );
    expect(firebaseService.setTransactions).not.toHaveBeenCalled();
    expect(firebaseService.deleteTransactions).not.toHaveBeenCalled();
  });
  it('status_enabled_on_save_recreates_copies_from_begins', async () => {
    renderForm(rule({ active: false, frequency: 'weekly', lastDate: null }));
    pick('form-status', 'enabled');
    await autosave();
    const written = batchWrites().map((e) => e.id);
    expect(written).toEqual(['rule-1_2026-12-01', 'rule-1_2026-12-08']);
    expect(firebaseService.updateRecurringRule).toHaveBeenLastCalledWith('rule-1', {
      lastDate: d(2026, 12, 8),
    });
  });
  it('delete_needs_a_second_tap', async () => {
    const { onClose } = renderForm(rule());
    await act(async () => {
      fireEvent.press(screen.getByTestId('form-delete'));
    });
    expect(firebaseService.deleteRecurringRule).not.toHaveBeenCalled();
    expect(textOf(screen.getByTestId('form-delete'))).toMatch('Tap again to delete');
    await act(async () => {
      fireEvent.press(screen.getByTestId('form-delete'));
    });
    await waitFor(() => expect(firebaseService.deleteRecurringRule).toHaveBeenCalledWith('rule-1'));
    expect(firebaseService.getRecurringCopyIds).toHaveBeenCalledWith('u1', 'rule-1');
    expect(onClose).toHaveBeenCalled();
  });
});
