// Transaction types
export interface Transaction {
  id: string;
  userId: string;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  description: string;
  date: Date;
  createdAt: Date;
  updatedAt: Date;
  userText?: string;
  /** Set when the transaction belongs to a recurring rule (the first one or a generated copy). */
  recurringId?: string;
  recurrence?: RecurrenceFrequency;
}

export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly';

export interface RecurringTemplate {
  type: 'income' | 'expense';
  amount: number;
  category: string;
  description: string;
  userText?: string;
}

export interface RecurringRule {
  id: string;
  userId: string;
  frequency: RecurrenceFrequency;
  active: boolean;
  /** The first occurrence; monthly rules keep its day of month. */
  anchorDate: Date;
  /** The latest occurrence already saved as a transaction; null until the first one is. */
  lastDate: Date | null;
  template: RecurringTemplate;
  createdAt: Date;
}

export interface User {
  id: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ChatMessage {
  id: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export interface TransactionFilter {
  userId?: string;
  type?: 'income' | 'expense';
  category?: string;
  startDate?: Date;
  endDate?: Date;
  searchTerm?: string;
}

export interface TransactionSyncStatus {
  isOnline: boolean;
  lastSyncTime?: Date;
  pendingTransactions: Transaction[];
}

export interface DeviceUser {
  deviceId: string;
  userId: string;
  email: string;
  displayName?: string;
  loggedInAt: Date;
}

export interface InvoiceGroup {
  id: string;
  name: string;
  transactions: Transaction[];
  totalAmount: number;
  createdAt: Date;
}

export interface InvoicePreviewState {
  isVisible: boolean;
  invoiceData?: InvoiceGroup;
  previewUrl?: string;
}

export type TransactionType = 'income' | 'expense';
export type FilterType = 'month' | 'year' | 'custom';

export interface MonthlyTotal {
  month: number;
  income: number;
  expense: number;
  net: number;
}

export interface AITransaction {
  description: string;
  amount: number;
  category: string;
  type: 'income' | 'expense';
  date: string;
}

export interface AIParseResult {
  transactions: AITransaction[];
  followUpQuestion?: string;
  rawResponse: string;
}

export interface PendingConfirmation {
  id: string;
  transactions: AITransaction[];
}
