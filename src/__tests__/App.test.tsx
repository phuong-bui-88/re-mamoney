/* eslint-disable @typescript-eslint/no-var-requires */
/* eslint-disable react/display-name */
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react-native';
import App from '@/App';
import { useAuthStore } from '@store/index';
import firebaseService from '@services/firebase';
import * as deviceUsersService from '@services/deviceUsers';
import { useTourStore } from '@store/tourStore';
import { shouldShowTour } from '@utils/tour';

jest.mock('@react-navigation/native', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    NavigationContainer: ({ children }: { children?: React.ReactNode }) =>
      React.createElement(View, { testID: 'navigation-container' }, children),
    useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
    useRoute: () => ({ params: {} }),
    useFocusEffect: jest.fn(),
  };
});

jest.mock('@react-navigation/native-stack', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Navigator = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(View, { testID: 'stack-navigator' }, children);
  const Screen = ({
    name,
    component: Component,
    children,
  }: {
    name: string;
    component?: React.ComponentType;
    children?: React.ReactNode;
  }) =>
    React.createElement(
      View,
      { testID: `stack-screen-${name}` },
      Component ? React.createElement(Component) : (children ?? null)
    );
  return { createNativeStackNavigator: () => ({ Navigator, Screen }) };
});

jest.mock('@react-navigation/bottom-tabs', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Navigator = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(View, { testID: 'tab-navigator' }, children);
  const Screen = ({
    name,
    component: Component,
  }: {
    name: string;
    component: React.ComponentType;
  }) =>
    React.createElement(
      View,
      { testID: `tab-screen-${name}` },
      Component ? React.createElement(Component) : null
    );
  return { createBottomTabNavigator: () => ({ Navigator, Screen }) };
});

jest.mock('@screens/LoginScreen', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return () => React.createElement(Text, { testID: 'login-screen' }, 'Login');
});

jest.mock('@screens/HomeScreen', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return () => React.createElement(Text, { testID: 'home-screen' }, 'Dashboard');
});

jest.mock('@screens/TransactionListScreen', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return () => React.createElement(Text, { testID: 'transactions-screen' }, 'Transactions');
});

jest.mock('@screens/AskScreen', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return () => React.createElement(Text, { testID: 'ask-screen' }, 'Ask');
});

jest.mock('@screens/RecurringScreen', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return () => React.createElement(Text, { testID: 'recurring-screen' }, 'Recurring');
});

jest.mock('@screens/SettingsScreen', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return () => React.createElement(Text, { testID: 'settings-screen' }, 'Settings');
});

jest.mock('@screens/AddTransactionScreen', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return () => React.createElement(Text, { testID: 'add-transaction-screen' }, 'Add Transaction');
});

jest.mock('@screens/EditTransactionScreen', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return () => React.createElement(Text, { testID: 'edit-transaction-screen' }, 'Edit Transaction');
});

jest.mock('@services/deviceUsers', () => ({
  getDeviceUsers: jest.fn(() => Promise.resolve([])),
  saveDeviceUser: jest.fn(() => Promise.resolve()),
}));

jest.mock('@components/TourCard', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return () => React.createElement(Text, { testID: 'tour-card' }, 'Tour');
});

jest.mock('@utils/tour', () => ({
  shouldShowTour: jest.fn(() => Promise.resolve(false)),
  getTourEveryLogin: jest.fn(() => Promise.resolve(false)),
  setTourEveryLogin: jest.fn(() => Promise.resolve()),
  markTourSeen: jest.fn(() => Promise.resolve()),
  TOUR_STEPS: [],
}));

jest.mock('@utils/device', () => ({
  getDeviceId: jest.fn(() => Promise.resolve('device-1')),
}));

