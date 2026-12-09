import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import TourCard from '@components/TourCard';
import { useTourStore } from '@store/tourStore';
import { markTourSeen, TOUR_STEPS } from '@utils/tour';

jest.mock('@react-navigation/native', () => {
  const mockNavigate = jest.fn();
  return { useNavigation: () => ({ navigate: mockNavigate }), __mockNavigate: mockNavigate };
});

jest.mock('@utils/tour', () => ({
  ...jest.requireActual('@utils/tour'),
  markTourSeen: jest.fn(() => Promise.resolve()),
}));

const mockNavigate = (jest.requireMock('@react-navigation/native') as { __mockNavigate: jest.Mock })
  .__mockNavigate;

beforeEach(() => {
  jest.clearAllMocks();
  useTourStore.setState({ active: true, step: 0, userId: 'u1', everyLogin: false });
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

  it('the last step shows Done, which finishes and marks the tour seen', async () => {
    useTourStore.setState({ step: TOUR_STEPS.length - 1 });
    render(<TourCard />);
    expect(screen.getByText('Done')).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByTestId('tour-next'));
    });
    expect(useTourStore.getState().active).toBe(false);
    expect(markTourSeen).toHaveBeenCalledWith('u1');
    expect(screen.queryByTestId('tour-card')).toBeNull();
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
