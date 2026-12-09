import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  TOUR_STEPS,
  getTourEveryLogin,
  hasSeenTour,
  markTourSeen,
  setTourEveryLogin,
  shouldShowTour,
} from '@utils/tour';

jest.mock('@react-native-async-storage/async-storage', () => {
  const store: Record<string, string> = {};
  return {
    __store: store,
    getItem: jest.fn((key: string) => Promise.resolve(store[key] ?? null)),
    setItem: jest.fn((key: string, value: string) => {
      store[key] = value;
      return Promise.resolve();
    }),
  };
});

const store = (AsyncStorage as unknown as { __store: Record<string, string> }).__store;

beforeEach(() => {
  Object.keys(store).forEach((key) => delete store[key]);
  jest.clearAllMocks();
});

describe('tour storage', () => {
  it('shows the tour on an account first login', async () => {
    expect(await shouldShowTour('u1')).toBe(true);
  });

  it('does not show the tour once the account has seen it', async () => {
    await markTourSeen('u1');
    expect(await hasSeenTour('u1')).toBe(true);
    expect(await shouldShowTour('u1')).toBe(false);
  });

  it('shows the tour to a seen account when every login is on', async () => {
    await markTourSeen('u1');
    await setTourEveryLogin(true);
    expect(await shouldShowTour('u1')).toBe(true);
  });

  it('keeps the seen flag separate for each account', async () => {
    await markTourSeen('u1');
    expect(await shouldShowTour('u2')).toBe(true);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('@mamoney_tour_seen_u1', 'true');
  });

  it('saves and reads back the every-login setting', async () => {
    expect(await getTourEveryLogin()).toBe(false);
    await setTourEveryLogin(true);
    expect(await getTourEveryLogin()).toBe(true);
    await setTourEveryLogin(false);
    expect(await getTourEveryLogin()).toBe(false);
  });

  it('walks the core flow: Dashboard, Dashboard, Transactions, Settings', () => {
    expect(TOUR_STEPS.map((s) => s.tab)).toEqual([
      'Dashboard',
      'Dashboard',
      'Transactions',
      'Settings',
    ]);
  });
});
