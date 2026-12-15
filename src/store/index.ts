import { create } from 'zustand';
import { Transaction, User, TransactionFilter, DeviceUser } from '@/types';
import { getMonthStart, getMonthEnd } from '@utils/currency';
import firebaseService from '@services/firebase';
import { authErrorText } from '@utils/authError';
import * as deviceUsersService from '@services/deviceUsers';

function filterByPeriod(
  transactions: Transaction[],
  start?: Date | null,
  end?: Date | null
): Transaction[] {
  if (!start && !end) return [];
  let filtered = [...transactions];
  if (start) {
    filtered = filtered.filter((t) => t.date >= start);
  }
  if (end) {
    const endOfDay = new Date(end);
    endOfDay.setHours(23, 59, 59, 999);
    filtered = filtered.filter((t) => t.date <= endOfDay);
  }
  return filtered;
}

function logRedirectDiagnostics(): void {
  if (typeof window === 'undefined') return;
  console.info('[GoogleSignIn] return URL:', window.location?.href);
  try {
    window.sessionStorage.setItem('__probe__', '1');
    window.sessionStorage.removeItem('__probe__');
    const firebaseKeys = Object.keys(window.sessionStorage).filter((k) =>
      k.toLowerCase().includes('firebase')
    );
    console.info('[GoogleSignIn] sessionStorage OK; firebase keys:', firebaseKeys);
  } catch (error) {
    console.warn('[GoogleSignIn] sessionStorage unavailable:', error);
  }
}

function computeTotals(transactions: Transaction[]) {
  const totalIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  return { totalIncome, totalExpense, balance: totalIncome - totalExpense };
}

