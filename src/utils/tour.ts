import AsyncStorage from '@react-native-async-storage/async-storage';

export const TOUR_SEEN_KEY_PREFIX = '@mamoney_tour_seen_';
export const TOUR_EVERY_LOGIN_KEY = '@mamoney_tour_every_login';

export type TourTab = 'Dashboard' | 'Transactions' | 'Settings';

export interface TourStep {
  tab: TourTab;
  text: string;
  hint: string;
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
