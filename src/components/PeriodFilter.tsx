import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, ScrollView } from 'react-native';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { C } from '@theme/index';

export type ChartMode = 'bar' | 'line';

interface PeriodFilterProps {
  year: number;
  onYearChange: (year: number) => void;
  chartMode?: ChartMode;
  onChartModeToggle?: () => void;
  /** Rendered inside a padded card: no extra horizontal padding. */
  embedded?: boolean;
}

export default function PeriodFilter({
  year,
  onYearChange,
  chartMode = 'bar',
  onChartModeToggle,
  embedded = false,
}: PeriodFilterProps): React.ReactElement {
  const [yearOpen, setYearOpen] = useState(false);

  const currentYear = new Date().getFullYear();
  const years: number[] = [];
  for (let y = currentYear - 5; y <= currentYear + 1; y++) {
    years.push(y);
  }

  return (
    <View style={[styles.container, embedded && styles.containerEmbedded]}>
      {onChartModeToggle && (
        <TouchableOpacity
          style={[styles.toggleBtn, chartMode === 'line' && styles.toggleBtnActive]}
          onPress={onChartModeToggle}
          activeOpacity={0.7}
          testID="chart-mode-toggle"
          accessibilityRole="button"
          accessibilityLabel={chartMode === 'bar' ? 'Show line chart' : 'Show bar chart'}
        >
          <Ionicons
            name={chartMode === 'bar' ? 'analytics-outline' : 'bar-chart-outline'}
            size={18}
            color={C.primary}
          />
        </TouchableOpacity>
      )}
      <TouchableOpacity
        style={styles.yearBtn}
        onPress={() => setYearOpen(true)}
        activeOpacity={0.7}
        testID="period-year-btn"
      >
        <Text style={styles.yearText}>{String(year)}</Text>
        <Ionicons name="chevron-down" size={14} color={C.textMedium} />
      </TouchableOpacity>

      <Modal visible={yearOpen} transparent animationType="fade">
        <TouchableOpacity
          style={styles.overlayBase}
          onPress={() => setYearOpen(false)}
          activeOpacity={1}
        >
          <View style={styles.pickerContainer}>
            <Text style={styles.pickerTitle}>Select Year</Text>
            <ScrollView>
              {years.map((y) => (
                <TouchableOpacity
                  key={y}
                  style={[styles.pickerItem, y === year && styles.pickerItemActive]}
                  onPress={() => {
                    onYearChange(y);
                    setYearOpen(false);
                  }}
                >
                  <Text style={[styles.pickerItemText, y === year && styles.pickerItemTextActive]}>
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
  container: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'flex-end',
    paddingBottom: 8,
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  containerEmbedded: {
    marginBottom: 12,
    paddingBottom: 0,
    paddingHorizontal: 0,
    paddingTop: 0,
  },
  overlayBase: {
    alignItems: 'center',
    backgroundColor: C.textDark + '66',
    flex: 1,
    justifyContent: 'center',
  },
  pickerContainer: {
    backgroundColor: C.white,
    borderRadius: 14,
    maxHeight: '60%',
    paddingVertical: 16,
    width: '80%',
  },
  pickerItem: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  pickerItemActive: {
    backgroundColor: C.primaryLight,
  },
  pickerItemText: {
    color: C.textDark,
    fontSize: 15,
  },
  pickerItemTextActive: {
    color: C.primary,
    fontWeight: '600',
  },
  pickerTitle: {
    color: C.textDark,
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 12,
    textAlign: 'center',
  },
  toggleBtn: {
    alignItems: 'center',
    backgroundColor: C.white,
    borderRadius: 20,
    elevation: 2,
    height: 40,
    justifyContent: 'center',
    shadowColor: C.textDark,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    width: 40,
  },
  toggleBtnActive: {
    backgroundColor: C.primaryLight,
  },
  yearBtn: {
    alignItems: 'center',
    backgroundColor: C.white,
    borderRadius: 20,
    elevation: 2,
    flexDirection: 'row',
    gap: 6,
    height: 40,
    paddingHorizontal: 18,
    shadowColor: C.textDark,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
  },
  yearText: {
    color: C.textDark,
    fontSize: 15,
    fontWeight: '600',
  },
});