interface AuthStore {
  user: User | null;
  selectedUser: User | null;
  savedAccounts: DeviceUser[];
  isLoading: boolean;
  error: string | null;
  signUp: (email: string, password: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: (idToken?: string) => Promise<void>;
  signInWithGoogleRedirect: () => Promise<void>;
  completeGoogleRedirect: () => Promise<void>;
  setError: (message: string | null) => void;
  signOut: () => Promise<void>;
  setUser: (user: User | null) => void;
  setSelectedUser: (user: User | null) => void;
  setSavedAccounts: (accounts: DeviceUser[]) => void;
  switchToAccount: (account: DeviceUser) => void;
  removeDeviceAccount: (userId: string) => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  selectedUser: null,
  savedAccounts: [],
  isLoading: false,
  error: null,

  signUp: async (email: string, password: string) => {
    set({ isLoading: true, error: null });
    try {
      const user = await firebaseService.signUp(email, password);
      set({ user, selectedUser: user, isLoading: false });
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  signIn: async (email: string, password: string) => {
    set({ isLoading: true, error: null });
    try {
      const user = await firebaseService.signIn(email, password);
      set({ user, selectedUser: user, isLoading: false });
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  signInWithGoogle: async (idToken?: string) => {
    set({ isLoading: true, error: null });
    try {
      const user = idToken
        ? await firebaseService.signInWithGoogleIdToken(idToken)
        : await firebaseService.signInWithGooglePopup();
      set({ user, selectedUser: user, isLoading: false });
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  signInWithGoogleRedirect: async () => {
    set({ isLoading: true, error: null });
    // auth.signInWithRedirect never resolves on success — the browser navigates
    // away and returns `new Promise(() => {})`. Attach the rejection handler
    // separately and release isLoading immediately so a failed origin check
    // can't leave the button stuck on a spinner.
    firebaseService.signInWithGoogleRedirect().catch((error) => {
      console.error('[GoogleSignIn] redirect failed', error);
      set({ error: authErrorText(error), isLoading: false });
    });
    set({ isLoading: false });
  },

  completeGoogleRedirect: async () => {
    try {
      logRedirectDiagnostics();
      const user = await firebaseService.getGoogleRedirectResult();
      if (user) {
        set({ user, selectedUser: user, error: null });
      } else {
        console.info('[GoogleSignIn] redirect completed with no user');
      }
    } catch (error) {
      console.error('[GoogleSignIn] redirect result failed', error);
      set({ error: authErrorText(error) });
      throw error;
    }
  },

  setError: (message: string | null) => {
    set({ error: message });
  },

  signOut: async () => {
    set({ isLoading: true, error: null });
    try {
      await firebaseService.signOut();
      set({ user: null, selectedUser: null, isLoading: false });
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  setUser: (user: User | null) => {
    set({ user });
  },

  setSelectedUser: (user: User | null) => {
    set({ selectedUser: user });
  },

  setSavedAccounts: (accounts: DeviceUser[]) => {
    set({ savedAccounts: accounts });
  },

  switchToAccount: (account: DeviceUser) => {
    const now = new Date();
    const selectedUser: User = {
      id: account.userId,
      email: account.email,
      displayName: account.displayName,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    set({ selectedUser });
    useTransactionStore.getState().setSelectedMonth(now.getMonth());
    useTransactionStore.getState().setSelectedYear(now.getFullYear());
  },

  removeDeviceAccount: async (userId: string) => {
    try {
      const { savedAccounts } = useAuthStore.getState();
      const account = savedAccounts.find((a) => a.userId === userId);
      if (account) {
        await deviceUsersService.removeDeviceUser(account.deviceId, userId);
        set({ savedAccounts: savedAccounts.filter((a) => a.userId !== userId) });
      }
    } catch (error) {
      set({ error: (error as Error).message });
      throw error;
    }
  },

  clearError: () => {
    set({ error: null });
  },
}));

/** Leaves out the copies of disabled recurring rules; they stay saved, only hidden. */
function visibleOnly(transactions: Transaction[], hiddenRuleIds: string[]): Transaction[] {
  if (hiddenRuleIds.length === 0) return transactions;
  const hidden = new Set(hiddenRuleIds);
  return transactions.filter((t) => !t.recurringId || !hidden.has(t.recurringId));
}

interface TransactionStore {
  /** Everything Firestore sent, hidden copies included. */
  storedTransactions: Transaction[];
  /** Ids of disabled recurring rules; their copies are left out of every list and total. */
  hiddenRuleIds: string[];
  /** The visible transactions (storedTransactions without hidden copies). */
  allTransactions: Transaction[];
  transactions: Transaction[];
  filter: TransactionFilter;
  periodStart: Date | null;
  periodEnd: Date | null;
  isLoading: boolean;
  error: string | null;
  selectedMonth: number;
  selectedYear: number;
  totalIncome: number;
  totalExpense: number;
  balance: number;

  setSelectedMonth: (month: number) => void;
  setSelectedYear: (year: number) => void;
  setAllTransactions: (transactions: Transaction[]) => void;
  setHiddenRuleIds: (ids: string[]) => void;
  setPeriod: (start: Date, end: Date) => void;
  setTransactions: (transactions: Transaction[]) => void;
  setFilter: (filter: TransactionFilter) => void;
  addTransaction: (
    transaction: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<Transaction>;
  updateTransaction: (id: string, updates: Partial<Transaction>) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  loadTransactions: (filter: TransactionFilter) => Promise<void>;
  clearError: () => void;
}

export const useTransactionStore = create<TransactionStore>((set, get) => ({
  storedTransactions: [],
  hiddenRuleIds: [],
  allTransactions: [],
  transactions: [],
  filter: {},
  selectedMonth: new Date().getMonth(),
  selectedYear: new Date().getFullYear(),
  periodStart: getMonthStart(new Date()),
  periodEnd: getMonthEnd(new Date()),
  isLoading: false,
  error: null,
  totalIncome: 0,
  totalExpense: 0,
  balance: 0,

  setAllTransactions: (storedTransactions: Transaction[]) => {
    const { periodStart, periodEnd, hiddenRuleIds } = get();
    const allTransactions = visibleOnly(storedTransactions, hiddenRuleIds);
    const filtered = filterByPeriod(allTransactions, periodStart, periodEnd);
    const totals = computeTotals(filtered);
    set({ storedTransactions, allTransactions, transactions: filtered, ...totals });
  },

  setHiddenRuleIds: (hiddenRuleIds: string[]) => {
    set({ hiddenRuleIds });
    get().setAllTransactions(get().storedTransactions);
  },

  setPeriod: (start: Date, end: Date) => {
    const { allTransactions } = get();
    const filtered = filterByPeriod(allTransactions, start, end);
    const totals = computeTotals(filtered);
    set({ periodStart: start, periodEnd: end, transactions: filtered, ...totals });
  },

  setTransactions: (transactions: Transaction[]) => {
    const totals = computeTotals(transactions);
    set({ transactions, ...totals });
  },

  setFilter: (filter: TransactionFilter) => {
    set({ filter });
  },

  setSelectedMonth: (month: number) => {
    set({ selectedMonth: month });
  },

  setSelectedYear: (year: number) => {
    set({ selectedYear: year });
  },

  addTransaction: async (transaction: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => {
    set({ isLoading: true, error: null });
    try {
      const newTransaction = await firebaseService.addTransaction(transaction);
      const { storedTransactions } = get();
      const merged = storedTransactions.filter((t) => t.id !== newTransaction.id);
      get().setAllTransactions([...merged, newTransaction]);
      set({ isLoading: false });
      return newTransaction;
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  updateTransaction: async (id: string, updates: Partial<Transaction>) => {
    set({ isLoading: true, error: null });
    try {
      await firebaseService.updateTransaction(id, updates);
      const { storedTransactions } = get();
      const updated = storedTransactions.map((t) => (t.id === id ? { ...t, ...updates } : t));
      get().setAllTransactions(updated);
      set({ isLoading: false });
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  deleteTransaction: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      await firebaseService.deleteTransaction(id);
      const { storedTransactions } = get();
      const filtered = storedTransactions.filter((t) => t.id !== id);
      get().setAllTransactions(filtered);
      set({ isLoading: false });
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  loadTransactions: async (filter: TransactionFilter) => {
    set({ isLoading: true, error: null });
    try {
      const transactions = await firebaseService.getTransactions(filter);
      const existingMap = new Map(get().storedTransactions.map((t) => [t.id, t]));
      for (const tx of transactions) {
        existingMap.set(tx.id, tx);
      }
      get().setAllTransactions(Array.from(existingMap.values()));
      set({ isLoading: false });
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  clearError: () => {
    set({ error: null });
  },
}));
