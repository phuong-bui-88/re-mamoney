import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  Animated,
} from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import * as Clipboard from 'expo-clipboard';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { useTransactionStore, useAuthStore } from '@store/index';
import { useTourStore } from '@store/tourStore';
import { parseTransactionMessage } from '@services/aiTransactionParser';
import { parseLocalTransactions } from '@utils/localTransactionParser';
import firebaseService from '@services/firebase';
import { parseDate } from '@utils/dateParser';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { formatCurrency, formatDate } from '@utils/currency';
import {
  CATEGORY_ICONS,
  CATEGORY_LABELS,
  CATEGORY_COLORS,
  FALLBACK_COLORS,
  INCOME_CATEGORIES,
} from '@utils/categories';
import type { TransactionType } from '@/types';
import { C } from '@theme/colors';
import { transItemStyles } from '@styles/index';
import { useWebKeyboard } from '@utils/useWebKeyboard';
import TourHint from '@components/TourHint';
import { keepInputFocusProps } from '@utils/keepInputFocus';
import { getCardWindow, findMatchingLineIndices, RawLinesWindow } from '@utils/rawLinesWindow';

interface FeedItem {
  id: string;
  kind: 'stored' | 'error';
  description?: string;
  amount?: number;
  type?: 'income' | 'expense';
  category?: string;
  date?: Date;
  userText?: string;
  errorMessage?: string;
  recurringId?: string;
}

/** Force the user-chosen type onto a parsed transaction; income needs an income category. */
export function applyType<T extends { type: TransactionType; category: string }>(
  tx: T,
  txType: TransactionType
): T {
  const category =
    txType === 'income' && !(INCOME_CATEGORIES as readonly string[]).includes(tx.category)
      ? 'other'
      : tx.category;
  return { ...tx, type: txType, category };
}

interface FeedSegment {
  kind: 'single' | 'group';
  items: FeedItem[];
  userText: string;
  totalAmount: number;
}

