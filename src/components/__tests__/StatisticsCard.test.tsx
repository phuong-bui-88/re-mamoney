import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import StatisticsCard from '@components/StatisticsCard';

describe('StatisticsCard', () => {
  it('draws thick (8px) progress bars for expense and income', () => {
    render(<StatisticsCard netChange={-207000} expense={207000} income={0} />);

    for (const id of ['progress-track-expense', 'progress-track-income']) {
      expect(StyleSheet.flatten(screen.getByTestId(id).props.style).height).toBe(8);
    }
  });

  it('still shows the absolute net change', () => {
    render(<StatisticsCard netChange={-207000} expense={207000} income={0} />);

    expect(screen.getAllByText('207.000 ₫').length).toBeGreaterThan(0);
  });
});
