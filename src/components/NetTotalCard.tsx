import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { C } from '@theme/index';
import { formatCurrency } from '@utils/currency';

interface NetTotalCardProps {
  amount: number;
}

interface GradientLayerProps {
  tint: string;
  testID?: string;
}

/** White on the left fading into the tint on the right (layout/h1.png). */
function GradientLayer({ tint, testID }: GradientLayerProps): React.ReactElement {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID={testID}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="netTotalFade" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={C.cardBg} stopOpacity={1} />
            <Stop offset="0.55" stopColor={tint} stopOpacity={1} />
            <Stop offset="1" stopColor={tint} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#netTotalFade)" />
      </Svg>
    </View>
  );
}

/** Month net total under the Transactions calendar. */
export default function NetTotalCard({ amount }: NetTotalCardProps): React.ReactElement {
  const isExpense = amount < 0;
  const tint = isExpense ? C.expenseLight : C.incomeLight;

  return (
    <View style={styles.card} testID="net-total-card">
      <GradientLayer tint={tint} testID="net-total-gradient" />
      <View style={styles.row}>
        <View style={styles.iconTile}>
          <Ionicons name="stats-chart" size={26} color={C.primary} />
        </View>
        <Text
          style={[styles.amount, isExpense ? styles.expense : styles.income]}
          numberOfLines={1}
          testID="net-total-amount"
        >
          {amount >= 0 ? '+' : ''}
          {formatCurrency(amount)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  amount: {
    flexShrink: 0,
    fontSize: 22,
    fontWeight: '800',
    marginLeft: 'auto',
    paddingLeft: 6,
    paddingRight: 10,
  },
  card: {
    backgroundColor: C.cardBg,
    borderColor: C.white,
    borderRadius: 20,
    borderWidth: 1.5,
    elevation: 2,
    marginBottom: 16,
    marginHorizontal: 16,
    marginTop: 8,
    overflow: 'hidden',
    padding: 5,
    shadowColor: C.textDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
  },
  expense: {
    color: C.expenseStrong,
  },
  iconTile: {
    alignItems: 'center',
    backgroundColor: C.primaryLight,
    borderRadius: 16,
    height: 48,
    justifyContent: 'center',
    marginRight: 12,
    width: 54,
  },
  income: {
    color: C.green,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
  },
});
