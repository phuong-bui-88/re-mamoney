import React from 'react';
import { Platform } from 'react-native';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import firebaseService from '@services/firebase';
import { useAuthStore } from '@store/index';
import GoogleSignInButton, {
  EXPO_GO_MESSAGE,
  MISSING_CLIENT_ID_MESSAGE,
} from '@components/GoogleSignInButton';

const mockPromptAsync = jest.fn(() => Promise.resolve({ type: 'cancel' }));
let mockExecutionEnvironment = 'bare';
let mockResponse: { type: string; params?: Record<string, string> } | null = null;

jest.mock('expo-auth-session/providers/google', () => ({
  useIdTokenAuthRequest: jest.fn(() => [null, mockResponse, mockPromptAsync]),
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  ExecutionEnvironment: { Bare: 'bare', Standalone: 'standalone', StoreClient: 'storeClient' },
  default: {
    get executionEnvironment() {
      return mockExecutionEnvironment;
    },
  },
}));

jest.mock('@utils/device', () => ({
  getDeviceId: jest.fn(() => Promise.resolve('device-1')),
}));

jest.mock('@services/deviceUsers', () => ({
  saveDeviceUser: jest.fn(),
  getDeviceUsers: jest.fn(() => Promise.resolve([])),
  removeDeviceUser: jest.fn(),
}));

const firebaseMock = firebaseService as jest.Mocked<typeof firebaseService>;
const googleUser = {
  id: 'google-uid',
  email: 'google@gmail.com',
  displayName: 'Google User',
  createdAt: new Date(),
  updatedAt: new Date(),
};

beforeEach(() => {
  jest.clearAllMocks();
  mockResponse = null;
  mockExecutionEnvironment = 'bare';
  process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = 'ios-client-id';
  useAuthStore.setState({
    user: null,
    selectedUser: null,
    isLoading: false,
    error: null,
  });
});

describe('useAuthStore.signInWithGoogle', () => {
  it('uses the popup path and sets user when no idToken is given', async () => {
    firebaseMock.signInWithGooglePopup.mockResolvedValue(googleUser);

    await useAuthStore.getState().signInWithGoogle();

    expect(firebaseMock.signInWithGooglePopup).toHaveBeenCalledTimes(1);
    expect(firebaseMock.signInWithGoogleIdToken).not.toHaveBeenCalled();
    expect(useAuthStore.getState().user).toEqual(googleUser);
    expect(useAuthStore.getState().selectedUser).toEqual(googleUser);
    expect(useAuthStore.getState().isLoading).toBe(false);
  });

  it('uses the idToken path when an idToken is given', async () => {
    firebaseMock.signInWithGoogleIdToken.mockResolvedValue(googleUser);

    await useAuthStore.getState().signInWithGoogle('id-token-123');

    expect(firebaseMock.signInWithGoogleIdToken).toHaveBeenCalledWith('id-token-123');
    expect(firebaseMock.signInWithGooglePopup).not.toHaveBeenCalled();
    expect(useAuthStore.getState().user).toEqual(googleUser);
  });

  it('sets error and rethrows on failure', async () => {
    firebaseMock.signInWithGooglePopup.mockRejectedValue(new Error('popup blocked'));

    await expect(useAuthStore.getState().signInWithGoogle()).rejects.toThrow('popup blocked');

    expect(useAuthStore.getState().error).toBe('popup blocked');
    expect(useAuthStore.getState().isLoading).toBe(false);
    expect(useAuthStore.getState().user).toBeNull();
  });
});