export default function AddTransactionScreen(): React.ReactElement {
  const [inputText, setInputText] = useState('');
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [txType, setTxType] = useState<TransactionType>('expense');
  const isIncome = txType === 'income';
  const [inputHeight, setInputHeight] = useState(INPUT_MIN_HEIGHT);
  const scrollRef = useRef<ScrollView>(null);
  const scrollToEndOnFocus = useRef(false);
  const inputRef = useRef<TextInput>(null);
  const prevLoading = useRef(isLoading);
  const feedIdCounter = useRef(0);
  const navigation = useNavigation();
  const route = useRoute();
  const routeDate = (route.params as { date?: string } | undefined)?.date;
  const defaultDate = useMemo(() => (routeDate ? new Date(routeDate) : null), [routeDate]);
  const { keyboardOpen } = useWebKeyboard();

  const { selectedUser } = useAuthStore();
  const { allTransactions } = useTransactionStore();

  useEffect(() => {
    const threeDaysAgo = new Date();
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
    threeDaysAgo.setHours(0, 0, 0, 0);

    // Window is by creation time, not the editable transaction date: an entry
    // back-dated onto an old day still shows, and an old entry stays hidden.
    const targetDay = defaultDate && !isNaN(defaultDate.getTime()) ? defaultDate : null;
    const items: FeedItem[] = [...allTransactions]
      .filter(
        (tx) =>
          tx.createdAt >= threeDaysAgo ||
          (targetDay !== null &&
            tx.date.getFullYear() === targetDay.getFullYear() &&
            tx.date.getMonth() === targetDay.getMonth() &&
            tx.date.getDate() === targetDay.getDate())
      )
      .sort(
        (a, b) =>
          a.createdAt.getTime() - b.createdAt.getTime() || a.date.getTime() - b.date.getTime()
      )
      .map((tx) => ({
        id: tx.id,
        kind: 'stored' as const,
        description: tx.description,
        amount: tx.amount,
        type: tx.type,
        category: tx.category,
        date: tx.date,
        userText: tx.userText,
        recurringId: tx.recurringId,
      }));
    setFeed(items);
  }, [allTransactions, defaultDate]);

  const scrollFeedToEnd = useCallback(() => {
    scrollRef.current?.scrollToEnd({ animated: false });
  }, []);

  useFocusEffect(
    useCallback(() => {
      scrollToEndOnFocus.current = true;
      const timeout = setTimeout(() => {
        if (scrollToEndOnFocus.current) {
          scrollFeedToEnd();
        }
      }, 100);
      return () => {
        scrollToEndOnFocus.current = false;
        clearTimeout(timeout);
      };
    }, [scrollFeedToEnd])
  );

  useEffect(() => {
    const keyboardDidShow = Keyboard.addListener('keyboardDidShow', () => {
      setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      }, 300);
    });
    return () => keyboardDidShow.remove();
  }, []);

  useEffect(() => {
    if (prevLoading.current && !isLoading) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 150);
    }
    prevLoading.current = isLoading;
  }, [isLoading]);

  const todaySpent = useMemo(() => {
    const now = new Date();
    return allTransactions
      .filter(
        (tx) =>
          tx.date.getDate() === now.getDate() &&
          tx.date.getMonth() === now.getMonth() &&
          tx.date.getFullYear() === now.getFullYear()
      )
      .reduce((sum, tx) => {
        return tx.type === 'expense' ? sum + tx.amount : sum - tx.amount;
      }, 0);
  }, [allTransactions]);

  const { matchIndices, windows, segments } = useMemo(() => {
    const matchMap: Record<string, number> = {};
    const windowMap: Record<string, RawLinesWindow> = {};
    const segs: FeedSegment[] = [];
    let group: FeedItem[] = [];
    let groupKey = '';

    const flush = (): void => {
      if (group.length === 0) return;
      const rawLines = group[0].userText!.split('\n').filter((l) => l.trim());
      const indices = findMatchingLineIndices(group, rawLines);
      let prevMatch = -1;
      group.forEach((item, i) => {
        const match = indices[i];
        matchMap[item.id] = match;
        windowMap[item.id] = getCardWindow(rawLines, match, prevMatch);
        if (match >= 0) {
          prevMatch = match;
        }
      });
      const totalAmount = group.reduce((sum, item) => {
        return item.type === 'expense' ? sum + (item.amount || 0) : sum - (item.amount || 0);
      }, 0);
      segs.push({
        kind: group.length >= 2 && rawLines.length >= 2 ? 'group' : 'single',
        items: group,
        userText: groupKey,
        totalAmount,
      });
      group = [];
    };

    for (const item of feed) {
      if (item.kind === 'stored' && item.userText) {
        if (item.userText !== groupKey) {
          flush();
          groupKey = item.userText;
        }
        group.push(item);
      } else {
        flush();
        groupKey = '';
        segs.push({ kind: 'single', items: [item], userText: '', totalAmount: 0 });
      }
    }
    flush();
    return { matchIndices: matchMap, windows: windowMap, segments: segs };
  }, [feed]);

  const handleTransactionPress = useCallback(
    (item: FeedItem) => {
      if (item.kind === 'stored') {
        (navigation as any).navigate('EditTransaction', {
          transactionId: item.id,
        });
      }
    },
    [navigation]
  );

  const handleDelete = useCallback((id: string) => {
    useTransactionStore.getState().deleteTransaction(id);
  }, []);

  // Empty input: the clipboard becomes the text. Otherwise it is added on a new line, so what was
  // typed is kept (each line is read as its own transaction).
  const handlePaste = useCallback(async () => {
    const text = await Clipboard.getStringAsync();
    if (!text) return;
    setInputText((prev) => {
      const typed = prev.replace(/\s+$/, '');
      return typed ? `${typed}\n${text}` : text;
    });
    inputRef.current?.focus();
  }, []);

  const handleSend = async () => {
    const text = inputText.trim();
    if (!text || !selectedUser?.id || isLoading) return;

    setInputText('');
    setInputHeight(INPUT_MIN_HEIGHT);
    setIsLoading(true);

    try {
      const localTx = parseLocalTransactions(text, defaultDate ?? new Date());
      let txsToSave: Array<{
        type: 'income' | 'expense';
        amount: number;
        category: string;
        description: string;
        date: Date;
        userText: string;
      }> = [];

      if (localTx.length > 0) {
        txsToSave = localTx.map((tx) =>
          applyType(
            {
              type: tx.type,
              amount: tx.amount,
              category: tx.category,
              description: tx.description,
              date: parseDate(tx.date) || defaultDate || new Date(),
              userText: text,
            },
            txType
          )
        );
      } else {
        const result = await parseTransactionMessage(text, []);
        if (result.transactions.length > 0) {
          txsToSave = result.transactions.map((tx) =>
            applyType(
              {
                type: tx.type,
                amount: tx.amount,
                category: tx.category,
                description: tx.description,
                date: parseDate(tx.date) || defaultDate || new Date(),
                userText: text,
              },
              txType
            )
          );
        } else {
          const errItem: FeedItem = {
            id: (++feedIdCounter.current).toString(),
            kind: 'error',
            errorMessage:
              result.followUpQuestion ||
              "Could not parse. Try 'Coffee 30k' or 'Grab 120k yesterday'",
            userText: text,
          };
          setFeed((prev) => [...prev, errItem]);
          return;
        }
      }

      let savedAny = false;
      let firstSavedId: string | null = null;
      for (const tx of txsToSave) {
        try {
          const saved = await firebaseService.addTransaction({
            userId: selectedUser.id,
            ...tx,
          });
          savedAny = true;
          firstSavedId ??= saved.id;
        } catch {
          const errItem: FeedItem = {
            id: (++feedIdCounter.current).toString(),
            kind: 'error',
            errorMessage: `Failed to save: ${tx.description} ${tx.amount}`,
            userText: text,
          };
          setFeed((prev) => [...prev, errItem]);
        }
      }

      if (savedAny) {
        if (firstSavedId) {
          useTourStore.getState().notify('transaction-added', firstSavedId);
        }
        const now = new Date();
        useTransactionStore.getState().setSelectedMonth(now.getMonth());
        useTransactionStore.getState().setSelectedYear(now.getFullYear());
      }
    } catch (error) {
      const errItem: FeedItem = {
        id: (++feedIdCounter.current).toString(),
        kind: 'error',
        errorMessage: `Error: ${(error as Error).message}`,
        userText: text,
      };
      setFeed((prev) => [...prev, errItem]);
    } finally {
      setIsLoading(false);
    }
  };

  const renderItem = (item: FeedItem) => {
    if (item.kind === 'error') {
      return (
        <View key={item.id} style={transItemStyles.errorBubble}>
          <Text style={transItemStyles.errorBubbleText}>
            {'⚠️ '}
            {item.errorMessage}
          </Text>
        </View>
      );
    }

    const icon = CATEGORY_ICONS[item.category || ''] || 'ellipsis-horizontal-outline';
    const catColor = CATEGORY_COLORS[item.category || ''] || FALLBACK_COLORS[0];
    const label = CATEGORY_LABELS[item.category || ''] || item.category;
    const sign = item.type === 'income' ? '+' : '-';
    const amountColor =
      item.type === 'income' ? transItemStyles.incomeColor : transItemStyles.expenseColor;

    const renderLeftActions = () => <Animated.View style={styles.deleteBackground} />;

    const rowContent = (
      <TouchableOpacity onPress={() => handleTransactionPress(item)} activeOpacity={0.7}>
        <View style={transItemStyles.itemBubble}>
          <View style={transItemStyles.itemRow}>
            <View style={transItemStyles.itemLeft}>
              <View style={transItemStyles.itemHeader}>
                <View style={[transItemStyles.itemIconBg, { backgroundColor: catColor }]}>
                  <Ionicons name={icon as any} size={16} color="#fff" />
                </View>
                <View style={transItemStyles.itemInfo}>
                  <Text style={transItemStyles.itemDescription}>{item.description}</Text>
                  <Text style={transItemStyles.itemMeta}>
                    {label}
                    {' | '}
                    {item.date ? formatDate(item.date) : ''}
                    {item.recurringId ? ' ' : ''}
                    {item.recurringId && (
                      <Text testID={`recurring-badge-${item.id}`}>
                        <Ionicons name="repeat" size={11} color={C.textLight} />
                      </Text>
                    )}
                  </Text>
                </View>
              </View>
              <Text style={[transItemStyles.itemAmount, amountColor]}>
                {sign}
                {formatCurrency(item.amount || 0)}
              </Text>
            </View>

            {item.userText &&
              (() => {
                const allLines = item.userText.split('\n').filter((l: string) => l.trim());
                if (allLines.length <= 1) {
                  return (
                    <>
                      <View style={transItemStyles.itemDivider} />
                      <View style={transItemStyles.itemRight}>
                        <Text style={transItemStyles.userText}>{item.userText}</Text>
                      </View>
                    </>
                  );
                }

                const matchIdx = matchIndices[item.id] ?? -1;
                const window = windows[item.id];

                return (
                  <>
                    <View style={transItemStyles.itemDivider} />
                    <View style={transItemStyles.rawLinesPanel}>
                      {window.lines.map((line: string, idx: number) => {
                        const globalIdx = window.start + idx;
                        const isMatch = globalIdx === matchIdx;
                        return (
                          <Text
                            key={idx}
                            style={[
                              transItemStyles.rawLine,
                              isMatch && transItemStyles.rawLineMatch,
                            ]}
                          >
                            {line}
                          </Text>
                        );
                      })}
                    </View>
                  </>
                );
              })()}
          </View>
        </View>
      </TouchableOpacity>
    );

    return (
      <View key={item.id}>
        <ReanimatedSwipeable
          renderLeftActions={renderLeftActions}
          onSwipeableOpen={() => handleDelete(item.id)}
        >
          {rowContent}
        </ReanimatedSwipeable>
      </View>
    );
  };

  const renderSegment = (seg: FeedSegment): React.ReactElement => {
    if (seg.kind === 'group') {
      const net = seg.totalAmount;
      const sign = net < 0 ? '+' : '-';
      return (
        <View
          key={seg.items[0].id}
          style={styles.groupContainer}
          testID={`group-${seg.items[0].id}`}
        >
          <View style={styles.groupHeader}>
            <Text style={styles.groupHeaderLabel}>GROUP</Text>
            <Text style={styles.groupHeaderMeta}>
              {seg.items.length} transactions · {sign}
              {formatCurrency(Math.abs(net))}
            </Text>
          </View>
          {seg.items.map(renderItem)}
        </View>
      );
    }
    return <React.Fragment key={seg.items[0].id}>{seg.items.map(renderItem)}</React.Fragment>;
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior="padding"
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <View style={styles.body}>
        <ScrollView
          ref={scrollRef}
          style={styles.scrollArea}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => {
            if (!scrollToEndOnFocus.current) return;
            if (feed.length === 0 && !isLoading) return;
            scrollToEndOnFocus.current = false;
            scrollFeedToEnd();
          }}
          contentContainerStyle={styles.scrollContent}
        >
          <TourHint where="add" />
          {segments.map(renderSegment)}

          {isLoading && (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color={C.blue} />
              <Text style={styles.loadingText}>Saving...</Text>
            </View>
          )}
        </ScrollView>

        <View style={[styles.inputContainer, keyboardOpen && styles.inputContainerKeyboard]}>
          <View testID="today-row" style={styles.todayRow}>
            <Text
              numberOfLines={1}
              style={[styles.todayText, todaySpent > 0 ? styles.todayRed : styles.todayGreen]}
            >
              Spent today: {formatCurrency(todaySpent)}
            </Text>
            <View style={styles.todayActions}>
              {/* Keeps the input focused (and the phone keyboard open) when the type is flipped. */}
              <View testID="tx-type-toggle-wrap" {...keepInputFocusProps}>
                <TouchableOpacity
                  testID="tx-type-toggle"
                  onPress={() => setTxType((t) => (t === 'expense' ? 'income' : 'expense'))}
                  disabled={isLoading}
                  style={styles.pasteButton}
                  accessibilityRole="button"
                  accessibilityLabel={isIncome ? 'Income' : 'Expense'}
                  accessibilityHint={isIncome ? 'Switch to Expense' : 'Switch to Income'}
                >
                  <Ionicons
                    name={isIncome ? 'arrow-up-outline' : 'arrow-down-outline'}
                    size={18}
                    color={isIncome ? C.income : C.expense}
                  />
                </TouchableOpacity>
              </View>
              {/* Always shown; keeps the input focused so the keyboard stays open while typing. */}
              <View
                testID="tx-paste-wrap"
                style={isLoading && styles.pasteButtonDisabled}
                {...keepInputFocusProps}
              >
                <TouchableOpacity
                  testID="tx-paste"
                  onPress={handlePaste}
                  disabled={isLoading}
                  style={styles.pasteButton}
                  accessibilityRole="button"
                  accessibilityLabel="Paste from clipboard"
                  accessibilityState={{ disabled: isLoading }}
                >
                  <Ionicons name="clipboard-outline" size={18} color={C.textLight} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
          <View style={styles.inputRow}>
            <TextInput
              ref={inputRef}
              style={[styles.input, { height: inputHeight }]}
              placeholder={isIncome ? 'What did you earn?' : 'What did you spend?'}
              placeholderTextColor={C.textLight}
              value={inputText}
              onChangeText={(t) => {
                setInputText(t);
                if (!t) setInputHeight(INPUT_MIN_HEIGHT);
              }}
              editable={!isLoading}
              multiline
              {...WEB_SINGLE_ROW}
              onContentSizeChange={(e) => {
                // Empty input stays one row: Safari can report a tall scrollHeight for the
                // placeholder alone while the layout is changing.
                if (!inputText) return;
                const h = Math.ceil(e.nativeEvent.contentSize.height);
                setInputHeight(Math.min(INPUT_MAX_HEIGHT, Math.max(INPUT_MIN_HEIGHT, h)));
              }}
              autoFocus
            />
            <TouchableOpacity
              style={[
                styles.sendButton,
                (!inputText.trim() || isLoading) && styles.sendButtonDisabled,
              ]}
              onPress={handleSend}
              disabled={!inputText.trim() || isLoading}
            >
              <Text style={styles.sendButtonText}>Send</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

