import React from 'react';
import { render, act } from '@testing-library/react-native';
import HomeScreen from '@screens/HomeScreen';
import { useAuthStore } from '@store/index';
import firebaseService from '@services/firebase';

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate, getParent: () => ({ navigate: jest.fn() }) }),
}));

jest.mock('@components/index', () => ({
  CategoryChart: jest.fn(() => null),
  StatisticsCard: jest.fn(() => null),
  FloatingActionButton: jest.fn(() => null),
  MonthlyChart: jest.fn(() => null),
  MonthlyLineChart: jest.fn(() => null),
  ScreenBackground: jest.fn(() => null),
  ScreenHeader: jest.fn(({ title, testID }: { title: string; testID: string }) => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { Text } = require('react-native');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const React = require('react');
    return React.createElement(Text, { testID }, title);
  }),
}));

const mocks = jest.requireMock('@components/index');
const lastProps = (name: string) => {
  const calls = mocks[name].mock.calls;
  return calls[calls.length - 1][0];
};
const renderCount = (name: string): number => mocks[name].mock.calls.length;

beforeEach(() => {
  jest.clearAllMocks();
  (firebaseService.subscribeToTransactions as jest.Mock).mockReturnValue(jest.fn());
  useAuthStore.setState({
    selectedUser: { id: 'u', email: 'a@b.c', createdAt: new Date(), updatedAt: new Date() },
  });
});

describe('HomeScreen chart mode', () => {
  it('shows the bar chart by default with the toggle and year controls inside it', () => {
    render(<HomeScreen />);
    expect(renderCount('MonthlyChart')).toBeGreaterThan(0);
    expect(renderCount('MonthlyLineChart')).toBe(0);
    expect(lastProps('MonthlyChart').chartMode).toBe('bar');
    expect(typeof lastProps('MonthlyChart').onChartModeToggle).toBe('function');
  });

  it('hides the bar chart and shows the line chart after toggling', () => {
    render(<HomeScreen />);
    const toggle = lastProps('MonthlyChart').onChartModeToggle;
    mocks.MonthlyChart.mockClear();
    act(() => {
      toggle();
    });
    expect(lastProps('MonthlyLineChart').chartMode).toBe('line');
    expect(renderCount('MonthlyLineChart')).toBeGreaterThan(0);
    expect(renderCount('MonthlyChart')).toBe(0);
  });

  it('goes back to the bar chart on a second toggle', () => {
    render(<HomeScreen />);
    const toggleToLine = lastProps('MonthlyChart').onChartModeToggle;
    act(() => {
      toggleToLine();
    });
    const toggleToBar = lastProps('MonthlyLineChart').onChartModeToggle;
    mocks.MonthlyLineChart.mockClear();
    mocks.MonthlyChart.mockClear();
    act(() => {
      toggleToBar();
    });
    expect(lastProps('MonthlyChart').chartMode).toBe('bar');
    expect(renderCount('MonthlyChart')).toBeGreaterThan(0);
    expect(renderCount('MonthlyLineChart')).toBe(0);
  });

  it('passes the month-select handler to the line chart', () => {
    render(<HomeScreen />);
    act(() => {
      lastProps('MonthlyChart').onChartModeToggle();
    });
    expect(typeof lastProps('MonthlyLineChart').onMonthSelect).toBe('function');
    expect(typeof lastProps('MonthlyLineChart').onChartModeToggle).toBe('function');
  });

  it('active_month_tap_navigates_to_transactions', () => {
    render(<HomeScreen />);
    act(() => {
      lastProps('MonthlyChart').onActiveMonthPress(4);
    });
    expect(mockNavigate).toHaveBeenCalledWith('Transactions');

    mockNavigate.mockClear();
    const toggle = lastProps('MonthlyChart').onChartModeToggle;
    act(() => {
      toggle();
    });
    act(() => {
      lastProps('MonthlyLineChart').onActiveMonthPress(4);
    });
    expect(mockNavigate).toHaveBeenCalledWith('Transactions');
  });
});

describe('HomeScreen h1 style', () => {
  it('renders its own Dashboard header', () => {
    render(<HomeScreen />);

    expect(lastProps('ScreenHeader')).toEqual(
      expect.objectContaining({ title: 'Dashboard', testID: 'dashboard-header' })
    );
  });

  it('renders the mint wave background', () => {
    render(<HomeScreen />);

    expect(renderCount('ScreenBackground')).toBeGreaterThan(0);
  });

  it('puts the header first inside the scroll, before the chart card', () => {
    const { getByTestId, toJSON } = render(<HomeScreen />);
    const tree = JSON.stringify(toJSON());

    expect(getByTestId('dashboard-header')).toBeTruthy();
    expect(getByTestId('dashboard-scroll')).toBeTruthy();
    expect(tree.indexOf('dashboard-header')).toBeGreaterThan(tree.indexOf('dashboard-scroll'));
    expect(mocks.ScreenHeader.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.MonthlyChart.mock.invocationCallOrder[0]
    );
  });
});
