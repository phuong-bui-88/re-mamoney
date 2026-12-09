import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import NetTotalCard from '@components/NetTotalCard';
import { C } from '@theme/index';

jest.mock('react-native-svg', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { View } = require('react-native');
  const Passthrough = ({ children }: { children?: React.ReactNode }): React.ReactElement =>
    React.createElement(View, null, children);
  return {
    __esModule: true,
    default: Passthrough,
    Defs: Passthrough,
    LinearGradient: Passthrough,
    Stop: ({ offset, stopColor }: { offset: string; stopColor: string }): React.ReactElement =>
      React.createElement(View, { testID: `net-total-stop-${offset}`, stopColor }),
    Rect: (): null => null,
  };
});

const flat = (testID: string): Record<string, unknown> =>
  StyleSheet.flatten(screen.getByTestId(testID).props.style) as Record<string, unknown>;

const amountText = (): string => {
  const children = screen.getByTestId('net-total-amount').props.children;
  return Array.isArray(children) ? children.join('') : String(children);
};

describe('NetTotalCard', () => {
  it('fades from a white card to pink for a net expense', () => {
    render(<NetTotalCard amount={-207000} />);

    expect(flat('net-total-card').backgroundColor).toBe(C.cardBg);
    expect(screen.getByTestId('net-total-gradient')).toBeTruthy();
    expect(screen.getByTestId('net-total-stop-0').props.stopColor).toBe(C.cardBg);
    expect(screen.getByTestId('net-total-stop-1').props.stopColor).toBe(C.expenseLight);
  });

  it('fades to green for a net income', () => {
    render(<NetTotalCard amount={50000} />);

    expect(screen.getByTestId('net-total-stop-1').props.stopColor).toBe(C.incomeLight);
  });

  it('shows a net expense in bold rose red, sized to fit beside the label', () => {
    render(<NetTotalCard amount={-207000} />);

    expect(flat('net-total-amount').color).toBe(C.expenseStrong);
    expect(flat('net-total-amount').fontSize).toBe(22);
  });

  it('shows a net income in green with a plus sign', () => {
    render(<NetTotalCard amount={50000} />);

    expect(flat('net-total-amount').color).toBe(C.green);
    expect(amountText().startsWith('+')).toBe(true);
  });

  it('does not show any "Net total" text', () => {
    render(<NetTotalCard amount={-680000} />);

    expect(screen.queryByText(/Net total/)).toBeNull();
  });

  it('shows exactly one currency symbol', () => {
    render(<NetTotalCard amount={-207000} />);

    expect(amountText().match(/₫/g)).toHaveLength(1);
  });
});