// One line of 16px text + vertical padding + border; matches the Send button height.
export const INPUT_MIN_HEIGHT = 42;
export const INPUT_MAX_HEIGHT = 100;
// react-native-web renders multiline inputs as <textarea>, which defaults to 2 rows.
const WEB_SINGLE_ROW = Platform.OS === 'web' ? ({ rows: 1 } as object) : {};

export const styles = StyleSheet.create({
  body: {
    alignSelf: 'center',
    flex: 1,
    width: '100%',
  },
  container: {
    backgroundColor: C.bg,
    flex: 1,
  },
  deleteBackground: {
    backgroundColor: C.redDark,
    borderRadius: 12,
    flex: 1,
    marginBottom: 8,
  },
  groupContainer: {
    backgroundColor: C.primaryLight,
    borderRadius: 12,
    marginBottom: 8,
    padding: 8,
  },
  groupHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 6,
    paddingHorizontal: 4,
    paddingTop: 2,
  },
  groupHeaderLabel: {
    color: C.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  groupHeaderMeta: {
    color: C.textMedium,
    fontSize: 11,
    fontWeight: '600',
  },
  input: {
    borderColor: C.border,
    borderRadius: 10,
    borderWidth: 1,
    flex: 1,
    fontSize: 16,
    marginRight: 10,
    maxHeight: INPUT_MAX_HEIGHT,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  inputContainer: {
    backgroundColor: C.white,
    borderTopColor: C.border,
    borderTopWidth: 1,
    paddingBottom: 20,
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  inputContainerKeyboard: {
    paddingBottom: 10,
  },
  inputRow: {
    alignItems: 'flex-end',
    flexDirection: 'row',
  },
  loadingRow: {
    alignItems: 'center',
    flexDirection: 'row',
    marginVertical: 8,
  },
  loadingText: {
    color: C.textLight,
    fontSize: 13,
    marginLeft: 8,
  },
  pasteButton: {
    padding: 4,
  },
  pasteButtonDisabled: {
    opacity: 0.4,
  },
  scrollArea: {
    flex: 1,
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  scrollContent: {
    paddingBottom: 8,
  },
  sendButton: {
    backgroundColor: C.blue,
    borderRadius: 10,
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
  sendButtonText: {
    color: C.white,
    fontWeight: 'bold',
  },
  todayActions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    marginLeft: 8,
  },
  todayGreen: {
    color: C.green,
  },
  todayRed: {
    color: C.red,
  },
  todayRow: {
    alignItems: 'center',
    borderBottomColor: C.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
    paddingBottom: 8,
  },
  todayText: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: 'bold',
  },
});
