import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';
import LoginScreen from '@screens/LoginScreen';
import { useAuthStore } from '@store/index';
import firebaseService from '@services/firebase';

const firebaseMock = firebaseService as jest.Mocked<typeof firebaseService>;

const appUser = {
  id: 'u1',
  email: 'user@example.com',
  createdAt: new Date(),
  updatedAt: new Date(),
};

const fillAndSubmit = async (submitLabel: string) => {
  fireEvent.changeText(screen.getByPlaceholderText('Email'), 'user@example.com');
  fireEvent.changeText(screen.getByPlaceholderText('Password'), 'secret123');
  // The submit label also appears as the screen title — press the button (last match).
  fireEvent.press(screen.getAllByText(submitLabel).at(-1)!);
};

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({
    user: null,
    selectedUser: null,
    isLoading: false,
    error: null,
  });
});

describe('LoginScreen', () => {
  it('shows the store error message on screen', () => {
    useAuthStore.setState({ error: 'Invalid email or password' });

    render(<LoginScreen />);

    expect(screen.getByText('Invalid email or password')).toBeTruthy();
  });

  it('sets an error when submitting empty fields', () => {
    render(<LoginScreen />);

    // "Sign In" appears twice: the title and the submit button label.
    fireEvent.press(screen.getAllByText('Sign In')[1]);

    expect(useAuthStore.getState().error).toBe('Please fill in all fields');
  });

  it('signs in with the entered credentials', async () => {
    firebaseMock.signIn.mockResolvedValue(appUser);

    render(<LoginScreen />);
    await fillAndSubmit('Sign In');

    await waitFor(() => {
      expect(firebaseMock.signIn).toHaveBeenCalledWith('user@example.com', 'secret123');
    });
  });

  it('surfaces the sign-in failure message via the store error', async () => {
    firebaseMock.signIn.mockRejectedValue(new Error('Invalid email or password'));

    render(<LoginScreen />);
    await fillAndSubmit('Sign In');

    await waitFor(() => {
      expect(useAuthStore.getState().error).toBe('Invalid email or password');
    });
    expect(await screen.findByText('Invalid email or password')).toBeTruthy();
  });

  it('signs up when the toggle switches to Sign Up mode', async () => {
    firebaseMock.signUp.mockResolvedValue(appUser);

    render(<LoginScreen />);
    fireEvent.press(screen.getByText("Don't have an account? Sign Up"));
    await fillAndSubmit('Sign Up');

    await waitFor(() => {
      expect(firebaseMock.signUp).toHaveBeenCalledWith('user@example.com', 'secret123');
    });
    expect(firebaseMock.signIn).not.toHaveBeenCalled();
  });

  it('shows the sign-in domain on web', () => {
    const originalOS = Platform.OS;
    const win = window as unknown as { location?: { origin: string } };
    const originalLocation = win.location;
    (Platform as { OS: string }).OS = 'web';
    win.location = { origin: 'https://mamoney.example.com' };

    try {
      render(<LoginScreen />);
      expect(screen.getByText('Sign-in domain: https://mamoney.example.com')).toBeTruthy();
    } finally {
      (Platform as { OS: string }).OS = originalOS;
      win.location = originalLocation;
    }
  });
});
