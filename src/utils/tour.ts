import AsyncStorage from '@react-native-async-storage/async-storage';

export const TOUR_SEEN_KEY_PREFIX = '@mamoney_tour_seen_';
export const TOUR_EVERY_LOGIN_KEY = '@mamoney_tour_every_login';

export type TourTab = 'Dashboard' | 'Transactions' | 'Settings';

/** Things the user really does in the app; hands-on tour steps wait for one of them. */
export type TourEvent =
  | 'day-opened'
  | 'day-closed'
  | 'add-opened'
  | 'transaction-added'
  | 'edit-opened'
  | 'edit-closed'
  | 'transaction-updated'
  | 'transaction-deleted';

/** Where a step's instruction is drawn: the tab card, inside the day window, on the Add or Edit screen. */
export type TourPlace = 'screen' | 'day-modal' | 'add' | 'edit';

export interface TourStep {
  tab: TourTab;
  text: string;
  hint: string;
  /** Hands-on step: no Next button; the step moves on when the user does this. */
  waitFor?: TourEvent;
  /** Defaults to 'screen'. */
  where?: TourPlace;
  /** For 'day-modal' steps: what the tab card says while no day window is open. */
  closedText?: string;
  /** Go back to an earlier step when this happens (e.g. the user cancels half way). */
  backTo?: { on: TourEvent; step: number };
  /** Show "Can't swipe? Delete it here" under the instruction. */
  deleteFallback?: boolean;
}

export const TOUR_STEPS: TourStep[] = [
  {
    tab: 'Dashboard',
    text: 'This is your Monthly Net: income minus expenses for each month. Tap a bar to see that month.',
    hint: 'Use the year pill to change year, and the chart button to switch bar ↔ line.',
  },
  {
    tab: 'Dashboard',
    text: 'Tap the green + button to add a transaction. Just type it the way you would say it.',
    hint: 'Try "Coffee 30k yesterday" or "Salary 15m".',
  },
  {
    tab: 'Transactions',
    text: 'The calendar shows every day of the month. Tap a day to see or add its transactions.',
    hint: 'Swipe the calendar left or right to change month.',
  },
  {
    tab: 'Settings',
    text: 'Switch between accounts on this device and sign out here. You can replay this tour any time.',
    hint: 'Turn on "Show tour on every login" to see the tour each time you sign in.',
  },
];

/**
 * Second tour, started by Done on the first one. Hands-on: the user creates a real transaction,
 * updates that same transaction, then deletes it. Each step waits for the real action.
 */
export const TRANSACTION_TOUR_STEPS: TourStep[] = [
  {
    tab: 'Transactions',
    text: 'Create: tap Add to open the Add Transaction screen.',
    closedText: 'Create: tap any day on the calendar.',
    hint: 'Type it the way you would say it — it is saved on the day you opened.',
    where: 'day-modal',
    waitFor: 'add-opened',
  },
  {
    tab: 'Transactions',
    text: 'Type what you spent or earned, the way you would say it, then tap Send.',
    hint: 'You can also paste a message from your bank with the clipboard button.',
    where: 'add',
    waitFor: 'transaction-added',
    backTo: { on: 'day-opened', step: 0 },
  },
  {
    tab: 'Transactions',
    text: 'Update: this is your transaction. Tap it to open it.',
    closedText: 'Update: tap the same day again to see your transaction.',
    hint: 'Opening a transaction lets you change it.',
    where: 'day-modal',
    waitFor: 'edit-opened',
  },
  {
    tab: 'Transactions',
    text: 'Change the amount, category or date, then tap Save Changes.',
    hint: 'Wrong category? This is where you fix it.',
    where: 'edit',
    waitFor: 'transaction-updated',
    backTo: { on: 'edit-closed', step: 2 },
  },
  {
    tab: 'Transactions',
    text: 'Delete: swipe your transaction to the right to delete it. This cannot be undone.',
    closedText: 'Delete: tap the same day again.',
    hint: 'A deleted transaction is gone for good.',
    where: 'day-modal',
    waitFor: 'transaction-deleted',
    deleteFallback: true,
  },
  {
    tab: 'Transactions',
    text: 'All set! You created, updated and deleted a transaction.',
    hint: 'Replay this guide any time from Settings.',
  },
];

export type TourId = 'basics' | 'transactions';

export interface Tour {
  title?: string;
  steps: TourStep[];
}

export const TOURS: Record<TourId, Tour> = {
  basics: { steps: TOUR_STEPS },
  transactions: { title: 'Manage transactions', steps: TRANSACTION_TOUR_STEPS },
};

/** The tour that starts when the user taps Done on the last step of a tour. */
export const NEXT_TOUR: Partial<Record<TourId, TourId>> = { basics: 'transactions' };

export async function hasSeenTour(userId: string): Promise<boolean> {
  return (await AsyncStorage.getItem(TOUR_SEEN_KEY_PREFIX + userId)) === 'true';
}

export async function markTourSeen(userId: string): Promise<void> {
  await AsyncStorage.setItem(TOUR_SEEN_KEY_PREFIX + userId, 'true');
}

export async function getTourEveryLogin(): Promise<boolean> {
  return (await AsyncStorage.getItem(TOUR_EVERY_LOGIN_KEY)) === 'true';
}

export async function setTourEveryLogin(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(TOUR_EVERY_LOGIN_KEY, enabled ? 'true' : 'false');
}

/** Show the tour on an account's first login on this device, or on every login when enabled. */
export async function shouldShowTour(userId: string): Promise<boolean> {
  if (await getTourEveryLogin()) return true;
  return !(await hasSeenTour(userId));
}
