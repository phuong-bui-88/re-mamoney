import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import SelectField from '@components/SelectField';

const OPTIONS = [
  { value: 'daily', label: 'Every day', icon: 'repeat-outline' },
  { value: 'weekly', label: 'Every week', icon: 'repeat-outline' },
  { value: 'monthly', label: 'Every month', icon: 'repeat-outline', color: '#123456' },
];

const renderField = (props: Partial<React.ComponentProps<typeof SelectField>> = {}) => {
  const onChange = jest.fn();
  render(
    <SelectField
      testID="sel"
      title="Select repeat"
      value="monthly"
      options={OPTIONS}
      onChange={onChange}
      {...props}
    />
  );
  return { onChange };
};

describe('SelectField', () => {
  it('shows_the_current_choice_and_keeps_the_list_closed', () => {
    renderField();
    expect(screen.getByText('Every month')).toBeTruthy();
    expect(screen.getByTestId('sel').props.accessibilityLabel).toBe('Select repeat: Every month');
    expect(screen.queryByText('Every day')).toBeNull();
  });

  it('tap_opens_the_list_with_title_and_selected_row', () => {
    renderField();
    fireEvent.press(screen.getByTestId('sel'));
    expect(screen.getByText('Select repeat')).toBeTruthy();
    expect(screen.getByTestId('sel-option-monthly').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true })
    );
    expect(screen.getByTestId('sel-option-daily').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false })
    );
  });

  it('picking_an_option_reports_it_and_closes', () => {
    const { onChange } = renderField();
    fireEvent.press(screen.getByTestId('sel'));
    fireEvent.press(screen.getByTestId('sel-option-weekly'));
    expect(onChange).toHaveBeenCalledWith('weekly');
    expect(screen.queryByTestId('sel-list')).toBeNull();
  });

  it('tapping_outside_closes_without_change', () => {
    const { onChange } = renderField();
    fireEvent.press(screen.getByTestId('sel'));
    fireEvent.press(screen.getByTestId('sel-overlay'));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByTestId('sel-list')).toBeNull();
  });

  it('compact_trigger_hides_the_label', () => {
    renderField({ compact: true });
    expect(screen.queryByText('Every month')).toBeNull();
    expect(screen.getByTestId('sel').props.accessibilityLabel).toBe('Select repeat: Every month');
  });

  it('unknown_value_falls_back_to_the_first_option', () => {
    renderField({ value: 'yearly' });
    expect(screen.getByText('Every day')).toBeTruthy();
  });
});
