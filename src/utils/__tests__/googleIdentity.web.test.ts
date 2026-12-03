/* eslint-disable @typescript-eslint/no-var-requires */

const GIS_SRC = 'https://accounts.google.com/gsi/client';
const CLIENT_ID = 'test-client-id.apps.googleusercontent.com';

type GisModule = typeof import('../googleIdentity.web');

interface FakeScript {
  src?: string;
  async?: boolean;
  defer?: boolean;
  onload?: () => void;
  onerror?: () => void;
}

// Microtask-only flush: works under jest fake timers (setImmediate would hang).
const flush = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

let gis: GisModule;
let createdScript: FakeScript | null;
let appendChild: jest.Mock;
let fakeGis: {
  initialize: jest.Mock;
  prompt: jest.Mock;
};
let capturedCallback: ((response: { credential?: string }) => void) | null;
let capturedListener:
  | ((notification: {
      isNotDisplayed?: () => boolean;
      isSkippedMoment?: () => boolean;
      isDismissedMoment?: () => boolean;
    }) => void)
  | null;

const setWindowGoogle = (withGis: boolean) => {
  (global as any).window = {
    ...(withGis ? { google: { accounts: { id: fakeGis } } } : {}),
    location: { origin: 'https://example.com' },
  };
};

beforeEach(() => {
  // gisPromise is module-level state; reload the module per test.
  jest.resetModules();
  gis = require('../googleIdentity.web');

  createdScript = null;
  capturedCallback = null;
  capturedListener = null;
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = CLIENT_ID;

  fakeGis = {
    initialize: jest.fn((config: { callback: typeof capturedCallback }) => {
      capturedCallback = config.callback;
    }),
    prompt: jest.fn((listener: typeof capturedListener) => {
      capturedListener = listener;
    }),
  };

  appendChild = jest.fn((script: FakeScript) => {
    createdScript = script;
  });
  (global as any).document = {
    createElement: jest.fn(() => {
      const script: FakeScript = {};
      return script;
    }),
    head: { appendChild },
  };
});

afterEach(() => {
  delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  delete (global as any).window;
  delete (global as any).document;
  jest.useRealTimers();
});

describe('isGoogleIdentityConfigured', () => {
  it('returns false when the client ID env var is missing', () => {
    delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
    setWindowGoogle(true);
    expect(gis.isGoogleIdentityConfigured()).toBe(false);
  });

  it('returns false when window is undefined', () => {
    delete (global as any).window;
    expect(gis.isGoogleIdentityConfigured()).toBe(false);
  });

  it('returns true when window and the client ID are present', () => {
    setWindowGoogle(true);
    expect(gis.isGoogleIdentityConfigured()).toBe(true);
  });
});

describe('promptGoogleIdToken', () => {
  it('returns null without loading GIS when not configured', async () => {
    delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
    setWindowGoogle(false);

    await expect(gis.promptGoogleIdToken()).resolves.toBeNull();
    expect((global as any).document.createElement).not.toHaveBeenCalled();
  });

  it('loads the GIS script and resolves with the id_token from the callback', async () => {
    setWindowGoogle(false);

    const promise = gis.promptGoogleIdToken();
    await flush();

    expect(createdScript).not.toBeNull();
    expect(appendChild).toHaveBeenCalledWith(createdScript);
    expect(createdScript!.src).toBe(GIS_SRC);
    // Script not yet "loaded": GIS API must not have been touched.
    expect(fakeGis.initialize).not.toHaveBeenCalled();

    // Simulate the GIS script defining window.google.accounts.id, then loading.
    setWindowGoogle(true);
    createdScript!.onload!();
    await flush();

    expect(fakeGis.initialize).toHaveBeenCalledWith(
      expect.objectContaining({ client_id: CLIENT_ID })
    );
    expect(fakeGis.prompt).toHaveBeenCalledTimes(1);

    capturedCallback!({ credential: 'id-token-123' });
    await expect(promise).resolves.toBe('id-token-123');
  });

  it('resolves null when the credential response has no credential', async () => {
    setWindowGoogle(false);

    const promise = gis.promptGoogleIdToken();
    await flush();
    setWindowGoogle(true);
    createdScript!.onload!();
    await flush();

    capturedCallback!({});
    await expect(promise).resolves.toBeNull();
  });

  it('does not append a script when GIS is already loaded', async () => {
    setWindowGoogle(true);

    const promise = gis.promptGoogleIdToken();
    await flush();

    expect(appendChild).not.toHaveBeenCalled();
    expect(fakeGis.initialize).toHaveBeenCalled();

    capturedCallback!({ credential: 'tok' });
    await expect(promise).resolves.toBe('tok');
  });

  it('resolves null when the script loads but window.google.accounts.id is absent', async () => {
    setWindowGoogle(false);

    const promise = gis.promptGoogleIdToken();
    await flush();

    // Script "loads" but never defines the GIS API.
    createdScript!.onload!();
    await expect(promise).resolves.toBeNull();
    expect(fakeGis.initialize).not.toHaveBeenCalled();
  });

  it('resolves null when the GIS script fails to load', async () => {
    setWindowGoogle(false);

    const promise = gis.promptGoogleIdToken();
    await flush();

    createdScript!.onerror!();
    await expect(promise).resolves.toBeNull();
  });

  it.each([
    ['isNotDisplayed', { isNotDisplayed: () => true }],
    ['isSkippedMoment', { isSkippedMoment: () => true }],
    ['isDismissedMoment', { isDismissedMoment: () => true }],
  ])('resolves null when the prompt reports %s', async (_name, notification) => {
    setWindowGoogle(true);

    const promise = gis.promptGoogleIdToken();
    await flush();

    capturedListener!(notification);
    await expect(promise).resolves.toBeNull();
  });

  it('does not settle on unrelated prompt notifications', async () => {
    setWindowGoogle(true);

    const promise = gis.promptGoogleIdToken();
    await flush();

    capturedListener!({
      isNotDisplayed: () => false,
      isSkippedMoment: () => false,
      isDismissedMoment: () => false,
    });

    capturedCallback!({ credential: 'late-token' });
    await expect(promise).resolves.toBe('late-token');
  });

  it('resolves null after the 120s timeout', async () => {
    jest.useFakeTimers();
    setWindowGoogle(true);

    const promise = gis.promptGoogleIdToken();
    await flush();

    jest.advanceTimersByTime(120_000);
    await expect(promise).resolves.toBeNull();
  });

  it('reuses the cached GIS API on subsequent prompts', async () => {
    setWindowGoogle(true);

    const first = gis.promptGoogleIdToken();
    await flush();
    capturedCallback!({ credential: 'token-1' });
    await expect(first).resolves.toBe('token-1');

    const second = gis.promptGoogleIdToken();
    await flush();

    // Same GIS instance, no second script load, initialize/prompt run again.
    expect(appendChild).not.toHaveBeenCalled();
    expect(fakeGis.initialize).toHaveBeenCalledTimes(2);
    capturedCallback!({ credential: 'token-2' });
    await expect(second).resolves.toBe('token-2');
  });

  it('ignores notifications after the credential callback already settled', async () => {
    setWindowGoogle(true);

    const promise = gis.promptGoogleIdToken();
    await flush();

    capturedCallback!({ credential: 'first-token' });
    capturedListener!({ isDismissedMoment: () => true });

    await expect(promise).resolves.toBe('first-token');
  });
});
