import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { C } from '@theme/index';
import { cardStyles } from '@styles/index';
import { useTransactionStore } from '@store/index';
import { getMonthlyTotals } from '@utils/currency';
import { niceStep, formatTick } from './MonthlyLineChart';

const SCREEN_WIDTH = Dimensions.get('window').width;
const CARD_PADDING = 20;
const CHART_WIDTH = SCREEN_WIDTH - 32 - CARD_PADDING * 2;
const CHART_HEIGHT = 190;
const Y_LABEL_WIDTH = 36;
const X_LABEL_HEIGHT = 22;
const BOTTOM_PADDING = 8;
const PLOT_TOP = 24;
const PLOT_BOTTOM = CHART_HEIGHT - X_LABEL_HEIGHT - BOTTOM_PADDING;
const PLOT_HEIGHT = PLOT_BOTTOM - PLOT_TOP;
const PLOT_LEFT = Y_LABEL_WIDTH;
const PLOT_WIDTH = CHART_WIDTH - Y_LABEL_WIDTH;
const MONTHS_IN_YEAR = 12;
const SLOT_WIDTH = PLOT_WIDTH / MONTHS_IN_YEAR;
const BAR_WIDTH = 14;
const EMPTY_SCALE_MAX = 5000;

export default function IncomeExpenseChart(): React.ReactElement {
  const { allTransactions, selectedYear } = useTransactionStore();

  const monthlyData = useMemo(
    () => getMonthlyTotals(allTransactions, selectedYear),
    [allTransactions, selectedYear]
  );

  const { maxTick, ticks } = useMemo(() => {
    const largest = Math.max(
      ...monthlyData.map((d) => Math.max(d.income, d.expense)),
      0
    );
    const step = niceStep(largest > 0 ? largest : EMPTY_SCALE_MAX);
    const max = Math.max(Math.ceil(largest / step) * step, step);
    const out: number[] = [];
    for (let v = -max; v <= max + step / 2; v += step) out.push(v);
    return { maxTick: max, ticks: out };
  }, [monthlyData]);

  const halfHeight = PLOT_HEIGHT / 2;
  const zeroY = PLOT_TOP + halfHeight;
  const barScale = halfHeight / maxTick;
  const xFor = (month: number): number => PLOT_LEFT + SLOT_WIDTH * (month + 0.5);
  const yFor = (value: number): number => zeroY - value * barScale;

  const hasYearData = monthlyData.some((d) => d.income > 0 || d.expense > 0);

  return (
    <View style={[cardStyles.card, styles.card]} testID="income-expense-chart">
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={styles.titleIcon} testID="income-expense-title-icon">
            <Ionicons name="git-compare-outline" size={18} color={C.primary} />
          </View>
          <Text style={styles.title}>Income vs Expense</Text>
        </View>
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: C.green }]} />
            <Text style={styles.legendText}>Income</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: C.red }]} />
            <Text style={styles.legendText}>Expense</Text>
          </View>
        </View>
      </View>

      {!hasYearData ? (
        <Text style={styles.emptyText}>No transactions in {selectedYear}</Text>
      ) : (
        <Svg width={CHART_WIDTH} height={CHART_HEIGHT}>
          <G>
            {ticks.map((v) => (
              <G key={`tick-${v}`}>
                <Line
                  x1={PLOT_LEFT}
                  y1={yFor(v)}
                  x2={PLOT_LEFT + PLOT_WIDTH}
                  y2={yFor(v)}
                  stroke={v === 0 ? C.textLight : C.border}
                  strokeWidth={1}
                />
                <SvgText
                  x={PLOT_LEFT - 6}
                  y={yFor(v) + 4}
                  textAnchor="end"
                  fontSize={11}
                  fill={C.textDark}
                >
                  {formatTick(v)}
                </SvgText>
              </G>
            ))}

            {monthlyData.map((d) => {
              const cx = xFor(d.month);
              const barX = cx - BAR_WIDTH / 2;
              return (
                <G key={`month-${d.month}`}>
                  {d.income > 0 && (
                    <Rect
                      testID={`ie-income-${d.month}`}
                      x={barX}
                      y={zeroY - d.income * barScale}
                      width={BAR_WIDTH}
                      height={Math.max(d.income * barScale, 2)}
                      fill={C.green}
                      rx={2}
                      ry={2}
                      opacity={0.85}
                    />
                  )}
                  {d.expense > 0 && (
                    <Rect
                      testID={`ie-expense-${d.month}`}
                      x={barX}
                      y={zeroY}
                      width={BAR_WIDTH}
                      height={Math.max(d.expense * barScale, 2)}
                      fill={C.red}
                      rx={2}
                      ry={2}
                      opacity={0.85}
                    />
                  )}
                  <SvgText
                    x={cx}
                    y={PLOT_BOTTOM + 15}
                    textAnchor="middle"
                    fontSize={11}
                    fill={C.textLight}
                  >
                    {d.month + 1}
                  </SvgText>
                </G>
              );
            })}
          </G>
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: CARD_PADDING,
  },
  emptyText: {
    color: C.textLight,
    fontSize: 14,
    paddingVertical: 32,
    textAlign: 'center',
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  legend: {
    flexDirection: 'row',
    gap: 12,
  },
  legendDot: {
    borderRadius: 4,
    height: 8,
    width: 8,
  },
  legendItem: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 5,
  },
  legendText: {
    color: C.textMedium,
    fontSize: 12,
    fontWeight: '500',
  },
  title: {
    color: C.textDark,
    fontSize: 16,
    fontWeight: '800',
  },
  titleIcon: {
    alignItems: 'center',
    backgroundColor: C.primaryLight,
    borderRadius: 10,
    height: 30,
    justifyContent: 'center',
    width: 30,
  },
  titleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
});
