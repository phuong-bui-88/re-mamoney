import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { C } from '@theme/index';

interface TabBarLabelProps {
  label: string;
  focused: boolean;
  color: string;
}

/** Bottom-tab label with a short underline bar under the active tab. */
export default function TabBarLabel({
  label,
  focused,
  color,
}: TabBarLabelProps): React.ReactElement {
  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color }]} numberOfLines={1}>
        {label}
      </Text>
      <View
        style={[styles.underline, focused && styles.underlineActive]}
        testID={focused ? 'tab-underline' : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 12,
    fontWeight: '500',
  },
  underline: {
    borderRadius: 2,
    height: 3,
    marginTop: 4,
    width: 56,
  },
  underlineActive: {
    backgroundColor: C.primary,
  },
  wrap: {
    alignItems: 'center',
  },
});
