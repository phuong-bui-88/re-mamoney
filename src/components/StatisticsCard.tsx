import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { C } from '@theme/index';
import { cardStyles } from '@styles/index';
import { formatCurrency } from '@utils/currency';

interface StatisticsCardProps {
  netChange: number;
  expense: number;
  income: number;
  onInfoPress?: () => void;
  onExpensePress?: () => void;
}

export default function StatisticsCard({
  netChange,
  expense,
  income,
  onInfoPress,
  onExpensePress,
}: StatisticsCardProps): React.ReactElement {
  const isPositive = netChange >= 0;
  const total = income + expense || 1;
  const expenseRatio = expense / total;
  const incomeRatio = income / total;

  return (
    <View style={[cardStyles.card, styles.card]}>
      <View style={styles.gradientHeader}>
        <View style={styles.headerWave} pointerEvents="none" />
        <View style={styles.headerWaveInner} pointerEvents="none" />
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>Net Change</Text>
          {onInfoPress && (
            <TouchableOpacity
              onPress={onInfoPress}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="information-circle-outline" size={22} color={C.white} />
            </TouchableOpacity>
          )}
        </View>
        <View style={styles.netRow}>
          <Ionicons name={isPositive ? 'arrow-up' : 'arrow-down'} size={30} color={C.white} />
          <Text style={styles.netAmount}>{formatCurrency(Math.abs(netChange))}</Text>
        </View>
      </View>

      <View style={styles.breakdown}>
        <TouchableOpacity activeOpacity={0.7} onPress={onExpensePress} style={styles.breakItem}>
          <View style={styles.breakHeader}>
            <View style={styles.breakLabelRow}>
              <View style={[styles.dot, { backgroundColor: C.expense }]} />
              <Text style={styles.breakLabel}>Expense</Text>
            </View>
            <Text style={[styles.breakAmount, { color: C.expense }]}>
              {formatCurrency(expense)}
            </Text>
          </View>
          <View style={styles.progressTrack} testID="progress-track-expense">
            <View
              style={[
                styles.progressFill,
                { width: `${expenseRatio * 100}%`, backgroundColor: C.expense },
              ]}
            />
          </View>
        </TouchableOpacity>

        <View style={styles.breakItem}>
          <View style={styles.breakHeader}>
            <View style={styles.breakLabelRow}>
              <View style={[styles.dot, { backgroundColor: C.income }]} />
              <Text style={styles.breakLabel}>Income</Text>
            </View>
            <Text style={[styles.breakAmount, { color: C.income }]}>{formatCurrency(income)}</Text>
          </View>
          <View style={styles.progressTrack} testID="progress-track-income">
            <View
              style={[
                styles.progressFill,
                { width: `${incomeRatio * 100}%`, backgroundColor: C.income },
              ]}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  breakAmount: {
    fontSize: 18,
    fontWeight: '800',
  },
  breakHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  breakItem: {
    gap: 10,
  },
  breakLabel: {
    color: C.textDark,
    fontSize: 16,
    fontWeight: '500',
  },
  breakLabelRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  // White panel with rounded top corners that overlaps the teal header (layout/h3.png).
  breakdown: {
    backgroundColor: C.cardBg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    gap: 18,
    marginTop: -18,
    paddingBottom: 22,
    paddingHorizontal: 20,
    paddingTop: 22,
  },
  card: {
    overflow: 'hidden',
  },
  dot: {
    borderRadius: 5,
    height: 10,
    width: 10,
  },
  gradientHeader: {
    backgroundColor: C.primary,
    overflow: 'hidden',
    paddingBottom: 34,
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  headerTitle: {
    color: C.white,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  // Two soft white circles bottom-right give the header its wave (layout/h3.png).
  headerWave: {
    backgroundColor: C.white,
    borderRadius: 200,
    bottom: -150,
    height: 260,
    opacity: 0.1,
    position: 'absolute',
    right: -60,
    width: 360,
  },
  headerWaveInner: {
    backgroundColor: C.white,
    borderRadius: 160,
    bottom: -170,
    height: 240,
    opacity: 0.12,
    position: 'absolute',
    right: -120,
    width: 280,
  },
  netAmount: {
    color: C.white,
    fontSize: 36,
    fontWeight: '800',
  },
  netRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  progressFill: {
    borderRadius: 4,
    height: '100%',
  },
  progressTrack: {
    backgroundColor: C.grayLight,
    borderRadius: 4,
    height: 8,
    overflow: 'hidden',
  },
});
