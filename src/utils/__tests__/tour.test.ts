import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  NEXT_TOUR,
  TOURS,
  TOUR_STEPS,
  TRANSACTION_TOUR_STEPS,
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

  it('the Manage transactions guide is hands-on: Create, Update, Delete, then All set', () => {
    expect(TRANSACTION_TOUR_STEPS.map((s) => s.waitFor)).toEqual([
      'add-opened',
      'transaction-added',
      'edit-opened',
      'transaction-updated',
      'transaction-deleted',
      undefined,
    ]);
    expect(TRANSACTION_TOUR_STEPS.map((s) => s.where ?? 'screen')).toEqual([
      'day-modal',
      'day-modal',
      'day-modal',
      'edit',
      'day-modal',
      'screen',
    ]);
    expect(TRANSACTION_TOUR_STEPS.every((s) => s.tab === 'Transactions')).toBe(true);
    expect(TRANSACTION_TOUR_STEPS[4].deleteFallback).toBe(true);
  });

  it('the guide has no example transaction phrases', () => {
    const allText = TRANSACTION_TOUR_STEPS.flatMap((s) => [s.text, s.hint, s.closedText ?? '']);
    expect(allText.join(' ')).not.toMatch(/"|\d+k\b/);
  });

  it('cancelling goes back: closing the day while typing, or leaving Edit without saving', () => {
    expect(TRANSACTION_TOUR_STEPS[1].backTo).toEqual({ on: 'day-closed', step: 0 });
    expect(TRANSACTION_TOUR_STEPS[3].backTo).toEqual({ on: 'edit-closed', step: 2 });
  });

  it('chains the basics tour into the Manage transactions tour, which is the last', () => {
    expect(TOURS.basics.steps).toBe(TOUR_STEPS);
    expect(TOURS.transactions).toEqual({
      title: 'Manage transactions',
      steps: TRANSACTION_TOUR_STEPS,
    });
    expect(NEXT_TOUR.basics).toBe('transactions');
    expect(NEXT_TOUR.transactions).toBeUndefined();
  });
});
