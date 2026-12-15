import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import DatePickerModal from '@components/DatePickerModal';

const renderPicker = (value: Date, visible = true) => {
  const onConfirm = jest.fn();
  const onClose = jest.fn();
  const utils = render(
    <DatePickerModal visible={visible} value={value} onConfirm={onConfirm} onClose={onClose} />
  );
  return { ...utils, onConfirm, onClose };
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 11, 14, 10, 0));
});

afterEach(() => {
  jest.useRealTimers();
});

describe('DatePickerModal', () => {
  it('opens_on_the_month_of_value_with_default_title', () => {
    renderPicker(new Date(2026, 6, 1));
    expect(screen.getByText('Select Date')).toBeTruthy();
    expect(screen.getByText('July 2026')).toBeTruthy();
    expect(screen.getByTestId('calendar-day-1').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true })
    );
  });

  it('shows_a_custom_title', () => {
    render(
      <DatePickerModal
        visible
        value={new Date()}
        title="Repeat begins"
        onConfirm={jest.fn()}
        onClose={jest.fn()}
      />
    );
    expect(screen.getByText('Repeat begins')).toBeTruthy();
  });

  it('next_and_prev_cross_year_boundaries', () => {
    renderPicker(new Date(2026, 11, 14));
    fireEvent.press(screen.getByTestId('calendar-next-month'));
    expect(screen.getByText('January 2027')).toBeTruthy();
    fireEvent.press(screen.getByTestId('calendar-prev-month'));
    fireEvent.press(screen.getByTestId('calendar-prev-month'));
    expect(screen.getByText('November 2026')).toBeTruthy();
  });

  it('picked_day_is_confirmed_with_ok', () => {
    const { onConfirm, onClose } = renderPicker(new Date(2026, 11, 14));
    fireEvent.press(screen.getByTestId('calendar-next-month'));
    fireEvent.press(screen.getByTestId('calendar-day-3'));
    fireEvent.press(screen.getByTestId('calendar-ok'));
    expect(onConfirm).toHaveBeenCalledWith(new Date(2027, 0, 3));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('cancel_closes_without_confirming', () => {
    const { onConfirm, onClose } = renderPicker(new Date(2026, 11, 14));
    fireEvent.press(screen.getByTestId('calendar-day-3'));
    fireEvent.press(screen.getByTestId('calendar-cancel'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('today_jumps_back_to_today', () => {
    const { onConfirm } = renderPicker(new Date(2025, 2, 10));
    fireEvent.press(screen.getByTestId('calendar-today'));
    expect(screen.getByText('December 2026')).toBeTruthy();
    fireEvent.press(screen.getByTestId('calendar-ok'));
    expect(onConfirm).toHaveBeenCalledWith(new Date(2026, 11, 14));
  });

  it('reopening_discards_a_cancelled_pick', () => {
    const { rerender, onConfirm } = renderPicker(new Date(2026, 11, 14));
    fireEvent.press(screen.getByTestId('calendar-day-3'));
    const props = { value: new Date(2026, 11, 14), onConfirm, onClose: jest.fn() };
    rerender(<DatePickerModal visible={false} {...props} />);
    rerender(<DatePickerModal visible {...props} />);
    fireEvent.press(screen.getByTestId('calendar-ok'));
    expect(onConfirm).toHaveBeenCalledWith(new Date(2026, 11, 14));
  });

  it('invalid_value_falls_back_to_today', () => {
    renderPicker(new Date('not a date'));
    expect(screen.getByText('December 2026')).toBeTruthy();
  });
});