describe('useAuthStore.signInWithGoogleRedirect', () => {
  it('calls the redirect service without setting a user', async () => {
    firebaseMock.signInWithGoogleRedirect.mockResolvedValue(undefined);

    await useAuthStore.getState().signInWithGoogleRedirect();

    expect(firebaseMock.signInWithGoogleRedirect).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().isLoading).toBe(false);
  });

  it('resolves immediately even when the redirect promise never settles', async () => {
    // auth.signInWithRedirect returns a promise that never resolves on success
    // (the browser navigates away). The store must not await it.
    firebaseMock.signInWithGoogleRedirect.mockReturnValue(new Promise(() => {}));

    await useAuthStore.getState().signInWithGoogleRedirect();

    expect(firebaseMock.signInWithGoogleRedirect).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().isLoading).toBe(false);
    expect(useAuthStore.getState().user).toBeNull();
  });

  it('sets error without rejecting when the redirect fails', async () => {
    firebaseMock.signInWithGoogleRedirect.mockRejectedValue(
      Object.assign(new Error('unauthorized'), { code: 'auth/unauthorized-domain' })
    );

    await useAuthStore.getState().signInWithGoogleRedirect();

    await waitFor(() => {
      expect(useAuthStore.getState().error).toContain('Authorized domains');
    });
    expect(useAuthStore.getState().isLoading).toBe(false);
    expect(useAuthStore.getState().user).toBeNull();
  });
});

describe('useAuthStore.completeGoogleRedirect', () => {
  it('sets user and selectedUser when a redirect result returns a user', async () => {
    firebaseMock.getGoogleRedirectResult.mockResolvedValue(googleUser);

    await useAuthStore.getState().completeGoogleRedirect();

    expect(firebaseMock.getGoogleRedirectResult).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().user).toEqual(googleUser);
    expect(useAuthStore.getState().selectedUser).toEqual(googleUser);
    expect(useAuthStore.getState().error).toBeNull();
  });

  it('leaves user null when there is no pending redirect result', async () => {
    firebaseMock.getGoogleRedirectResult.mockResolvedValue(null);

    await useAuthStore.getState().completeGoogleRedirect();

    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().selectedUser).toBeNull();
  });

  it('sets error and rethrows when the redirect result fails', async () => {
    firebaseMock.getGoogleRedirectResult.mockRejectedValue(
      Object.assign(new Error('unauthorized'), { code: 'auth/unauthorized-domain' })
    );

    await expect(useAuthStore.getState().completeGoogleRedirect()).rejects.toThrow('unauthorized');

    expect(useAuthStore.getState().error).toContain('Authorized domains');
    expect(useAuthStore.getState().user).toBeNull();
  });

  it('appends the error code for other redirect failures', async () => {
    firebaseMock.getGoogleRedirectResult.mockRejectedValue(
      Object.assign(new Error('network error'), { code: 'auth/network-request-failed' })
    );

    await expect(useAuthStore.getState().completeGoogleRedirect()).rejects.toThrow('network error');

    expect(useAuthStore.getState().error).toBe('network error (auth/network-request-failed)');
  });

  it('probes sessionStorage during redirect diagnostics when storage works', async () => {
    // The jest env has window but no sessionStorage, so the default path hits
    // the catch branch. Install a working fake to cover the probe itself.
    const storage = { setItem: jest.fn(), removeItem: jest.fn() };
    const original = (window as unknown as { sessionStorage?: unknown }).sessionStorage;
    (window as unknown as { sessionStorage: unknown }).sessionStorage = storage;
    firebaseMock.getGoogleRedirectResult.mockResolvedValue(googleUser);

    try {
      await useAuthStore.getState().completeGoogleRedirect();

      expect(storage.setItem).toHaveBeenCalledWith('__probe__', '1');
      expect(storage.removeItem).toHaveBeenCalledWith('__probe__');
      expect(useAuthStore.getState().user).toEqual(googleUser);
    } finally {
      (window as unknown as { sessionStorage?: unknown }).sessionStorage = original;
    }
  });
});

