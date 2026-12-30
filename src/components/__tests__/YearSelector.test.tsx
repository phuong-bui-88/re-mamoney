import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import YearSelector from '@components/YearSelector';

describe('YearSelector', () => {
  it('shows the current year and opens the picker on press', () => {
    render(<YearSelector year={2026} onYearChange={jest.fn()} />);

    expect(screen.getByText('2026')).toBeTruthy();
    fireEvent.press(screen.getByTestId('year-selector'));
    expect(screen.getByText('Select Year')).toBeTruthy();
  });

  it('calls onYearChange with the picked year and closes', () => {
    const onYearChange = jest.fn();
    render(<YearSelector year={2026} onYearChange={onYearChange} />);

    fireEvent.press(screen.getByTestId('year-selector'));
    fireEvent.press(screen.getByTestId('year-selector-2025'));

    expect(onYearChange).toHaveBeenCalledWith(2025);
    expect(screen.queryByText('Select Year')).toBeNull();
  });
});
