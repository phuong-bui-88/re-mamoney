import React, { useEffect, useMemo, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { C } from '@theme/index';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const DAY_LABELS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

interface DatePickerModalProps {
  visible: boolean;
  /** The date shown as selected each time the picker opens. */
  value: Date;
  title?: string;
  onConfirm: (date: Date) => void;
  onClose: () => void;
}

const startOfDay = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const validOrToday = (d: Date): Date => (isNaN(d.getTime()) ? new Date() : d);

/** Month calendar in a modal: pick a day, then OK. Monday-first weeks. */
export default function DatePickerModal({
  visible,
  value: rawValue,
  title = 'Select Date',
  onConfirm,
  onClose,
}: DatePickerModalProps): React.ReactElement {
  const value = validOrToday(rawValue);
  const [selected, setSelected] = useState(() => startOfDay(value));
  const [viewMonth, setViewMonth] = useState(value.getMonth());
  const [viewYear, setViewYear] = useState(value.getFullYear());

  // Every opening starts from the caller's value; a cancelled pick is not kept.
  useEffect(() => {
    if (!visible) return;
    setSelected(startOfDay(value));
    setViewMonth(value.getMonth());
    setViewYear(value.getFullYear());
  }, [visible]); // value is read only at open time on purpose

  const calendarDays = useMemo(() => {
    const total = new Date(viewYear, viewMonth + 1, 0).getDate();
    const weekday = new Date(viewYear, viewMonth, 1).getDay();
    const lead = weekday === 0 ? 6 : weekday - 1;
    const cells: (number | null)[] = [];
    for (let i = 0; i < lead; i++) cells.push(null);
    for (let d = 1; d <= total; d++) cells.push(d);
    return cells;
  }, [viewMonth, viewYear]);

  const navigateMonth = (delta: number): void => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewMonth(d.getMonth());
    setViewYear(d.getFullYear());
  };

  const handleToday = (): void => {
    const now = new Date();
    setViewMonth(now.getMonth());
    setViewYear(now.getFullYear());
    setSelected(startOfDay(now));
  };

  const today = new Date();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={styles.overlay} onPress={onClose} activeOpacity={1}>
        <View style={styles.container} testID="date-picker-modal">
          <Text style={styles.title}>{title}</Text>

          <View style={styles.nav}>
            <TouchableOpacity
              onPress={() => navigateMonth(-1)}
              style={styles.navBtn}
              activeOpacity={0.6}
              testID="calendar-prev-month"
              accessibilityLabel="Previous month"
            >
              <Ionicons name="chevron-back" size={20} color={C.textDark} />
            </TouchableOpacity>
            <Text style={styles.monthYear} testID="calendar-month-year">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </Text>
            <TouchableOpacity
              onPress={() => navigateMonth(1)}
              style={styles.navBtn}
              activeOpacity={0.6}
              testID="calendar-next-month"
              accessibilityLabel="Next month"
            >
              <Ionicons name="chevron-forward" size={20} color={C.textDark} />
            </TouchableOpacity>
          </View>

          <View style={styles.weekRow}>
            {DAY_LABELS.map((label) => (
              <Text key={label} style={styles.weekLabel}>
                {label}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {calendarDays.map((day, idx) => {
              if (day === null) {
                return <View key={`empty-${idx}`} style={styles.dayCell} />;
              }
              const isToday =
                day === today.getDate() &&
                viewMonth === today.getMonth() &&
                viewYear === today.getFullYear();
              const isSelected =
                day === selected.getDate() &&
                viewMonth === selected.getMonth() &&
                viewYear === selected.getFullYear();
              return (
                <TouchableOpacity
                  key={`day-${day}`}
                  testID={`calendar-day-${day}`}
                  style={[
                    styles.dayCell,
                    isToday && !isSelected && styles.dayToday,
                    isSelected && styles.daySelected,
                  ]}
                  onPress={() => setSelected(new Date(viewYear, viewMonth, day))}
                  activeOpacity={0.6}
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text
                    style={[
                      styles.dayText,
                      isToday && !isSelected && styles.dayTodayText,
                      isSelected && styles.daySelectedText,
                    ]}
                  >
                    {day}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.todayBtn}
              onPress={handleToday}
              activeOpacity={0.7}
              testID="calendar-today"
            >
              <Text style={styles.todayText}>Today</Text>
            </TouchableOpacity>
            <View style={styles.footerRight}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={onClose}
                activeOpacity={0.7}
                testID="calendar-cancel"
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.okBtn}
                onPress={() => onConfirm(selected)}
                activeOpacity={0.7}
                testID="calendar-ok"
              >
                <Text style={styles.okText}>OK</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  cancelText: {
    color: C.textMedium,
    fontSize: 14,
    fontWeight: '600',
  },
  container: {
    backgroundColor: C.white,
    borderRadius: 14,
    padding: 16,
    width: '88%',
  },
  dayCell: {
    alignItems: 'center',
    borderRadius: 20,
    height: 40,
    justifyContent: 'center',
    width: `${100 / 7}%`,
  },
  daySelected: {
    backgroundColor: C.blue,
  },
  daySelectedText: {
    color: C.white,
    fontWeight: '700',
  },
  dayText: {
    color: C.textDark,
    fontSize: 14,
  },
  dayToday: {
    borderColor: C.blue,
    borderWidth: 1.5,
  },
  dayTodayText: {
    color: C.blue,
    fontWeight: '700',
  },
  footer: {
    alignItems: 'center',
    borderTopColor: C.border,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
  },
  footerRight: {
    flexDirection: 'row',
    gap: 8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  monthYear: {
    color: C.textDark,
    fontSize: 15,
    fontWeight: '700',
  },
  nav: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  navBtn: {
    padding: 6,
  },
  okBtn: {
    backgroundColor: C.blue,
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  okText: {
    color: C.white,
    fontSize: 14,
    fontWeight: '700',
  },
  overlay: {
    alignItems: 'center',
    backgroundColor: C.textDark + '66',
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    color: C.textDark,
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 12,
    textAlign: 'center',
  },
  todayBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  todayText: {
    color: C.blue,
    fontSize: 14,
    fontWeight: '600',
  },
  weekLabel: {
    color: C.textLight,
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
});
