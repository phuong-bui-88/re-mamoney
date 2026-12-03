const mockSignInWithCredential = jest.fn();
const mockSignInWithPopup = jest.fn();
const mockSignInWithRedirect = jest.fn();
const mockGetRedirectResult = jest.fn();
const mockCredential = jest.fn(() => ({ providerId: 'google.com' }));
const mockGoogleAuthProvider = Object.assign(jest.fn(), { credential: mockCredential });

jest.mock('firebase/compat/app', () => {
  const authFn = Object.assign(
    jest.fn(() => ({
      signInWithCredential: mockSignInWithCredential,
      signInWithPopup: mockSignInWithPopup,
      signInWithRedirect: mockSignInWithRedirect,
      getRedirectResult: mockGetRedirectResult,
    })),
    {
      GoogleAuthProvider: mockGoogleAuthProvider,
    }
  );
  return {
    __esModule: true,
    default: {
      initializeApp: jest.fn(() => ({})),
      auth: authFn,
      firestore: jest.fn(() => ({})),
    },
  };
});

jest.mock('firebase/compat/auth', () => ({}));
jest.mock('firebase/compat/firestore', () => ({}));

// setup.ts globally mocks @services/firebase — unmock to test the real service.
jest.unmock('../firebase');

import firebaseService from '../firebase';

const firebaseUser = {
  uid: 'uid-1',
  email: 'g@example.com',
  displayName: 'Google User',
  photoURL: 'https://example.com/photo.png',
};

describe('FirebaseService.signInWithGoogleIdToken', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSignInWithCredential.mockResolvedValue({ user: firebaseUser });
  });

  it('passes the idToken as the first credential argument (not the access token slot)', async () => {
    await firebaseService.signInWithGoogleIdToken('id-token-abc');

    // GoogleAuthProvider.credential(idToken?, accessToken?) — the JWT must go
    // in the idToken slot; putting it second makes Firebase send it to Google
    // as an access_token, which fails with auth/invalid-credential.
    expect(mockCredential).toHaveBeenCalledWith('id-token-abc');
    expect(mockCredential.mock.calls[0]).toHaveLength(1);
    expect(mockSignInWithCredential).toHaveBeenCalledWith({ providerId: 'google.com' });
  });

  it('maps the Firebase user to the app User shape', async () => {
    const user = await firebaseService.signInWithGoogleIdToken('id-token-abc');

    expect(user).toMatchObject({
      id: 'uid-1',
      email: 'g@example.com',
      displayName: 'Google User',
      photoURL: 'https://example.com/photo.png',
    });
    expect(user.createdAt).toBeInstanceOf(Date);
    expect(user.updatedAt).toBeInstanceOf(Date);
  });

  it('leaves displayName and photoURL undefined when absent', async () => {
    mockSignInWithCredential.mockResolvedValue({
      user: { uid: 'uid-2', email: 'h@example.com', displayName: null, photoURL: null },
    });

    const user = await firebaseService.signInWithGoogleIdToken('id-token-abc');

    expect(user.displayName).toBeUndefined();
    expect(user.photoURL).toBeUndefined();
  });

  it('throws when Firebase returns no user', async () => {
    mockSignInWithCredential.mockResolvedValue({ user: null });

    await expect(firebaseService.signInWithGoogleIdToken('id-token-abc')).rejects.toThrow(
      'Google sign in failed - no user returned'
    );
  });
});

describe('FirebaseService.signInWithGooglePopup', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('signs in with a GoogleAuthProvider popup and maps the user', async () => {
    mockSignInWithPopup.mockResolvedValue({ user: firebaseUser });

    const user = await firebaseService.signInWithGooglePopup();

    expect(mockGoogleAuthProvider).toHaveBeenCalledTimes(1);
    expect(mockSignInWithPopup).toHaveBeenCalledTimes(1);
    expect(user).toMatchObject({ id: 'uid-1', email: 'g@example.com' });
  });

  it('throws when Firebase returns no user', async () => {
    mockSignInWithPopup.mockResolvedValue({ user: null });

    await expect(firebaseService.signInWithGooglePopup()).rejects.toThrow(
      'Google sign in failed - no user returned'
    );
  });
});

describe('FirebaseService.signInWithGoogleRedirect', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('starts the redirect sign-in with a GoogleAuthProvider', async () => {
    mockSignInWithRedirect.mockResolvedValue(undefined);

    await firebaseService.signInWithGoogleRedirect();

    expect(mockGoogleAuthProvider).toHaveBeenCalledTimes(1);
    expect(mockSignInWithRedirect).toHaveBeenCalledTimes(1);
  });
});

describe('FirebaseService.getGoogleRedirectResult', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns the mapped user when a redirect result has a user', async () => {
    mockGetRedirectResult.mockResolvedValue({ user: firebaseUser });

    const user = await firebaseService.getGoogleRedirectResult();

    expect(user).toMatchObject({ id: 'uid-1', email: 'g@example.com' });
  });

  it('returns null when there is no redirect result user', async () => {
    mockGetRedirectResult.mockResolvedValue({ user: null });

    await expect(firebaseService.getGoogleRedirectResult()).resolves.toBeNull();
  });
});
