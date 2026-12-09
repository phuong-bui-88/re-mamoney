import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { C } from '@theme/index';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface SegmentedControlProps {
  segments: string[];
  selected: number;
  onSelect: (index: number) => void;
  /** Optional Ionicon shown before each label, by index. */
  icons?: readonly IconName[];
}

export default function SegmentedControl({
  segments,
  selected,
  onSelect,
  icons,
}: SegmentedControlProps): React.ReactElement {
  return (
    <View style={styles.container}>
      {segments.map((segment, index) => {
        const isActive = index === selected;
        const icon = icons?.[index];
        return (
          <TouchableOpacity
            key={segment}
            style={[styles.segment, isActive && styles.segmentActive]}
            onPress={() => onSelect(index)}
            activeOpacity={0.7}
          >
            {icon && (
              <View testID={`segment-icon-${index}`}>
                <Ionicons name={icon} size={18} color={isActive ? C.white : C.textDark} />
              </View>
            )}
            <Text style={[styles.segmentText, isActive && styles.segmentTextActive]}>
              {segment}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: C.grayLight,
    borderRadius: 14,
    flexDirection: 'row',
    gap: 4,
    padding: 3,
  },
  segment: {
    alignItems: 'center',
    borderRadius: 12,
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  segmentActive: {
    backgroundColor: C.primary,
    elevation: 3,
    shadowColor: C.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  segmentText: {
    color: C.textMedium,
    fontSize: 15,
    fontWeight: '600',
  },
  segmentTextActive: {
    color: C.white,
  },
});
