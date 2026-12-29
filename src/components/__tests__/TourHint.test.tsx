import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import TourHint from '@components/TourHint';
import { useTransactionStore } from '@store/index';
import { useTourStore } from '@store/tourStore';
import { markTourSeen } from '@utils/tour';

jest.mock('@utils/tour', () => ({
  ...jest.requireActual('@utils/tour'),
  markTourSeen: jest.fn(() => Promise.resolve()),
}));

beforeEach(() => {
  jest.clearAllMocks();
  useTourStore.setState({
    active: true,
    tour: 'transactions',
    step: 0,
    userId: 'u1',
    targetId: null,
    dayOpen: true,
  });
});

describe('TourHint', () => {
  it('shows the step and text when the current step belongs to its place', () => {
    render(<TourHint where="day-modal" />);
    expect(screen.getByTestId('tour-hint-step').props.children).toBe(
      'MANAGE TRANSACTIONS · STEP 1 / 6'
    );
    expect(screen.getByTestId('tour-hint-text').props.children).toBe(
      'Create: tap Add to open the Add Transaction screen.'
    );
  });

  it('shows the step on the Add screen place', () => {
    useTourStore.setState({ step: 1 });
    render(<TourHint where="add" />);
    expect(screen.getByTestId('tour-hint-step').props.children).toBe(
      'MANAGE TRANSACTIONS · STEP 2 / 6'
    );
    expect(screen.getByTestId('tour-hint-text').props.children).toBe(
      'Type what you spent or earned, the way you would say it, then tap Send.'
    );
  });

  it('renders nothing for another place', () => {
    render(<TourHint where="edit" />);
    expect(screen.queryByTestId('tour-hint-bubble')).toBeNull();
  });

  it('renders nothing when the tour is not active or is the basics tour', () => {
    useTourStore.setState({ active: false });
    const { rerender } = render(<TourHint where="day-modal" />);
    expect(screen.queryByTestId('tour-hint-bubble')).toBeNull();
    act(() => useTourStore.setState({ active: true, tour: 'basics', step: 0 }));
    rerender(<TourHint where="day-modal" />);
    expect(screen.queryByTestId('tour-hint-bubble')).toBeNull();
  });

  it('Skip ends the tour and marks it seen', async () => {
    render(<TourHint where="day-modal" />);
    await act(async () => {
      fireEvent.press(screen.getByTestId('tour-hint-skip'));
    });
    expect(useTourStore.getState().active).toBe(false);
    expect(markTourSeen).toHaveBeenCalledWith('u1');
  });

  it("the delete fallback deletes the user's transaction and moves on", async () => {
    const deleteTransaction = jest.fn().mockResolvedValue(undefined);
    useTransactionStore.setState({ deleteTransaction } as never);
    useTourStore.setState({ step: 4, targetId: 'mine' });
    render(<TourHint where="day-modal" />);
    await act(async () => {
      fireEvent.press(screen.getByTestId('tour-delete-fallback'));
    });
    expect(deleteTransaction).toHaveBeenCalledWith('mine');
    expect(useTourStore.getState().step).toBe(5);
  });

  it('only the Delete step offers the fallback', () => {
    useTourStore.setState({ step: 2, targetId: 'mine' });
    render(<TourHint where="day-modal" />);
    expect(screen.queryByTestId('tour-delete-fallback')).toBeNull();
  });
});
