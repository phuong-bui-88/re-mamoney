import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import firebaseService from '@services/firebase';
import { useAuthStore } from '@store/index';
import { isMobileDevice } from '@utils/platform';
import GoogleSignInButtonWeb from '@components/GoogleSignInButton.web';

jest.mock('@utils/platform', () => ({
  isMobileDevice: jest.fn(() => false),
}));

jest.mock('@utils/googleIdentity.web', () => ({
  isGoogleIdentityConfigured: jest.fn(() => false),
  promptGoogleIdToken: jest.fn(() => Promise.resolve(null)),
}));

const mockIsMobileDevice = isMobileDevice as jest.MockedFunction<typeof isMobileDevice>;
const firebaseMock = firebaseService as jest.Mocked<typeof firebaseService>;
const gisMock = jest.requireMock('@utils/googleIdentity.web') as {
  isGoogleIdentityConfigured: jest.Mock;
  promptGoogleIdToken: jest.Mock;
};

beforeEach(() => {
  jest.clearAllMocks();
  mockIsMobileDevice.mockReturnValue(false);
  gisMock.isGoogleIdentityConfigured.mockReturnValue(false);
  gisMock.promptGoogleIdToken.mockResolvedValue(null);
  useAuthStore.setState({
    user: null,
    selectedUser: null,
    isLoading: false,
    error: null,
  });
});