describe('App (native-stack migration)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ user: null, selectedUser: null, savedAccounts: [] });
    useTourStore.setState({ active: false, step: 0, userId: null, everyLogin: false });
    (firebaseService.initialize as jest.Mock).mockResolvedValue(undefined);
    (firebaseService.onAuthStateChanged as jest.Mock).mockImplementation((cb) => {
      cb(null);
      return jest.fn();
    });
  });

  it('renders loading indicator while initializing', () => {
    (firebaseService.initialize as jest.Mock).mockReturnValue(new Promise(() => {}));
    const { UNSAFE_getByType } = render(<App />);
    const { ActivityIndicator } = require('react-native');
    expect(UNSAFE_getByType(ActivityIndicator)).toBeTruthy();
    expect(screen.queryByTestId('login-screen')).toBeNull();
  });

  it('shows Login screen when user is not authenticated', async () => {
    (firebaseService.onAuthStateChanged as jest.Mock).mockImplementation((cb) => {
      cb(null);
      return jest.fn();
    });
    render(<App />);
    await waitFor(() => expect(screen.getByTestId('login-screen')).toBeTruthy());
    expect(screen.queryByTestId('home-screen')).toBeNull();
  });

  it('shows Main tabs when user is authenticated', async () => {
    const fakeUser = { uid: 'u1', email: 'test@test.com' };
    (firebaseService.onAuthStateChanged as jest.Mock).mockImplementation((cb) => {
      cb(fakeUser);
      return jest.fn();
    });
    render(<App />);
    await waitFor(() => expect(screen.getByTestId('home-screen')).toBeTruthy());
    expect(screen.getByTestId('transactions-screen')).toBeTruthy();
    expect(screen.queryByTestId('login-screen')).toBeNull();
  });

  it('recurring_tab_replaces_ask_ai', async () => {
    (firebaseService.onAuthStateChanged as jest.Mock).mockImplementation((cb) => {
      cb({ uid: 'u1', email: 'test@test.com' });
      return jest.fn();
    });
    render(<App />);
    await waitFor(() => expect(screen.getByTestId('home-screen')).toBeTruthy());
    expect(screen.getByTestId('tab-screen-Recurring')).toBeTruthy();
    expect(screen.getByTestId('recurring-screen')).toBeTruthy();
    expect(screen.queryByTestId('tab-screen-Ask')).toBeNull();
    expect(screen.queryByTestId('ask-screen')).toBeNull();
  });

  it('persists the signed-in user as a device account', async () => {
    const authedUser = { id: 'u1', email: 'test@test.com', displayName: 'Test' };
    (firebaseService.onAuthStateChanged as jest.Mock).mockImplementation((cb) => {
      cb(authedUser);
      return jest.fn();
    });
    render(<App />);

    await waitFor(() =>
      expect(deviceUsersService.saveDeviceUser).toHaveBeenCalledWith(
        'device-1',
        'u1',
        'test@test.com',
        'Test'
      )
    );
    await waitFor(() => expect(deviceUsersService.getDeviceUsers).toHaveBeenCalledWith('device-1'));
  });

  it('swallows device-account save failures without breaking auth', async () => {
    const authedUser = { id: 'u1', email: 'test@test.com', displayName: 'Test' };
    (firebaseService.onAuthStateChanged as jest.Mock).mockImplementation((cb) => {
      cb(authedUser);
      return jest.fn();
    });
    (deviceUsersService.saveDeviceUser as jest.Mock).mockRejectedValueOnce(new Error('save boom'));

    render(<App />);

    await waitFor(() => expect(screen.getByTestId('home-screen')).toBeTruthy());
    // Let the rejected saveDeviceUser promise settle through its .catch(() => {}).
    await waitFor(() => expect(deviceUsersService.saveDeviceUser).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(useAuthStore.getState().user).toEqual(authedUser);
  });

  it('logs when the pending Google redirect result fails', async () => {
    const errorSpy = jest.spyOn(console, 'error');
    (firebaseService.getGoogleRedirectResult as jest.Mock).mockRejectedValue(
      new Error('redirect boom')
    );

    render(<App />);

    await waitFor(() =>
      expect(errorSpy).toHaveBeenCalledWith('Google redirect sign-in failed:', expect.any(Error))
    );
    errorSpy.mockRestore();
    (firebaseService.getGoogleRedirectResult as jest.Mock).mockResolvedValue(null);
  });

  it('does not throw InteractionManager error on mount', async () => {
    const errorSpy = jest.spyOn(console, 'error');
    render(<App />);
    await waitFor(() => expect(screen.getByTestId('login-screen')).toBeTruthy());
    const interactionErrors = errorSpy.mock.calls.filter((args) =>
      String(args[0]).includes('InteractionManager')
    );
    expect(interactionErrors).toHaveLength(0);
  });

  describe('guided tour on login', () => {
    const loginAs = (user: { id: string; email: string }) =>
      (firebaseService.onAuthStateChanged as jest.Mock).mockImplementation((cb) => {
        cb(user);
        return jest.fn();
      });

    it('starts the tour on an account first login', async () => {
      (shouldShowTour as jest.Mock).mockResolvedValueOnce(true);
      loginAs({ id: 'u1', email: 'test@test.com' });
      render(<App />);

      await waitFor(() => expect(screen.getByTestId('tour-card')).toBeTruthy());
      expect(shouldShowTour).toHaveBeenCalledWith('u1');
      expect(useTourStore.getState()).toMatchObject({ active: true, userId: 'u1' });
    });

    it('does not start the tour when the account has already seen it', async () => {
      (shouldShowTour as jest.Mock).mockResolvedValueOnce(false);
      loginAs({ id: 'u1', email: 'test@test.com' });
      render(<App />);

      await waitFor(() => expect(shouldShowTour).toHaveBeenCalledWith('u1'));
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(screen.queryByTestId('tour-card')).toBeNull();
      expect(useTourStore.getState().active).toBe(false);
    });

    it('does not check the tour while signed out', async () => {
      render(<App />);

      await waitFor(() => expect(screen.getByTestId('login-screen')).toBeTruthy());
      expect(shouldShowTour).not.toHaveBeenCalled();
      expect(screen.queryByTestId('tour-card')).toBeNull();
    });
  });
});
