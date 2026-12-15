import firebase from 'firebase/compat/app';
import 'firebase/compat/auth';
import 'firebase/compat/firestore';
import { ChatMessage, RecurringRule, Transaction, TransactionFilter, User } from '@/types';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

const app = firebase.initializeApp(firebaseConfig);
const auth = firebase.auth(app);
const firestore = firebase.firestore(app);

function toDate(timestamp: unknown): Date {
  if (!timestamp) return new Date();
  if (timestamp instanceof Date) return timestamp;
  if (
    typeof timestamp === 'object' &&
    timestamp !== null &&
    'toDate' in timestamp &&
    typeof (timestamp as any).toDate === 'function'
  ) {
    return (timestamp as any).toDate();
  }
  return new Date(timestamp as any);
}

function toRecurringRule(docSnapshot: firebase.firestore.QueryDocumentSnapshot): RecurringRule {
  const data = docSnapshot.data();
  return {
    id: docSnapshot.id,
    ...data,
    anchorDate: toDate(data.anchorDate),
    lastDate: data.lastDate ? toDate(data.lastDate) : null,
    createdAt: toDate(data.createdAt),
  } as RecurringRule;
}

class FirebaseService {
  private static instance: FirebaseService;
  private initialized: boolean = false;

  private constructor() {}

  static getInstance(): FirebaseService {
    if (!FirebaseService.instance) {
      FirebaseService.instance = new FirebaseService();
    }
    return FirebaseService.instance;
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;
  }

