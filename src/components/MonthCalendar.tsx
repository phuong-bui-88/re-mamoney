import React, { useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, ScrollView } from 'react-native';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import type { Transaction } from '@/types';
import { formatCompactNet } from '@utils/currency';
import { C } from '@theme/index';
import { cardStyles } from '@styles/index';

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
// The drag only takes over once it moves this far sideways, so day taps still work.
const SWIPE_ACTIVATION_X = 15;
// A drag that moves this far vertically first is left to the page's vertical scroll.
const SWIPE_FAIL_Y = 12;
// How far a drag must travel, or how fast a flick must be, to change month.
const SWIPE_DISTANCE = 50;
const SWIPE_VELOCITY = 500;

interface MonthCalendarProps {
  month: number;
  year: number;
  transactions: Transaction[];
  onMonthChange: (month: number) => void;
  onYearChange: (year: number) => void;
  selectedDay: number | null;
  onDayPress: (day: number | null) => void;
  matchingDays?: number[];
}

export default function MonthCalendar({
  month,
  year,
  transactions,
  onMonthChange,
  onYearChange,
  selectedDay,
  onDayPress,
  matchingDays = [],
}: MonthCalendarProps): React.ReactElement {
  const [pickerOpen, setPickerOpen] = useState(false);

  const currentYear = new Date().getFullYear();
  const years: number[] = [];
  for (let y = currentYear - 5; y <= currentYear + 1; y++) {
    years.push(y);
  }

  const cells = useMemo<(number | null)[]>(() => {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const leadingBlanks = (new Date(year, month, 1).getDay() + 6) % 7;
    const result: (number | null)[] = Array.from({ length: leadingBlanks }, () => null);
    for (let d = 1; d <= daysInMonth; d++) {
      result.push(d);
    }
    while (result.length % 7 !== 0) {
      result.push(null);
    }
    return result;
  }, [month, year]);

  // Net per day, and the days that have a recurring copy (marked with a corner ⟳).
  const { dailyNet, recurringDays } = useMemo(() => {
    const map = new Map<number, number>();
    const recurring = new Set<number>();
    for (const t of transactions) {
      const d = t.date instanceof Date ? t.date : new Date(t.date);
      if (d.getFullYear() !== year || d.getMonth() !== month) continue;
      const day = d.getDate();
      map.set(day, (map.get(day) ?? 0) + (t.type === 'income' ? t.amount : -t.amount));
      if (t.recurringId) recurring.add(day);
    }
    return { dailyNet: map, recurringDays: recurring };
  }, [transactions, month, year]);

  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;
  const todayDay = isCurrentMonth ? today.getDate() : null;

  const rows = useMemo(() => {
    const out: (number | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      out.push(cells.slice(i, i + 7));
    }
    return out;
  }, [cells]);

  const goPrev = (): void => {
    if (month === 0) {
      onYearChange(year - 1);
      onMonthChange(11);
    } else {
      onMonthChange(month - 1);
    }
  };

  const goNext = (): void => {
    if (month === 11) {
      onYearChange(year + 1);
      onMonthChange(0);
    } else {
      onMonthChange(month + 1);
    }
  };

  // Set while the current touch is a swipe, so releasing it over a day doesn't open that day.
  const swipingRef = useRef(false);

  // Drag right → previous month, drag left → next month (like iOS Calendar).
  const swipeGesture = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .onBegin(() => {
          swipingRef.current = false;
        })
        .onStart(() => {
          swipingRef.current = true;
        })
        .onFinalize(() => {
          // Clear after this release's tap events have run, so later taps open days again.
          setTimeout(() => {
            swipingRef.current = false;
          }, 0);
        })
        .activeOffsetX([-SWIPE_ACTIVATION_X, SWIPE_ACTIVATION_X])
        .failOffsetY([-SWIPE_FAIL_Y, SWIPE_FAIL_Y])
        .onEnd((event, success) => {
          if (!success) return;
          const { translationX, velocityX } = event;
          if (
            translationX < 0 &&
            (translationX <= -SWIPE_DISTANCE || velocityX <= -SWIPE_VELOCITY)
          ) {
            goNext();
          } else if (
            translationX > 0 &&
            (translationX >= SWIPE_DISTANCE || velocityX >= SWIPE_VELOCITY)
          ) {
            goPrev();
          }
        }),
    // goPrev/goNext only read month, year and the two change callbacks.
    [month, year, onMonthChange, onYearChange]
  );

  return (
    <View style={[cardStyles.card, styles.container]}>
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.navButton}
          onPress={goPrev}
          activeOpacity={0.7}
          testID="calendar-prev"
          accessibilityLabel="Previous month"
        >
          <Ionicons name="chevron-back" size={20} color={C.textDark} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.header}
          onPress={() => setPickerOpen(true)}
          activeOpacity={0.7}
          testID="calendar-header"
        >
          <Ionicons name="calendar-outline" size={22} color={C.primary} />
          <Text style={styles.headerText}>
            {MONTHS_SHORT[month]} {year}
          </Text>
          <Ionicons name="chevron-down" size={16} color={C.textDark} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.navButton}
          onPress={goNext}
          activeOpacity={0.7}
          testID="calendar-next"
          accessibilityLabel="Next month"
        >
          <Ionicons name="chevron-forward" size={20} color={C.textDark} />
        </TouchableOpacity>
      </View>
      <View style={styles.headerDivider} />

      <GestureDetector gesture={swipeGesture} touchAction="pan-y" userSelect="none">
        <View testID="calendar-swipe-area">
          <View style={styles.weekdayRow}>
            {WEEKDAYS.map((w) => (
              <Text key={w} style={styles.weekdayText}>
                {w}
              </Text>
            ))}
          </View>

          {rows.map((row, rowIndex) => (
            <View key={`week-${rowIndex}`} style={styles.weekRow}>
              {row.map((day, colIndex) => {
                if (day === null) {
                  return <View key={`blank-${rowIndex}-${colIndex}`} style={styles.cell} />;
                }
                const isSelected = day === selectedDay;
                const isToday = day === todayDay;
                const net = dailyNet.get(day);
                const hasRecurring = recurringDays.has(day);
                return (
                  <View key={day} style={styles.cell}>
                    <TouchableOpacity
                      style={styles.dayButton}
                      activeOpacity={0.7}
                      onPress={() => {
                        if (swipingRef.current) return;
                        onDayPress(isSelected ? null : day);
                      }}
                      testID={`day-${day}`}
                      accessibilityLabel={hasRecurring ? `${day}, has recurring` : `${day}`}
                    >
                      <View
                        style={[
                          styles.dayPill,
                          net !== undefined && net < 0 && styles.expensePill,
                          net !== undefined && net > 0 && styles.incomePill,
                          net === 0 && styles.neutralPill,
                        ]}
                        testID={`day-pill-${day}`}
                      >
                        {hasRecurring && (
                          <View style={styles.recurringMark} testID={`day-recurring-${day}`}>
                            <Ionicons name="repeat" size={12} color={C.blue} />
                          </View>
                        )}
                        <View
                          style={[
                            styles.dayNumberWrap,
                            isToday && styles.todayWrap,
                            isSelected && styles.selectedWrap,
                          ]}
                          testID={
                            isToday ? 'today-circle' : isSelected ? 'selected-circle' : undefined
                          }
                        >
                          <Text
                            style={[
                              styles.dayText,
                              isToday && styles.todayText,
                              isSelected && styles.selectedText,
                            ]}
                          >
                            {day}
                          </Text>
                        </View>
                        {net !== undefined && (
                          <Text
                            style={[
                              styles.amountText,
                              net > 0 && styles.incomeText,
                              net < 0 && styles.expenseText,
                            ]}
                          >
                            {formatCompactNet(net)}
                          </Text>
                        )}
                      </View>
                      {matchingDays.includes(day) && (
                        <View style={styles.matchingDotWrap}>
                          <View style={styles.matchingDot} testID="matching-dot" />
                        </View>
                      )}
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </GestureDetector>

      <Modal visible={pickerOpen} transparent animationType="fade">
        <TouchableOpacity
          style={styles.overlay}
          onPress={() => setPickerOpen(false)}
          activeOpacity={1}
        >
          <View style={styles.pickerContainer}>
            <Text style={styles.pickerTitle}>Select Month & Year</Text>
            <View style={styles.monthGrid}>
              {MONTHS_SHORT.map((label, i) => (
                <TouchableOpacity
                  key={label}
                  style={[styles.monthItem, i === month && styles.monthItemActive]}
                  onPress={() => {
                    onMonthChange(i);
                    setPickerOpen(false);
                  }}
                >
                  <Text style={[styles.monthItemText, i === month && styles.monthItemTextActive]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <ScrollView style={styles.yearList}>
              {years.map((y) => (
                <TouchableOpacity
                  key={y}
                  style={[styles.yearItem, y === year && styles.yearItemActive]}
                  onPress={() => {
                    onYearChange(y);
                    setPickerOpen(false);
                  }}
                >
                  <Text style={[styles.yearItemText, y === year && styles.yearItemTextActive]}>
                    {String(y)}
                  </Text>
                  {y === year && <Ionicons name="checkmark" size={20} color={C.primary} />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  amountText: {
    color: C.textMedium,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 1,
  },
  cell: {
    alignItems: 'center',
    flex: 1,
  },
  container: {
    padding: 16,
  },
  dayButton: {
    alignItems: 'center',
    paddingVertical: 3,
    width: '100%',
  },
  dayNumberWrap: {
    alignItems: 'center',
    borderRadius: 15,
    height: 30,
    justifyContent: 'center',
    width: 30,
  },
  dayPill: {
    alignItems: 'center',
    borderRadius: 14,
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: 4,
    paddingVertical: 3,
    position: 'relative',
    width: '92%',
  },
  dayText: {
    color: C.textDark,
    fontSize: 17,
    fontWeight: '500',
  },
  expensePill: {
    backgroundColor: C.expenseLight,
  },
  expenseText: {
    color: C.red,
  },
  header: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    paddingVertical: 4,
  },
  headerDivider: {
    backgroundColor: C.divider,
    height: 1,
    marginTop: 12,
  },
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  headerText: {
    color: C.textDark,
    fontSize: 22,
    fontWeight: '800',
  },
  incomePill: {
    backgroundColor: C.incomeLight,
  },
  incomeText: {
    color: C.green,
  },
  matchingDot: {
    backgroundColor: C.primary,
    borderRadius: 2,
    height: 4,
    width: 4,
  },
  matchingDotWrap: {
    alignItems: 'center',
    height: 6,
    justifyContent: 'center',
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  monthItem: {
    alignItems: 'center',
    borderColor: C.border,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 8,
    paddingVertical: 8,
    width: '32%',
  },
  monthItemActive: {
    backgroundColor: C.primaryLight,
    borderColor: C.primary,
  },
  monthItemText: {
    color: C.textDark,
    fontSize: 14,
  },
  monthItemTextActive: {
    color: C.primary,
    fontWeight: '700',
  },
  navButton: {
    alignItems: 'center',
    backgroundColor: C.grayLight,
    borderRadius: 18,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  neutralPill: {
    backgroundColor: C.grayLight,
  },
  overlay: {
    alignItems: 'center',
    backgroundColor: C.textDark + '66',
    flex: 1,
    justifyContent: 'center',
  },
  pickerContainer: {
    backgroundColor: C.white,
    borderRadius: 14,
    maxHeight: '70%',
    padding: 16,
    width: '85%',
  },
  pickerTitle: {
    color: C.textDark,
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 12,
    textAlign: 'center',
  },
  recurringMark: {
    alignItems: 'center',
    backgroundColor: C.white,
    borderRadius: 8,
    height: 16,
    justifyContent: 'center',
    position: 'absolute',
    right: 2,
    top: 2,
    width: 16,
  },
  selectedText: {
    color: C.white,
    fontWeight: '700',
  },
  selectedWrap: {
    backgroundColor: C.primary,
  },
  todayText: {
    color: C.primary,
    fontWeight: '700',
  },
  todayWrap: {
    borderColor: C.primary,
    borderWidth: 1.5,
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekdayRow: {
    flexDirection: 'row',
    marginBottom: 4,
    marginTop: 10,
  },
  weekdayText: {
    color: C.textLight,
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
  yearItem: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  yearItemActive: {
    backgroundColor: C.primaryLight,
  },
  yearItemText: {
    color: C.textDark,
    fontSize: 15,
  },
  yearItemTextActive: {
    color: C.primary,
    fontWeight: '600',
  },
  yearList: {
    borderTopColor: C.divider,
    borderTopWidth: 1,
    marginTop: 4,
  },
});