describe('GoogleSignInButton', () => {
  it('renders the Continue with Google button', () => {
    render(<GoogleSignInButton />);
    expect(screen.getByTestId('google-sign-in-button')).toBeTruthy();
    expect(screen.getByText('Continue with Google')).toBeTruthy();
  });

  it('prompts the Google auth session on press', () => {
    render(<GoogleSignInButton />);
    fireEvent.press(screen.getByTestId('google-sign-in-button'));
    expect(mockPromptAsync).toHaveBeenCalledTimes(1);
  });

  it('signs in with the id_token from a successful auth response', async () => {
    mockResponse = { type: 'success', params: { id_token: 'google-id-token' } };
    firebaseMock.signInWithGoogleIdToken.mockResolvedValue(googleUser);

    render(<GoogleSignInButton />);

    await waitFor(() => {
      expect(firebaseMock.signInWithGoogleIdToken).toHaveBeenCalledWith('google-id-token');
    });
  });

  it('stores the error message when promptAsync rejects', async () => {
    mockPromptAsync.mockRejectedValueOnce(new Error('prompt failed'));

    render(<GoogleSignInButton />);
    fireEvent.press(screen.getByTestId('google-sign-in-button'));

    await waitFor(() => {
      expect(useAuthStore.getState().error).toBe('prompt failed');
    });
  });

  it('does not sign in when the auth response is cancelled', async () => {
    mockResponse = { type: 'cancel' };

    render(<GoogleSignInButton />);

    await waitFor(() => {
      expect(firebaseMock.signInWithGoogleIdToken).not.toHaveBeenCalled();
      expect(firebaseMock.signInWithGooglePopup).not.toHaveBeenCalled();
    });
  });
});

describe('GoogleSignInButton native configuration', () => {
  afterEach(() => {
    process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = 'ios-client-id';
    delete process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;
  });

  it('renders a disabled button with a hint instead of crashing when the client ID is missing', () => {
    process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = '';
    const Google = jest.requireMock('expo-auth-session/providers/google');

    render(<GoogleSignInButton />);

    expect(Google.useIdTokenAuthRequest).not.toHaveBeenCalled();
    expect(screen.getByText(MISSING_CLIENT_ID_MESSAGE)).toBeTruthy();
    fireEvent.press(screen.getByTestId('google-sign-in-button'));
    expect(mockPromptAsync).not.toHaveBeenCalled();
  });

  it('explains that a development build is needed when running in Expo Go', () => {
    mockExecutionEnvironment = 'storeClient';

    render(<GoogleSignInButton />);

    expect(screen.getByText(EXPO_GO_MESSAGE)).toBeTruthy();
    fireEvent.press(screen.getByTestId('google-sign-in-button'));
    expect(mockPromptAsync).not.toHaveBeenCalled();
  });

  it('shows an inline error (not an Alert) when the auth response is an error', async () => {
    mockResponse = { type: 'error' };

    render(<GoogleSignInButton />);

    await waitFor(() => {
      expect(useAuthStore.getState().error).toBe('Google sign-in failed. Please try again.');
    });
  });

  it('shows an inline error when a success response has no id_token', async () => {
    mockResponse = { type: 'success', params: {} };

    render(<GoogleSignInButton />);

    await waitFor(() => {
      expect(useAuthStore.getState().error).toMatch(/did not return an ID token/);
    });
    expect(firebaseMock.signInWithGoogleIdToken).not.toHaveBeenCalled();
  });

  it('passes the android client ID to the auth request when configured', () => {
    process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID = 'android-client-id';
    const Google = jest.requireMock('expo-auth-session/providers/google');

    render(<GoogleSignInButton />);

    expect(Google.useIdTokenAuthRequest).toHaveBeenCalledWith(
      expect.objectContaining({ androidClientId: 'android-client-id' })
    );
  });

  it('passes undefined iosClientId when the iOS env var is empty', () => {
    // Platform.select is platform-bound in jest (always resolves the ios key),
    // so spy on it to keep the button configured while the env var is empty —
    // this exercises the `|| undefined` fallback on the iosClientId line.
    process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = '';
    const selectSpy = jest.spyOn(Platform, 'select').mockReturnValue('ios-client-id' as never);
    const Google = jest.requireMock('expo-auth-session/providers/google');

    try {
      render(<GoogleSignInButton />);

      expect(Google.useIdTokenAuthRequest).toHaveBeenCalledWith(
        expect.objectContaining({ iosClientId: undefined })
      );
    } finally {
      selectSpy.mockRestore();
    }
  });

  it('stores the Firebase error when id_token sign-in fails', async () => {
    mockResponse = { type: 'success', params: { id_token: 'bad-token' } };
    firebaseMock.signInWithGoogleIdToken.mockRejectedValue(new Error('invalid credential'));

    render(<GoogleSignInButton />);

    await waitFor(() => {
      expect(useAuthStore.getState().error).toBe('invalid credential');
    });
  });
});
