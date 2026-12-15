import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { C } from '@theme/index';

interface ScreenHeaderProps {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  testID?: string;
  /** Optional action at the end of the row, e.g. a Select button. */
  right?: React.ReactNode;
}

/** Page title with a mint icon tile, drawn inside the screen instead of the nav header. */
export default function ScreenHeader({
  icon,
  title,
  testID,
  right,
}: ScreenHeaderProps): React.ReactElement {
  return (
    <View style={styles.header} testID={testID}>
      <View style={styles.iconTile} testID="screen-header-icon">
        <Ionicons name={icon} size={24} color={C.primary} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {right != null && <View style={styles.right}>{right}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 14,
    paddingBottom: 8,
    paddingHorizontal: 16,
    paddingTop: 20,
  },
  iconTile: {
    alignItems: 'center',
    backgroundColor: C.primaryLight,
    borderRadius: 14,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  right: {
    marginLeft: 'auto',
  },
  title: {
    color: C.textDark,
    fontSize: 28,
    fontWeight: '800',
  },
});
