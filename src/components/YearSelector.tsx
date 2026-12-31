import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, ScrollView } from 'react-native';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { C } from '@theme/index';

interface YearSelectorProps {
  year: number;
  onYearChange: (year: number) => void;
}

export default function YearSelector({
  year,
  onYearChange,
}: YearSelectorProps): React.ReactElement {
  const [yearOpen, setYearOpen] = useState(false);

  const currentYear = new Date().getFullYear();
  const years: number[] = [];
  for (let y = currentYear - 5; y <= currentYear + 1; y++) {
    years.push(y);
  }

  return (
    <>
      <TouchableOpacity
        style={styles.yearBtn}
        onPress={() => setYearOpen(true)}
        activeOpacity={0.7}
        testID="year-selector"
        accessibilityRole="button"
        accessibilityLabel={`Year ${year}`}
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
                  testID={`year-selector-${y}`}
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
    </>
  );
}

const styles = StyleSheet.create({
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
