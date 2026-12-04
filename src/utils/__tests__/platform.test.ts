import { isMobileDevice } from '@utils/platform';

describe('isMobileDevice', () => {
  const setUserAgent = (ua: string) => {
    Object.defineProperty(global.navigator, 'userAgent', {
      value: ua,
      configurable: true,
    });
  };

  const setTouch = (coarse: boolean, maxTouchPoints: number) => {
    Object.defineProperty(global.navigator, 'maxTouchPoints', {
      value: maxTouchPoints,
      configurable: true,
    });
    Object.defineProperty(global.window, 'matchMedia', {
      value: jest.fn().mockImplementation((query: string) => ({
        matches: query === '(pointer: coarse)' ? coarse : false,
      })),
      configurable: true,
    });
  };

  afterEach(() => {
    setUserAgent('');
    setTouch(false, 0);
  });

  it('returns true for iPhone user agents', () => {
    setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15');
    expect(isMobileDevice()).toBe(true);
  });

  it('returns true for Android user agents', () => {
    setUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36');
    expect(isMobileDevice()).toBe(true);
  });

  it('returns false for desktop user agents', () => {
    setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36'
    );
    expect(isMobileDevice()).toBe(false);
  });

  it('returns true for desktop UA on a touch-first device (iPadOS desktop mode)', () => {
    setUserAgent(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15'
    );
    setTouch(true, 5);
    expect(isMobileDevice()).toBe(true);
  });

  it('returns false for desktop UA on a fine-pointer device', () => {
    setUserAgent(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15'
    );
    setTouch(false, 0);
    expect(isMobileDevice()).toBe(false);
  });

  it('returns false when navigator is unavailable', () => {
    const original = global.navigator;
    // @ts-expect-error simulate non-DOM environment
    delete global.navigator;
    expect(isMobileDevice()).toBe(false);
    global.navigator = original;
  });
});
