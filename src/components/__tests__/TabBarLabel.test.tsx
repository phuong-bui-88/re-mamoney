import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import TabBarLabel from '@components/TabBarLabel';

describe('TabBarLabel', () => {
  it('shows the label in the given tint color', () => {
    render(<TabBarLabel label="Transactions" focused={false} color="#999" />);

    expect(StyleSheet.flatten(screen.getByText('Transactions').props.style).color).toBe('#999');
  });

  it('shows the underline under the active tab', () => {
    render(<TabBarLabel label="Transactions" focused color="#00BFA5" />);

    expect(screen.getByTestId('tab-underline')).toBeTruthy();
  });

  it('hides the underline on inactive tabs', () => {
    render(<TabBarLabel label="Dashboard" focused={false} color="#999" />);

    expect(screen.queryByTestId('tab-underline')).toBeNull();
  });
});
