import { create } from 'zustand';
import { TOUR_STEPS, getTourEveryLogin, markTourSeen, setTourEveryLogin } from '@utils/tour';

interface TourStore {
  active: boolean;
  step: number;
  userId: string | null;
  everyLogin: boolean;
  start: (userId: string) => void;
  next: () => void;
  back: () => void;
  finish: () => Promise<void>;
  loadEveryLogin: () => Promise<void>;
  setEveryLogin: (enabled: boolean) => Promise<void>;
}

export const useTourStore = create<TourStore>((set, get) => ({
  active: false,
  step: 0,
  userId: null,
  everyLogin: false,

  start: (userId: string) => {
    set({ active: true, step: 0, userId });
  },

  next: () => {
    set((state) => ({ step: Math.min(state.step + 1, TOUR_STEPS.length - 1) }));
  },

  back: () => {
    set((state) => ({ step: Math.max(state.step - 1, 0) }));
  },

  finish: async () => {
    const { userId } = get();
    set({ active: false, step: 0 });
    if (userId) {
      await markTourSeen(userId).catch(() => {});
    }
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
