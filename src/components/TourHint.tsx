import { Ionicons } from '@react-native-vector-icons/ionicons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTransactionStore } from '@store/index';
import { useTourStore } from '@store/tourStore';
import { C } from '@theme/index';
import { TOURS, TourPlace } from '@utils/tour';

interface TourHintProps {
  where: Exclude<TourPlace, 'screen'>;
}

/**
 * Hands-on guide instruction drawn inside a screen or window the tab card cannot reach
 * (the day window is a Modal, the Edit screen is above the tabs). Shows only while the
 * current tour step belongs to `where`.
 */
export default function TourHint({ where }: TourHintProps): React.ReactElement | null {
  const { active, tour, step, targetId, finish, notify } = useTourStore();
  const { title, steps } = TOURS[tour];
  const current = steps[step];

  if (!active || !current || current.where !== where) return null;

  const handleDeleteHere = async (): Promise<void> => {
    if (!targetId) return;
    try {
      await useTransactionStore.getState().deleteTransaction(targetId);
      notify('transaction-deleted', targetId);
    } catch {
      // The store keeps the error; the step simply stays until the delete works.
    }
  };

  return (
    <View style={styles.bubble} testID="tour-hint-bubble">
      <View style={styles.headerRow}>
        <Ionicons name="bulb-outline" size={16} color={C.primary} />
        <Text style={styles.stepLabel} testID="tour-hint-step">
          {`${title ? `${title.toUpperCase()} · ` : ''}STEP ${step + 1} / ${steps.length}`}
        </Text>
        <View style={styles.spacer} />
        <TouchableOpacity onPress={finish} testID="tour-hint-skip" hitSlop={8}>
          <Text style={styles.skip}>Skip</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.text} testID="tour-hint-text">
        {current.text}
      </Text>
      {current.deleteFallback && targetId && (
        <TouchableOpacity onPress={handleDeleteHere} testID="tour-delete-fallback" hitSlop={8}>
          <Text style={styles.fallback}>Can&apos;t swipe? Delete it here</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    backgroundColor: C.tourBg,
    borderRadius: 16,
    marginHorizontal: 12,
    marginVertical: 8,
    padding: 12,
  },
  fallback: {
    color: C.primary,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 8,
    textDecorationLine: 'underline',
  },
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  skip: {
    color: C.textLight,
    fontSize: 13,
  },
  spacer: {
    flex: 1,
  },
  stepLabel: {
    color: C.primary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  text: {
    color: C.tourText,
    fontSize: 15,
    lineHeight: 21,
    marginTop: 6,
  },
});
