import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import type { Transaction } from '@/types';
import { formatCurrency, formatDate } from '@utils/currency';
import { CATEGORY_ICONS, CATEGORY_COLORS, FALLBACK_COLORS } from '@utils/categories';
import { C as T } from '@theme/index';
import { RECURRENCE_LABELS } from '@utils/recurrence';

const C = {
  white: '#fff',
  textDark: '#333',
  textLight: '#999',
  green: '#4CAF50',
  red: '#f44336',
  deleteRed: '#D32F2F',
  shadow: '#000',
};

interface TransactionRowProps {
  transaction: Transaction;
  onDelete?: (id: string) => void;
  onPress?: (transaction: Transaction) => void;
  insideGroup?: boolean;
  /** The hands-on guide points at this row (the user's own transaction). */
  highlighted?: boolean;
  /** 'card': compact rounded row with an amount pill, no date (day popup: the header shows the day). */
  variant?: 'default' | 'card';
}

function DeleteAction({ progress }: { progress: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));
  return <Animated.View style={[styles.deleteBackground, style]} />;
}

export default function TransactionRow({
  transaction,
  onDelete,
  onPress,
  insideGroup,
  highlighted,
  variant = 'default',
}: TransactionRowProps): React.ReactElement {
  const renderLeftActions = (progress: SharedValue<number>) => <DeleteAction progress={progress} />;

  const catIcon = CATEGORY_ICONS[transaction.category] || 'ellipsis-horizontal-outline';
  let catColor = CATEGORY_COLORS[transaction.category];
  if (!catColor) {
    const keys = Object.keys(CATEGORY_COLORS);
    const idx = keys.indexOf(transaction.category);
    catColor = idx >= 0 ? CATEGORY_COLORS[transaction.category] : FALLBACK_COLORS[0];
  }

  const isExpense = transaction.type === 'expense';
  // A copy made by a recurring rule is tagged "⟳ Every week" so it stands out from normal rows.
  const recurringTag = transaction.recurringId ? (
    <View style={styles.recurringTag} testID={`recurring-tag-${transaction.id}`}>
      <Ionicons name="repeat" size={11} color={T.primary} />
      <Text style={styles.recurringText}>
        {RECURRENCE_LABELS[transaction.recurrence ?? 'monthly']}
      </Text>
    </View>
  ) : null;
  const amountText = `${isExpense ? '-' : '+'}${formatCurrency(transaction.amount)}`;

  const rowContent =
    variant === 'card' ? (
      <View
        style={[
          styles.container,
          styles.cardContainer,
          insideGroup && styles.cardContainerGrouped,
          highlighted && styles.containerTarget,
        ]}
        testID={`card-row-${transaction.id}`}
      >
        <View style={[styles.cardIconBg, { backgroundColor: catColor }]}>
          <Ionicons name={catIcon as any} size={18} color="#fff" />
        </View>
        <View style={styles.info}>
          <Text style={styles.cardCategory} numberOfLines={1}>
            {transaction.category}
          </Text>
          {!!transaction.description && (
            <Text style={styles.cardDescription} numberOfLines={1}>
              {transaction.description}
            </Text>
          )}
          {recurringTag}
        </View>
        <View
          style={[styles.pill, isExpense ? styles.pillExpense : styles.pillIncome]}
          testID="amount-pill"
        >
          <Text
            style={[styles.pillText, isExpense ? styles.pillTextExpense : styles.pillTextIncome]}
            numberOfLines={1}
          >
            {amountText}
          </Text>
        </View>
      </View>
    ) : (
      <View
        style={[
          styles.container,
          insideGroup && styles.containerGrouped,
          highlighted && styles.containerTarget,
        ]}
      >
        <View style={[styles.iconBg, { backgroundColor: catColor }]}>
          <Ionicons name={catIcon as any} size={16} color="#fff" />
        </View>
        <View style={styles.info}>
          <Text style={styles.category}>{transaction.category}</Text>
          <Text style={styles.description}>{transaction.description}</Text>
          <Text style={styles.date}>{formatDate(transaction.date)}</Text>
          {recurringTag}
        </View>
        <Text style={[styles.amount, isExpense ? styles.expense : styles.income]}>
          {amountText}
        </Text>
      </View>
    );

  const row = onPress ? (
    <TouchableOpacity onPress={() => onPress(transaction)} activeOpacity={0.7}>
      {rowContent}
    </TouchableOpacity>
  ) : (
    rowContent
  );

  const swipeable = onDelete ? (
    <ReanimatedSwipeable
      renderLeftActions={renderLeftActions}
      onSwipeableOpen={() => onDelete(transaction.id)}
    >
      {row}
    </ReanimatedSwipeable>
  ) : (
    row
  );

  if (!highlighted) return swipeable;

  return (
    <View testID="tour-target-row">
      <Text style={[styles.targetLabel, insideGroup && styles.targetLabelGrouped]}>
        Your transaction
      </Text>
      {swipeable}
    </View>
  );
}

const styles = StyleSheet.create({
  amount: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  cardCategory: {
    color: T.textDark,
    fontSize: 15,
    fontWeight: '700',
  },
  cardContainer: {
    borderRadius: 14,
    elevation: 2,
    marginHorizontal: 2,
    marginVertical: 3,
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowColor: T.textDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  cardContainerGrouped: {
    marginHorizontal: 0,
    marginVertical: 2,
  },
  cardDescription: {
    color: T.textMedium,
    fontSize: 13,
    marginTop: 2,
  },
  cardIconBg: {
    alignItems: 'center',
    borderRadius: 18,
    height: 36,
    justifyContent: 'center',
    marginRight: 10,
    width: 36,
  },
  category: {
    color: C.textDark,
    fontSize: 14,
    fontWeight: '600',
  },
  container: {
    alignItems: 'center',
    backgroundColor: C.white,
    borderRadius: 8,
    flexDirection: 'row',
    marginHorizontal: 16,
    marginVertical: 4,
    padding: 15,
  },
  containerGrouped: {
    marginHorizontal: 0,
    marginVertical: 2,
  },
  containerTarget: {
    borderColor: T.primary,
    borderWidth: 2,
  },
  date: {
    color: C.textLight,
    fontSize: 12,
    marginTop: 4,
  },
  deleteBackground: {
    backgroundColor: C.deleteRed,
    borderRadius: 8,
    flex: 1,
    marginVertical: 4,
  },
  description: {
    color: C.textLight,
    fontSize: 12,
    marginTop: 4,
  },
  expense: {
    color: C.red,
  },
  iconBg: {
    alignItems: 'center',
    borderRadius: 20,
    height: 32,
    justifyContent: 'center',
    marginRight: 12,
    width: 32,
  },
  income: {
    color: C.green,
  },
  info: {
    flex: 1,
    marginRight: 12,
  },
  pill: {
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pillExpense: {
    backgroundColor: T.expenseLight,
  },
  pillIncome: {
    backgroundColor: T.incomeLight,
  },
  pillText: {
    fontSize: 14,
    fontWeight: '800',
  },
  pillTextExpense: {
    color: T.expenseStrong,
  },
  pillTextIncome: {
    color: T.green,
  },
  recurringTag: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 3,
    marginTop: 3,
  },
  recurringText: {
    color: T.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  targetLabel: {
    color: T.primary,
    fontSize: 12,
    fontWeight: '700',
    marginHorizontal: 18,
    marginTop: 6,
  },
  targetLabelGrouped: {
    marginHorizontal: 2,
  },
});
