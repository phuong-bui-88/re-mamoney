import { create } from 'zustand';
import {
  NEXT_TOUR,
  TOURS,
  TourEvent,
  TourId,
  getTourEveryLogin,
  markTourSeen,
  setTourEveryLogin,
} from '@utils/tour';

/** Events about one transaction: after the user creates theirs, only that one counts. */
const TARGETED_EVENTS: TourEvent[] = ['edit-opened', 'transaction-updated', 'transaction-deleted'];

interface TourStore {
  active: boolean;
  tour: TourId;
  step: number;
  userId: string | null;
  everyLogin: boolean;
  /** The transaction the user created during the hands-on guide. */
  targetId: string | null;
  /** Whether a day window (DayTransactionsModal) is open. */
  dayOpen: boolean;
  start: (userId: string, tour?: TourId) => void;
  next: () => void;
  back: () => void;
  /** Done on the last step: start the next tour if there is one, otherwise finish. */
  done: () => Promise<void>;
  /** End the tour (Skip, or Done on the last tour) and mark the account as seen. */
  finish: () => Promise<void>;
  /** Screens report what the user did; a hands-on step moves on when its event arrives. */
  notify: (event: TourEvent, id?: string) => void;
  loadEveryLogin: () => Promise<void>;
  setEveryLogin: (enabled: boolean) => Promise<void>;
}

export const useTourStore = create<TourStore>((set, get) => ({
  active: false,
  tour: 'basics',
  step: 0,
  userId: null,
  everyLogin: false,
  targetId: null,
  dayOpen: false,

  start: (userId: string, tour: TourId = 'basics') => {
    set({ active: true, tour, step: 0, userId, targetId: null });
  },

  next: () => {
    set((state) => ({
      step: Math.min(state.step + 1, TOURS[state.tour].steps.length - 1),
    }));
  },

  back: () => {
    set((state) => ({ step: Math.max(state.step - 1, 0) }));
  },

  done: async (): Promise<void> => {
    const nextTour = NEXT_TOUR[get().tour];
    if (nextTour) {
      set({ tour: nextTour, step: 0, targetId: null });
      return;
    }
    await get().finish();
  },

  finish: async () => {
    const { userId } = get();
    set({ active: false, tour: 'basics', step: 0, targetId: null });
    if (userId) {
      await markTourSeen(userId).catch(() => {});
    }
  },

  notify: (event: TourEvent, id?: string): void => {
    if (event === 'day-opened') set({ dayOpen: true });
    if (event === 'day-closed') set({ dayOpen: false });

    const { active, tour, step, targetId } = get();
    if (!active) return;
    const current = TOURS[tour].steps[step];
    if (!current) return;

    if (current.backTo?.on === event) {
      set({ step: current.backTo.step });
      return;
    }
    if (current.waitFor !== event) return;
    if (TARGETED_EVENTS.includes(event) && targetId && id !== targetId) return;

    set({
      step: Math.min(step + 1, TOURS[tour].steps.length - 1),
      ...(event === 'transaction-added' && id ? { targetId: id } : {}),
    });
  },

  loadEveryLogin: async () => {
    try {
      set({ everyLogin: await getTourEveryLogin() });
    } catch {
      // Storage unavailable: keep the default (off).
    }
  },

  setEveryLogin: async (enabled: boolean) => {
    set({ everyLogin: enabled });
    await setTourEveryLogin(enabled).catch(() => {});
  },
}));
