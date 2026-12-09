import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import TourCard from '@components/TourCard';
import { useTourStore } from '@store/tourStore';
import { markTourSeen, TOUR_STEPS, TRANSACTION_TOUR_STEPS } from '@utils/tour';

jest.mock('@react-navigation/native', () => {
  const mockNavigate = jest.fn();
  // Stable like the real hook, so effects that depend on it don't re-run on every render.
  const mockNavigation = { navigate: mockNavigate };
  return { useNavigation: () => mockNavigation, __mockNavigate: mockNavigate };
});

jest.mock('@utils/tour', () => ({
  ...jest.requireActual('@utils/tour'),
  markTourSeen: jest.fn(() => Promise.resolve()),
}));

const mockNavigate = (jest.requireMock('@react-navigation/native') as { __mockNavigate: jest.Mock })
  .__mockNavigate;

beforeEach(() => {
  jest.clearAllMocks();
  useTourStore.setState({
    active: true,
    tour: 'basics',
    step: 0,
    userId: 'u1',
    everyLogin: false,
    targetId: null,
    dayOpen: false,
  });
});

describe('TourCard', () => {
  it('renders nothing when the tour is not active', () => {
    useTourStore.setState({ active: false });
    render(<TourCard />);
    expect(screen.queryByTestId('tour-card')).toBeNull();
  });

  it('shows STEP 1 / 4 with the first step text and opens the Dashboard tab', () => {
    render(<TourCard />);
    expect(screen.getByTestId('tour-step-label').props.children).toBe('STEP 1 / 4');
    expect(screen.getByText(TOUR_STEPS[0].text)).toBeTruthy();
    expect(mockNavigate).toHaveBeenCalledWith('Main', { screen: 'Dashboard' });
  });

  it('hides Back on the first step', () => {
    render(<TourCard />);
    expect(screen.queryByTestId('tour-back')).toBeNull();
  });

  it('Need a hint? shows and hides the hint', () => {
    render(<TourCard />);
    expect(screen.queryByTestId('tour-hint')).toBeNull();
    fireEvent.press(screen.getByTestId('tour-hint-toggle'));
    expect(screen.getByTestId('tour-hint').props.children).toBe(TOUR_STEPS[0].hint);
    fireEvent.press(screen.getByTestId('tour-hint-toggle'));
    expect(screen.queryByTestId('tour-hint')).toBeNull();
  });

  it('Next moves to the next step and opens its tab', () => {
    useTourStore.setState({ step: 1 });
    render(<TourCard />);
    fireEvent.press(screen.getByTestId('tour-next'));
    expect(screen.getByTestId('tour-step-label').props.children).toBe('STEP 3 / 4');
    expect(mockNavigate).toHaveBeenLastCalledWith('Main', { screen: 'Transactions' });
  });

  it('Back returns to the previous step', () => {
    useTourStore.setState({ step: 2 });
    render(<TourCard />);
    fireEvent.press(screen.getByTestId('tour-back'));
    expect(screen.getByTestId('tour-step-label').props.children).toBe('STEP 2 / 4');
  });

  it('Done on the last basics step starts the Manage transactions tour', async () => {
    useTourStore.setState({ step: TOUR_STEPS.length - 1 });
    render(<TourCard />);
    expect(screen.queryByTestId('tour-title')).toBeNull();
    expect(screen.getByText('Done')).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByTestId('tour-next'));
    });
    expect(screen.getByTestId('tour-title').props.children).toBe('MANAGE TRANSACTIONS');
    expect(screen.getByTestId('tour-step-label').props.children).toBe('STEP 1 / 6');
    expect(screen.getByTestId('tour-text').props.children).toBe(
      TRANSACTION_TOUR_STEPS[0].closedText
    );
    expect(screen.queryByTestId('tour-back')).toBeNull();
    expect(mockNavigate).toHaveBeenLastCalledWith('Main', { screen: 'Transactions' });
    expect(markTourSeen).not.toHaveBeenCalled();
  });

  it('hands-on steps sit at the bottom with no dim and no Next, waiting for the user', () => {
    useTourStore.setState({ tour: 'transactions', step: 0 });
    render(<TourCard />);
    expect(screen.getByTestId('tour-text').props.children).toBe(
      'Create: tap any day on the calendar.'
    );
    expect(screen.queryByTestId('tour-dim')).toBeNull();
    expect(screen.queryByTestId('tour-next')).toBeNull();
    expect(screen.queryByTestId('tour-back')).toBeNull();
    expect(screen.getByTestId('tour-waiting')).toBeTruthy();
    expect(screen.getByTestId('tour-card').props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ position: 'absolute' })])
    );
  });

  it('hides while a day window is open, because the hint is drawn inside it', () => {
    useTourStore.setState({ tour: 'transactions', step: 0, dayOpen: true });
    render(<TourCard />);
    expect(screen.queryByTestId('tour-card')).toBeNull();
  });

  it('hides during the Edit step (drawn on the Edit screen)', () => {
    useTourStore.setState({ tour: 'transactions', step: 3 });
    render(<TourCard />);
    expect(screen.queryByTestId('tour-card')).toBeNull();
  });

  it('asks to open the same day again on the Update and Delete steps', () => {
    useTourStore.setState({ tour: 'transactions', step: 2 });
    const { rerender } = render(<TourCard />);
    expect(screen.getByTestId('tour-text').props.children).toBe(
      'Update: tap the same day again to see your transaction.'
    );
    act(() => useTourStore.setState({ step: 4 }));
    rerender(<TourCard />);
    expect(screen.getByTestId('tour-text').props.children).toBe('Delete: tap the same day again.');
  });

  it('does not navigate again when a hands-on step changes on the same tab', () => {
    useTourStore.setState({ tour: 'transactions', step: 2 });
    render(<TourCard />);
    const calls = mockNavigate.mock.calls.length;
    act(() => useTourStore.setState({ step: 3 }));
    act(() => useTourStore.setState({ step: 4 }));
    expect(mockNavigate.mock.calls.length).toBe(calls);
  });

  it('the last hands-on step says All set and shows Done', () => {
    useTourStore.setState({ tour: 'transactions', step: TRANSACTION_TOUR_STEPS.length - 1 });
    render(<TourCard />);
    expect(screen.getByTestId('tour-text').props.children).toMatch(/^All set!/);
    expect(screen.getByText('Done')).toBeTruthy();
    expect(screen.queryByTestId('tour-back')).toBeNull();
  });

  it('the basics tour keeps its dim layer at the top', () => {
    render(<TourCard />);
    expect(screen.getByTestId('tour-dim')).toBeTruthy();
    expect(screen.getByTestId('tour-next')).toBeTruthy();
  });

  it('Done on the last transactions step finishes and marks the tour seen', async () => {
    useTourStore.setState({ tour: 'transactions', step: TRANSACTION_TOUR_STEPS.length - 1 });
    render(<TourCard />);
    await act(async () => {
      fireEvent.press(screen.getByTestId('tour-next'));
    });
    expect(useTourStore.getState().active).toBe(false);
    expect(markTourSeen).toHaveBeenCalledWith('u1');
    expect(screen.queryByTestId('tour-card')).toBeNull();
  });

  it('the hint closes when the tour changes', async () => {
    useTourStore.setState({ step: TOUR_STEPS.length - 1 });
    render(<TourCard />);
    fireEvent.press(screen.getByTestId('tour-hint-toggle'));
    await act(async () => {
      fireEvent.press(screen.getByTestId('tour-next'));
    });
    expect(screen.queryByTestId('tour-hint')).toBeNull();
  });

  it('Skip finishes the tour from any step', async () => {
    useTourStore.setState({ step: 1 });
    render(<TourCard />);
    await act(async () => {
      fireEvent.press(screen.getByTestId('tour-skip'));
    });
    expect(useTourStore.getState().active).toBe(false);
    expect(markTourSeen).toHaveBeenCalledWith('u1');
  });

  it('the hint closes when the step changes', () => {
    render(<TourCard />);
    fireEvent.press(screen.getByTestId('tour-hint-toggle'));
    fireEvent.press(screen.getByTestId('tour-next'));
    expect(screen.queryByTestId('tour-hint')).toBeNull();
  });
});