describe('GoogleSignInButton.web', () => {
  it('uses the popup path on desktop', async () => {
    firebaseMock.signInWithGooglePopup.mockResolvedValue({
      id: 'u1',
      email: 'g@x.com',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    render(<GoogleSignInButtonWeb />);
    fireEvent.press(screen.getByTestId('google-sign-in-button'));

    await waitFor(() => {
      expect(firebaseMock.signInWithGooglePopup).toHaveBeenCalledTimes(1);
    });
    expect(firebaseMock.signInWithGoogleRedirect).not.toHaveBeenCalled();
  });

  it('uses the redirect path on mobile devices', async () => {
    mockIsMobileDevice.mockReturnValue(true);
    firebaseMock.signInWithGoogleRedirect.mockResolvedValue(undefined);

    render(<GoogleSignInButtonWeb />);
    fireEvent.press(screen.getByTestId('google-sign-in-button'));

    await waitFor(() => {
      expect(firebaseMock.signInWithGoogleRedirect).toHaveBeenCalledTimes(1);
    });
    expect(firebaseMock.signInWithGooglePopup).not.toHaveBeenCalled();
  });

  it('uses GIS id_token sign-in on mobile when configured', async () => {
    mockIsMobileDevice.mockReturnValue(true);
    gisMock.isGoogleIdentityConfigured.mockReturnValue(true);
    gisMock.promptGoogleIdToken.mockResolvedValue('gis-id-token');
    firebaseMock.signInWithGoogleIdToken.mockResolvedValue({
      id: 'u1',
      email: 'g@x.com',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    render(<GoogleSignInButtonWeb />);
    fireEvent.press(screen.getByTestId('google-sign-in-button'));

    await waitFor(() => {
      expect(firebaseMock.signInWithGoogleIdToken).toHaveBeenCalledWith('gis-id-token');
    });
    expect(firebaseMock.signInWithGoogleRedirect).not.toHaveBeenCalled();
    expect(firebaseMock.signInWithGooglePopup).not.toHaveBeenCalled();
  });

  it('falls back to redirect when GIS returns no token', async () => {
    mockIsMobileDevice.mockReturnValue(true);
    gisMock.isGoogleIdentityConfigured.mockReturnValue(true);
    gisMock.promptGoogleIdToken.mockResolvedValue(null);
    firebaseMock.signInWithGoogleRedirect.mockResolvedValue(undefined);

    render(<GoogleSignInButtonWeb />);
    fireEvent.press(screen.getByTestId('google-sign-in-button'));

    await waitFor(() => {
      expect(firebaseMock.signInWithGoogleRedirect).toHaveBeenCalledTimes(1);
    });
    expect(firebaseMock.signInWithGoogleIdToken).not.toHaveBeenCalled();
  });

  it('uses redirect on mobile when GIS is not configured', async () => {
    mockIsMobileDevice.mockReturnValue(true);
    firebaseMock.signInWithGoogleRedirect.mockResolvedValue(undefined);

    render(<GoogleSignInButtonWeb />);
    fireEvent.press(screen.getByTestId('google-sign-in-button'));

    await waitFor(() => {
      expect(firebaseMock.signInWithGoogleRedirect).toHaveBeenCalledTimes(1);
    });
    expect(gisMock.promptGoogleIdToken).not.toHaveBeenCalled();
  });

  it('surfaces redirect failures in the store error (visible on web, unlike Alert)', async () => {
    mockIsMobileDevice.mockReturnValue(true);
    firebaseMock.signInWithGoogleRedirect.mockRejectedValue(new Error('redirect failed'));

    render(<GoogleSignInButtonWeb />);
    fireEvent.press(screen.getByTestId('google-sign-in-button'));

    await waitFor(() => {
      expect(useAuthStore.getState().error).toBe('redirect failed');
    });
  });

  it('shows the authorized-domains hint on auth/unauthorized-domain', async () => {
    firebaseMock.signInWithGooglePopup.mockRejectedValue(
      Object.assign(new Error('unauthorized'), { code: 'auth/unauthorized-domain' })
    );

    render(<GoogleSignInButtonWeb />);
    fireEvent.press(screen.getByTestId('google-sign-in-button'));

    await waitFor(() => {
      expect(useAuthStore.getState().error).toContain('Authorized domains');
    });
  });

  it('logs decoded id_token claims for a well-formed GIS token', async () => {
    mockIsMobileDevice.mockReturnValue(true);
    gisMock.isGoogleIdentityConfigured.mockReturnValue(true);
    const payload = Buffer.from(
      JSON.stringify({ aud: 'web-client', iss: 'accounts.google.com', exp: 1893456000 })
    ).toString('base64url');
    const jwt = `header.${payload}.signature`;
    gisMock.promptGoogleIdToken.mockResolvedValue(jwt);
    firebaseMock.signInWithGoogleIdToken.mockResolvedValue({
      id: 'u1',
      email: 'g@x.com',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const infoSpy = jest.spyOn(console, 'info').mockImplementation(() => {});

    render(<GoogleSignInButtonWeb />);
    fireEvent.press(screen.getByTestId('google-sign-in-button'));

    await waitFor(() => {
      expect(firebaseMock.signInWithGoogleIdToken).toHaveBeenCalledWith(jwt);
    });
    expect(infoSpy).toHaveBeenCalledWith(
      '[GoogleSignIn] id_token claims',
      expect.objectContaining({ aud: 'web-client', iss: 'accounts.google.com' })
    );
    infoSpy.mockRestore();
  });

  it('logs undefined exp for a token payload without an expiry', async () => {
    mockIsMobileDevice.mockReturnValue(true);
    gisMock.isGoogleIdentityConfigured.mockReturnValue(true);
    const payload = Buffer.from(JSON.stringify({ aud: 'web-client' })).toString('base64url');
    gisMock.promptGoogleIdToken.mockResolvedValue(`header.${payload}.signature`);
    firebaseMock.signInWithGoogleIdToken.mockResolvedValue({
      id: 'u1',
      email: 'g@x.com',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const infoSpy = jest.spyOn(console, 'info').mockImplementation(() => {});

    render(<GoogleSignInButtonWeb />);
    fireEvent.press(screen.getByTestId('google-sign-in-button'));

    await waitFor(() => {
      expect(infoSpy).toHaveBeenCalledWith(
        '[GoogleSignIn] id_token claims',
        expect.objectContaining({ exp: undefined })
      );
    });
    infoSpy.mockRestore();
  });

  it('falls back to redirect when the popup is blocked', async () => {
    firebaseMock.signInWithGooglePopup.mockRejectedValue(
      Object.assign(new Error('blocked'), { code: 'auth/popup-blocked' })
    );
    firebaseMock.signInWithGoogleRedirect.mockResolvedValue(undefined);

    render(<GoogleSignInButtonWeb />);
    fireEvent.press(screen.getByTestId('google-sign-in-button'));

    await waitFor(() => {
      expect(firebaseMock.signInWithGoogleRedirect).toHaveBeenCalledTimes(1);
    });
    // signInWithGoogleRedirect resets error to null when the fallback starts.
    expect(useAuthStore.getState().error).toBeNull();
  });

  it('falls back to redirect when popups are unsupported', async () => {
    firebaseMock.signInWithGooglePopup.mockRejectedValue(
      Object.assign(new Error('unsupported'), {
        code: 'auth/operation-not-supported-in-this-environment',
      })
    );
    firebaseMock.signInWithGoogleRedirect.mockResolvedValue(undefined);

    render(<GoogleSignInButtonWeb />);
    fireEvent.press(screen.getByTestId('google-sign-in-button'));

    await waitFor(() => {
      expect(firebaseMock.signInWithGoogleRedirect).toHaveBeenCalledTimes(1);
    });
  });

  it('surfaces an error when the redirect fallback also fails', async () => {
    firebaseMock.signInWithGooglePopup.mockRejectedValue(
      Object.assign(new Error('blocked'), { code: 'auth/popup-blocked' })
    );
    firebaseMock.signInWithGoogleRedirect.mockRejectedValue(new Error('redirect denied'));

    render(<GoogleSignInButtonWeb />);
    fireEvent.press(screen.getByTestId('google-sign-in-button'));

    await waitFor(() => {
      expect(useAuthStore.getState().error).toBe('redirect denied');
    });
  });

  it('surfaces an error when the store redirect action itself throws', async () => {
    firebaseMock.signInWithGooglePopup.mockRejectedValue(
      Object.assign(new Error('blocked'), { code: 'auth/popup-blocked' })
    );
    // A synchronous throw escapes the store's .catch chain and rejects the
    // action promise, hitting the component's inner fallback catch.
    firebaseMock.signInWithGoogleRedirect.mockImplementation(() => {
      throw new Error('sync redirect boom');
    });

    render(<GoogleSignInButtonWeb />);
    fireEvent.press(screen.getByTestId('google-sign-in-button'));

    await waitFor(() => {
      expect(useAuthStore.getState().error).toBe('sync redirect boom');
    });
    firebaseMock.signInWithGoogleRedirect.mockResolvedValue(undefined);
  });

  it('stays silent when the user closes the popup', async () => {
    firebaseMock.signInWithGooglePopup.mockRejectedValue(
      Object.assign(new Error('closed'), { code: 'auth/popup-closed-by-user' })
    );

    render(<GoogleSignInButtonWeb />);
    fireEvent.press(screen.getByTestId('google-sign-in-button'));

    await waitFor(() => {
      expect(firebaseMock.signInWithGooglePopup).toHaveBeenCalledTimes(1);
    });
    expect(firebaseMock.signInWithGoogleRedirect).not.toHaveBeenCalled();
    // signInWithGoogle stored the raw error before the component chose to ignore it.
    expect(useAuthStore.getState().error).toBe('closed');
  });
});
