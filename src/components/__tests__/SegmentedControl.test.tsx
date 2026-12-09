import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import SegmentedControl from '@components/SegmentedControl';

describe('SegmentedControl', () => {
  it('renders an icon before each label when icons are given', () => {
    render(
      <SegmentedControl
        segments={['Expense', 'Income']}
        icons={['card-outline', 'trending-up']}
        selected={0}
        onSelect={jest.fn()}
      />
    );

    expect(screen.getAllByTestId(/^segment-icon-/)).toHaveLength(2);
  });

  it('renders no icons when icons are not given', () => {
    render(<SegmentedControl segments={['A', 'B']} selected={0} onSelect={jest.fn()} />);

    expect(screen.queryAllByTestId(/^segment-icon-/)).toHaveLength(0);
  });

  it('still calls onSelect with the pressed index', () => {
    const onSelect = jest.fn();
    render(
      <SegmentedControl
        segments={['Expense', 'Income']}
        icons={['card-outline', 'trending-up']}
        selected={0}
        onSelect={onSelect}
      />
    );

    fireEvent.press(screen.getByText('Income'));

    expect(onSelect).toHaveBeenCalledWith(1);
  });
});
