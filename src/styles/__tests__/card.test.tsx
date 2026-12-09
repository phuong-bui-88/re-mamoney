import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { cardStyles } from '@styles/index';
import MonthCalendar from '@components/MonthCalendar';
import StatisticsCard from '@components/StatisticsCard';

const rootStyle = (
  tree: ReturnType<ReturnType<typeof render>['toJSON']>
): Record<string, unknown> =>
  StyleSheet.flatten(
    (tree as unknown as { props: { style: unknown } }).props.style as never
  ) as Record<string, unknown>;

describe('cardStyles', () => {
  it('defines the shared rounded card', () => {
    expect(StyleSheet.flatten(cardStyles.card).borderRadius).toBe(24);
  });

  it.each([
    [
      'MonthCalendar',
      <MonthCalendar
        key="m"
        month={6}
        year={2026}
        transactions={[]}
        onMonthChange={jest.fn()}
        onYearChange={jest.fn()}
        selectedDay={null}
        onDayPress={jest.fn()}
      />,
    ],
    ['StatisticsCard', <StatisticsCard key="s" netChange={0} expense={0} income={0} />],
  ])('%s uses the shared card style', (_name, element) => {
    const { toJSON } = render(element);
    const style = rootStyle(toJSON());
    const card = StyleSheet.flatten(cardStyles.card);

    expect(style.borderRadius).toBe(card.borderRadius);
    expect(style.shadowRadius).toBe(card.shadowRadius);
  });
});