  async signUp(email: string, password: string): Promise<User> {
    const userCredential = await auth.createUserWithEmailAndPassword(email, password);
    if (!userCredential.user) throw new Error('User creation failed - no user returned');
    const user: User = {
      id: userCredential.user.uid,
      email: userCredential.user.email || '',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    return user;
  }

  async signIn(email: string, password: string): Promise<User> {
    const userCredential = await auth.signInWithEmailAndPassword(email, password);
    if (!userCredential.user) throw new Error('Sign in failed - no user returned');
    const user: User = {
      id: userCredential.user.uid,
      email: userCredential.user.email || '',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    return user;
  }

  async signInWithGooglePopup(): Promise<User> {
    const provider = new firebase.auth.GoogleAuthProvider();
    const userCredential = await auth.signInWithPopup(provider);
    if (!userCredential.user) throw new Error('Google sign in failed - no user returned');
    return this.toUser(userCredential.user);
  }

  async signInWithGoogleRedirect(): Promise<void> {
    const provider = new firebase.auth.GoogleAuthProvider();
    await auth.signInWithRedirect(provider);
  }

  async getGoogleRedirectResult(): Promise<User | null> {
    const result = await auth.getRedirectResult();
    return result?.user ? this.toUser(result.user) : null;
  }

  async signInWithGoogleIdToken(idToken: string): Promise<User> {
    const credential = firebase.auth.GoogleAuthProvider.credential(idToken);
    const userCredential = await auth.signInWithCredential(credential);
    if (!userCredential.user) throw new Error('Google sign in failed - no user returned');
    return this.toUser(userCredential.user);
  }

  private toUser(firebaseUser: firebase.User): User {
    return {
      id: firebaseUser.uid,
      email: firebaseUser.email || '',
      displayName: firebaseUser.displayName || undefined,
      photoURL: firebaseUser.photoURL || undefined,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  async signOut(): Promise<void> {
    await auth.signOut();
  }

  onAuthStateChanged(callback: (user: User | null) => void): () => void {
    return auth.onAuthStateChanged((firebaseUser) => {
      if (firebaseUser) {
        const user: User = {
          id: firebaseUser.uid,
          email: firebaseUser.email || '',
          displayName: firebaseUser.displayName || undefined,
          photoURL: firebaseUser.photoURL || undefined,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        callback(user);
      } else {
        callback(null);
      }
    });
  }

  async addTransaction(
    transaction: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<Transaction> {
    const docRef = await firestore.collection('transactions').add({
      ...transaction,
      date: firebase.firestore.Timestamp.fromDate(transaction.date),
      createdAt: firebase.firestore.Timestamp.now(),
      updatedAt: firebase.firestore.Timestamp.now(),
    });

    return {
      ...transaction,
      id: docRef.id,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  async updateTransaction(id: string, updates: Partial<Transaction>): Promise<void> {
    await firestore
      .collection('transactions')
      .doc(id)
      .update({
        ...updates,
        date: updates.date ? firebase.firestore.Timestamp.fromDate(updates.date) : undefined,
        updatedAt: firebase.firestore.Timestamp.now(),
      });
  }

  async deleteTransaction(id: string): Promise<void> {
    await firestore.collection('transactions').doc(id).delete();
  }

  async getTransactions(filter: TransactionFilter): Promise<Transaction[]> {
    let query: firebase.firestore.Query = firestore.collection('transactions');

    if (filter.userId) {
      query = query.where('userId', '==', filter.userId);
    }

    if (filter.type) {
      query = query.where('type', '==', filter.type);
    }

    const querySnapshot = await query.get();

    return querySnapshot.docs.map((docSnapshot) => {
      const data = docSnapshot.data();
      return {
        id: docSnapshot.id,
        ...data,
        date: toDate(data.date),
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      } as Transaction;
    });
  }

  subscribeToTransactions(
    filter: TransactionFilter,
    callback: (transactions: Transaction[]) => void
  ): () => void {
    let query: firebase.firestore.Query = firestore.collection('transactions');

    if (filter.userId) {
      query = query.where('userId', '==', filter.userId);
    }

    if (filter.type) {
      query = query.where('type', '==', filter.type);
    }

    return query.onSnapshot((querySnapshot) => {
      const transactions = querySnapshot.docs.map((docSnapshot) => {
        const data = docSnapshot.data();
        return {
          id: docSnapshot.id,
          ...data,
          date: toDate(data.date),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        } as Transaction;
      });
      callback(transactions);
    });
  }

  /** Writes a transaction under a chosen id; writing the same id twice does not duplicate it. */
  async setTransaction(
    id: string,
    transaction: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<void> {
    await firestore
      .collection('transactions')
      .doc(id)
      .set({
        ...transaction,
        date: firebase.firestore.Timestamp.fromDate(transaction.date),
        createdAt: firebase.firestore.Timestamp.now(),
        updatedAt: firebase.firestore.Timestamp.now(),
      });
  }

  async addRecurringRule(rule: Omit<RecurringRule, 'id' | 'createdAt'>): Promise<RecurringRule> {
    const docRef = await firestore.collection('recurringRules').add({
      ...rule,
      anchorDate: firebase.firestore.Timestamp.fromDate(rule.anchorDate),
      lastDate: rule.lastDate ? firebase.firestore.Timestamp.fromDate(rule.lastDate) : null,
      createdAt: firebase.firestore.Timestamp.now(),
    });
    return { ...rule, id: docRef.id, createdAt: new Date() };
  }

  /** Active recurring rules of a user. */
  async getRecurringRules(userId: string): Promise<RecurringRule[]> {
    const snapshot = await firestore
      .collection('recurringRules')
      .where('userId', '==', userId)
      .where('active', '==', true)
      .get();
    return snapshot.docs.map(toRecurringRule);
  }

  /** Live list of all the user's recurring rules, active and stopped. */
  subscribeToRecurringRules(
    userId: string,
    callback: (rules: RecurringRule[]) => void
  ): () => void {
    return firestore
      .collection('recurringRules')
      .where('userId', '==', userId)
      .onSnapshot((snapshot) => callback(snapshot.docs.map(toRecurringRule)));
  }

  async updateRecurringRule(
    id: string,
    updates: Partial<
      Pick<RecurringRule, 'active' | 'lastDate' | 'frequency' | 'template' | 'anchorDate'>
    >
  ): Promise<void> {
    const data: Record<string, unknown> = { ...updates };
    if (updates.lastDate) data.lastDate = firebase.firestore.Timestamp.fromDate(updates.lastDate);
    if (updates.anchorDate) {
      data.anchorDate = firebase.firestore.Timestamp.fromDate(updates.anchorDate);
    }
    await firestore.collection('recurringRules').doc(id).update(data);
  }

  /** One rule, or null if it no longer exists. */
  async getRecurringRule(id: string): Promise<RecurringRule | null> {
    const snapshot = await firestore.collection('recurringRules').doc(id).get();
    if (!snapshot.exists) return null;
    return toRecurringRule(snapshot as firebase.firestore.QueryDocumentSnapshot);
  }

  /** Ids of the transactions a recurring rule has created. */
  async getRecurringCopyIds(userId: string, ruleId: string): Promise<string[]> {
    const snapshot = await firestore
      .collection('transactions')
      .where('userId', '==', userId)
      .where('recurringId', '==', ruleId)
      .get();
    return snapshot.docs.map((d) => d.id);
  }

  /** Writes many transactions under chosen ids, in batches (Firestore allows 500 per batch). */
  async setTransactions(
    entries: { id: string; transaction: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'> }[]
  ): Promise<void> {
    const CHUNK = 450;
    for (let i = 0; i < entries.length; i += CHUNK) {
      const batch = firestore.batch();
      const now = firebase.firestore.Timestamp.now();
      for (const { id, transaction } of entries.slice(i, i + CHUNK)) {
        batch.set(firestore.collection('transactions').doc(id), {
          ...transaction,
          date: firebase.firestore.Timestamp.fromDate(transaction.date),
          createdAt: now,
          updatedAt: now,
        });
      }
      await batch.commit();
    }
  }

  /** Deletes many transactions in batches (Firestore allows 500 writes per batch). */
  async deleteTransactions(ids: string[]): Promise<void> {
    const CHUNK = 450;
    for (let i = 0; i < ids.length; i += CHUNK) {
      const batch = firestore.batch();
      for (const id of ids.slice(i, i + CHUNK)) {
        batch.delete(firestore.collection('transactions').doc(id));
      }
      await batch.commit();
    }
  }

  /** Deletes the rule document only; services/recurring removes its copies first. */
  async deleteRecurringRule(id: string): Promise<void> {
    await firestore.collection('recurringRules').doc(id).delete();
  }

  async addChatMessage(message: Omit<ChatMessage, 'id' | 'timestamp'>): Promise<ChatMessage> {
    const docRef = await firestore.collection('chatMessages').add({
      ...message,
      timestamp: firebase.firestore.Timestamp.now(),
    });

    return {
      ...message,
      id: docRef.id,
      timestamp: new Date(),
    };
  }

  subscribeToChatMessages(userId: string, callback: (messages: ChatMessage[]) => void): () => void {
    const query = firestore.collection('chatMessages').where('userId', '==', userId);

    return query.onSnapshot((querySnapshot) => {
      const messages = querySnapshot.docs.map((docSnapshot) => {
        const data = docSnapshot.data();
        return {
          id: docSnapshot.id,
          ...data,
          timestamp: toDate(data.timestamp),
        } as ChatMessage;
      });
      callback(messages);
    });
  }
}

export default FirebaseService.getInstance();
