import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { C as T } from '@theme/index';
import { useTransactionStore } from '@store/index';
import { useTourStore } from '@store/tourStore';
import type { Transaction } from '@/types';
import { formatCurrency } from '@utils/currency';
import { matchesSearch } from '@utils/search';
import TransactionRow from './TransactionRow';

const C = {
  textLight: '#999',
  textMedium: '#555',
  primary: '#00BFA5',
  primaryLight: '#E0F2F1',
};

interface FilteredTransactionListProps {
  category?: string;
  filterMode: 'month' | 'today' | 'day' | 'search';
  selectedDate?: Date | null;
  searchQuery?: string;
  onTransactionPress?: (transaction: Transaction) => void;
  /** Row the hands-on guide points at. */
  highlightId?: string | null;
  /** 'card': popup look (collapsible group header, roomy rows). */
  variant?: 'default' | 'card';
  /** Date order; 'desc' (newest first) for history lists, 'asc' default. */
  sortOrder?: 'asc' | 'desc';
}

interface ListSegment {
  kind: 'single' | 'group';
  items: Transaction[];
  userText: string;
  totalAmount: number;
}

export default function FilteredTransactionList({
  category,
  filterMode,
  selectedDate,
  searchQuery,
  onTransactionPress,
  highlightId,
  variant = 'default',
  sortOrder = 'asc',
}: FilteredTransactionListProps): React.ReactElement {
  const { transactions } = useTransactionStore();
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());

  const toggleGroup = (id: string): void => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filtered = useMemo(() => {
    let result = [...transactions];

    if (category) {
      result = result.filter((t) => t.category === category);
    }

    if (selectedDate) {
      const startOfDay = new Date(selectedDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(selectedDate);
      endOfDay.setHours(23, 59, 59, 999);
      result = result.filter((t) => t.date >= startOfDay && t.date <= endOfDay);
    }

    if (searchQuery && searchQuery.trim()) {
      result = result.filter((t) => matchesSearch(t, searchQuery));
    }

    if (filterMode === 'today') {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);
      result = result.filter((t) => t.date >= today && t.date <= endOfDay);
    }

    result.sort((a, b) => {
      const dateA = a.date instanceof Date ? a.date.getTime() : new Date(a.date).getTime();
      const dateB = b.date instanceof Date ? b.date.getTime() : new Date(b.date).getTime();
      return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
    });

    return result;
  }, [transactions, category, filterMode, selectedDate, searchQuery, sortOrder]);

  const segments = useMemo(() => {
    const segs: ListSegment[] = [];
    let group: Transaction[] = [];
    let groupKey = '';

    const flush = (): void => {
      if (group.length === 0) return;
      const rawLines = groupKey.split('\n').filter((l) => l.trim());
      const totalAmount = group.reduce((sum, t) => {
        return t.type === 'expense' ? sum + t.amount : sum - t.amount;
      }, 0);
      segs.push({
        kind: group.length >= 2 && rawLines.length >= 2 ? 'group' : 'single',
        items: group,
        userText: groupKey,
        totalAmount,
      });
      group = [];
    };

    for (const tx of filtered) {
      const text = tx.userText || '';
      if (text && text === groupKey) {
        group.push(tx);
      } else {
        flush();
        groupKey = text;
        group = [tx];
      }
    }
    flush();
    return segs;
  }, [filtered]);

  const handleDelete = async (id: string): Promise<void> => {
    try {
      await useTransactionStore.getState().deleteTransaction(id);
      useTourStore.getState().notify('transaction-deleted', id);
    } catch {
      // The store keeps the error.
    }
  };

  const renderRow = (transaction: Transaction, insideGroup: boolean): React.ReactElement => (
    <TransactionRow
      key={transaction.id}
      transaction={transaction}
      onDelete={handleDelete}
      onPress={onTransactionPress}
      insideGroup={insideGroup}
      highlighted={!!highlightId && transaction.id === highlightId}
      variant={variant}
    />
  );

  const renderSegment = (segment: ListSegment): React.ReactElement => {
    if (segment.kind === 'group') {
      const net = segment.totalAmount;
      const sign = net < 0 ? '+' : '-';
      const groupId = segment.items[0].id;
      if (variant === 'card') {
        const isCollapsed = collapsed.has(groupId);
        return (
          <View key={groupId} style={styles.cardGroup} testID={`group-${groupId}`}>
            <TouchableOpacity
              style={styles.cardGroupHeader}
              onPress={() => toggleGroup(groupId)}
              activeOpacity={0.7}
              testID={`group-toggle-${groupId}`}
              accessibilityRole="button"
              accessibilityLabel={isCollapsed ? 'Expand group' : 'Collapse group'}
            >
              <Ionicons name="people" size={18} color={T.primary} />
              <Text style={styles.cardGroupLabel}>GROUP</Text>
              <Text style={styles.cardGroupMeta} numberOfLines={1}>
                {segment.items.length} transactions ·{' '}
                <Text style={net < 0 ? styles.cardGroupIncome : styles.cardGroupExpense}>
                  {sign}
                  {formatCurrency(Math.abs(net))}
                </Text>
              </Text>
              <Ionicons
                name={isCollapsed ? 'chevron-down' : 'chevron-up'}
                size={18}
                color={T.textDark}
              />
            </TouchableOpacity>
            {!isCollapsed && segment.items.map((t) => renderRow(t, true))}
          </View>
        );
      }
      return (
        <View
          key={segment.items[0].id}
          style={styles.groupContainer}
          testID={`group-${segment.items[0].id}`}
        >
          <View style={styles.groupHeader}>
            <Text style={styles.groupHeaderLabel}>GROUP</Text>
            <Text style={styles.groupHeaderMeta}>
              {segment.items.length} transactions · {sign}
              {formatCurrency(Math.abs(net))}
            </Text>
          </View>
          {segment.items.map((t) => renderRow(t, true))}
        </View>
      );
    }
    return (
      <React.Fragment key={segment.items[0].id}>
        {segment.items.map((t) => renderRow(t, false))}
      </React.Fragment>
    );
  };

  if (filtered.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>
          {searchQuery && searchQuery.trim() ? 'No transactions found' : 'No transactions yet'}
        </Text>
      </View>
    );
  }

  return <View style={styles.container}>{segments.map(renderSegment)}</View>;
}

const styles = StyleSheet.create({
  cardGroup: {
    backgroundColor: T.primaryLight,
    borderRadius: 16,
    marginBottom: 6,
    marginHorizontal: 2,
    padding: 6,
  },
  cardGroupExpense: {
    color: T.expenseStrong,
  },
  cardGroupHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  cardGroupIncome: {
    color: T.green,
  },
  cardGroupLabel: {
    color: T.primary,
    flex: 1,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
  cardGroupMeta: {
    color: T.textDark,
    flexShrink: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  container: {
    paddingBottom: 8,
  },
  empty: {
    alignItems: 'center',
    padding: 24,
  },
  emptyText: {
    color: C.textLight,
    fontSize: 14,
  },
  groupContainer: {
    backgroundColor: C.primaryLight,
    borderRadius: 12,
    marginBottom: 8,
    marginHorizontal: 16,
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
});
