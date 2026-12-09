import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen, fireEvent } from '@testing-library/react-native';
import SettingsScreen from '@screens/SettingsScreen';
import { useAuthStore } from '@store/index';
import { useTourStore } from '@store/tourStore';

jest.mock('@react-navigation/native', () => {
  const mockNavigate = jest.fn();
  return {
    useNavigation: () => ({
      navigate: mockNavigate,
      getParent: () => ({ navigate: mockNavigate }),
    }),
    __mockNavigate: mockNavigate,
  };
});

const mockNavigate = (jest.requireMock('@react-navigation/native') as { __mockNavigate: jest.Mock })
  .__mockNavigate;

jest.mock('@services/deviceUsers', () => ({
  removeDeviceUser: jest.fn(),
  saveDeviceUser: jest.fn(),
  getDeviceUsers: jest.fn(() => Promise.resolve([])),
  subscribeToDeviceUsers: jest.fn(() => jest.fn()),
}));

const currentDate = new Date();
const userA = { id: 'uid-a', email: 'a@gmail.com', createdAt: currentDate, updatedAt: currentDate };

const savedAccounts = [
  { deviceId: 'd1', userId: 'uid-a', email: 'a@gmail.com', loggedInAt: currentDate },
  { deviceId: 'd1', userId: 'uid-b', email: 'b@gmail.com', loggedInAt: currentDate },
  { deviceId: 'd1', userId: 'uid-c', email: 'c@gmail.com', loggedInAt: currentDate },
];

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({
    user: userA,
    selectedUser: userA,
    savedAccounts,
    isLoading: false,
    error: null,
  });
});

describe('SettingsScreen – device accounts', () => {
  it('renders saved accounts', () => {
    render(<SettingsScreen />);

    expect(screen.getByText(/b@gmail.com/)).toBeTruthy();
    expect(screen.getByText(/c@gmail.com/)).toBeTruthy();
    expect(screen.getAllByText(/a@gmail.com/)).toHaveLength(2);
  });

  it('does not show a Current label for the current account', () => {
    render(<SettingsScreen />);

    expect(screen.queryByText('Current')).toBeNull();
    expect(screen.queryByText(/⬤/)).toBeNull();
    expect(screen.queryByText(/○/)).toBeNull();
  });

  it('renders non-current accounts without dot', () => {
    render(<SettingsScreen />);

    expect(screen.queryByText(/○/)).toBeNull();
  });

  it('calls switchToAccount when Switch button is tapped', () => {
    const switchToAccount = jest.spyOn(useAuthStore.getState(), 'switchToAccount');
    render(<SettingsScreen />);

    const switchButtons = screen.getAllByText('Switch');
    expect(switchButtons).toHaveLength(2);

    fireEvent.press(switchButtons[0]);

    expect(switchToAccount).toHaveBeenCalledTimes(1);
    expect(switchToAccount).toHaveBeenCalledWith(savedAccounts[1]);
  });

  it('does not show Switch or X for the current account', () => {
    render(<SettingsScreen />);

    expect(screen.queryAllByText('Switch')).toHaveLength(2);
    expect(screen.queryAllByText('X')).toHaveLength(0);
  });

  it('hides the device accounts section when savedAccounts is empty', () => {
    useAuthStore.setState({ savedAccounts: [] });
    render(<SettingsScreen />);

    expect(screen.queryByText('Accounts on this device')).toBeNull();
  });

  it('renders Sign Out button', () => {
    render(<SettingsScreen />);

    expect(screen.getByText('Sign Out')).toBeTruthy();
  });
});

describe('SettingsScreen – quick actions', () => {
  it('renders the Add Transaction quick action', () => {
    render(<SettingsScreen />);

    expect(screen.getByText('Add Transaction')).toBeTruthy();
  });

  it('navigates to AddTransaction when Add Transaction is tapped', () => {
    render(<SettingsScreen />);

    fireEvent.press(screen.getByText('Add Transaction'));

    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith('AddTransaction');
  });
});

describe('SettingsScreen h1 style', () => {
  it('renders its own Settings header', () => {
    render(<SettingsScreen />);

    expect(screen.getByTestId('settings-header')).toBeTruthy();
  });

  it('sign out still calls signOut', () => {
    const signOut = jest.fn();
    useAuthStore.setState({ signOut });
    render(<SettingsScreen />);

    fireEvent.press(screen.getByText('Sign Out'));

    expect(signOut).toHaveBeenCalled();
  });

  it('sign out is a rounded button inside the page margins, not edge to edge', () => {
    render(<SettingsScreen />);

    const style = StyleSheet.flatten(screen.getByTestId('sign-out-button').props.style);
    expect(style.borderRadius).toBeGreaterThanOrEqual(16);
    expect(style.marginHorizontal).toBe(16);
  });

  it('add transaction quick action still navigates', () => {
    render(<SettingsScreen />);

    fireEvent.press(screen.getByText('Add Transaction'));

    expect(mockNavigate).toHaveBeenCalledWith('AddTransaction');
  });
});

describe('SettingsScreen – guided tour', () => {
  beforeEach(() => {
    useTourStore.setState({
      active: false,
      tour: 'basics',
      step: 0,
      userId: null,
      everyLogin: false,
    });
  });

  it('shows the every-login switch off by default', () => {
    render(<SettingsScreen />);

    expect(screen.getByText('Show tour on every login')).toBeTruthy();
    expect(screen.getByTestId('tour-every-login-switch').props.value).toBe(false);
  });

  it('turning the switch on calls setEveryLogin(true)', () => {
    const setEveryLogin = jest.fn();
    useTourStore.setState({ setEveryLogin });
    render(<SettingsScreen />);

    fireEvent(screen.getByTestId('tour-every-login-switch'), 'valueChange', true);

    expect(setEveryLogin).toHaveBeenCalledWith(true);
  });

  it('reflects a saved every-login setting', () => {
    useTourStore.setState({ everyLogin: true });
    render(<SettingsScreen />);

    expect(screen.getByTestId('tour-every-login-switch').props.value).toBe(true);
  });

  it('Replay tour now starts the tour for the signed-in user', () => {
    render(<SettingsScreen />);

    fireEvent.press(screen.getByTestId('tour-replay'));

    expect(useTourStore.getState()).toMatchObject({
      active: true,
      tour: 'basics',
      step: 0,
      userId: 'uid-a',
    });
  });

  it('Replay transactions guide starts only the Manage transactions tour', () => {
    render(<SettingsScreen />);

    fireEvent.press(screen.getByTestId('tour-replay-transactions'));

    expect(useTourStore.getState()).toMatchObject({
      active: true,
      tour: 'transactions',
      step: 0,
      userId: 'uid-a',
    });
  });
});
