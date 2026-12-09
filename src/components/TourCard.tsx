import { Ionicons } from '@react-native-vector-icons/ionicons';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTourStore } from '@store/tourStore';
import { C, TAB_BAR_CLEARANCE } from '@theme/index';
import { TOURS } from '@utils/tour';

type NavigateToTab = (name: 'Main', params: { screen: string }) => void;

/**
 * Guided-tour coach card: a dark card at the top of the tab area that walks a new account
 * through the app. Each step opens its own tab; Done or Skip marks the tour as seen.
 */
export default function TourCard(): React.ReactElement | null {
  const { active, tour, step, dayOpen, next, back, done, finish } = useTourStore();
  const navigation = useNavigation();
  const [hintOpen, setHintOpen] = useState(false);
  const { title, steps } = TOURS[tour];
  const current = steps[step];
  const tab = current?.tab;
  // A hands-on tour (the user really does each step) sits at the bottom with no dim,
  // so the calendar and the rest of the screen stay tappable.
  const handsOn = steps.some((s) => s.waitFor);

  // Close the hint whenever the step or the tour changes.
  useEffect(() => {
    setHintOpen(false);
  }, [step, tour]);

  // Open the step's tab only when the tab changes: navigating on every step would close
  // the Edit screen that a hands-on step has just opened.
  useEffect(() => {
    if (!active || !tab) return;
    // The card lives at the stack level, so reach the tab through the nested "Main" navigator.
    (navigation.navigate as unknown as NavigateToTab)('Main', { screen: tab });
  }, [active, tour, tab, navigation]);

  if (!active || !current) return null;

  // Steps drawn elsewhere (TourHint in the day window or on the Edit screen) hide the card,
  // except a day-window step while no day is open: the card then says to open one.
  const where = current.where ?? 'screen';
  const showClosedText = where === 'day-modal' && !dayOpen;
  if (where !== 'screen' && !showClosedText) return null;
  const text = showClosedText ? (current.closedText ?? current.text) : current.text;

  const isFirst = step === 0;
  const isLast = step === steps.length - 1;
  const showBack = !isFirst && !handsOn;

  return (
    <View style={styles.root} pointerEvents="box-none">
      {!handsOn && <View style={styles.dim} pointerEvents="none" testID="tour-dim" />}
      <View style={[styles.card, handsOn && styles.cardBottom]} testID="tour-card">
        {title && (
          <Text style={styles.title} testID="tour-title">
            {title.toUpperCase()}
          </Text>
        )}
        <View style={styles.headerRow}>
          <Ionicons name="bulb-outline" size={20} color={C.primary} />
          <Text style={styles.stepLabel} testID="tour-step-label">
            {`STEP ${step + 1} / ${steps.length}`}
          </Text>
          <Ionicons name="chevron-forward" size={14} color={C.primary} />
          <View style={styles.spacer} />
          <TouchableOpacity onPress={finish} testID="tour-skip" hitSlop={8}>
            <Text style={styles.skip}>Skip</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.text} testID="tour-text">
          {text}
        </Text>

        <TouchableOpacity
          style={styles.hintToggle}
          onPress={() => setHintOpen((open) => !open)}
          testID="tour-hint-toggle"
        >
          <Ionicons name="help-circle-outline" size={16} color={C.primary} />
          <Text style={styles.hintToggleText}>Need a hint?</Text>
        </TouchableOpacity>
        {hintOpen && (
          <Text style={styles.hint} testID="tour-hint">
            {current.hint}
          </Text>
        )}

        <View style={styles.actions}>
          {current.waitFor && (
            <Text style={styles.waiting} testID="tour-waiting">
              Do it to continue
            </Text>
          )}
          {showBack && (
            <TouchableOpacity style={styles.backButton} onPress={back} testID="tour-back">
              <Text style={styles.backText}>Back</Text>
            </TouchableOpacity>
          )}
          {!current.waitFor && (
            <TouchableOpacity
              style={styles.nextButton}
              onPress={isLast ? done : next}
              testID="tour-next"
            >
              <Text style={styles.nextText}>{isLast ? 'Done' : 'Next'}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'flex-end',
    marginTop: 14,
  },
  backButton: {
    borderColor: C.textMedium,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  backText: {
    color: C.tourText,
    fontSize: 14,
    fontWeight: '600',
  },
  card: {
    backgroundColor: C.tourBg,
    borderRadius: 22,
    elevation: 10,
    marginHorizontal: 14,
    marginTop: 14,
    padding: 18,
    shadowColor: C.textDark,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
  },
  cardBottom: {
    bottom: TAB_BAR_CLEARANCE,
    left: 0,
    marginTop: 0,
    position: 'absolute',
    right: 0,
  },
  dim: {
    backgroundColor: C.overlay,
    bottom: TAB_BAR_CLEARANCE,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  hint: {
    color: C.tourText,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
  },
  hintToggle: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexDirection: 'row',
    gap: 6,
    marginTop: 10,
  },
  hintToggleText: {
    color: C.primary,
    fontSize: 14,
    fontWeight: '600',
  },
  nextButton: {
    backgroundColor: C.primary,
    borderRadius: 18,
    paddingHorizontal: 22,
    paddingVertical: 8,
  },
  nextText: {
    color: C.white,
    fontSize: 14,
    fontWeight: '700',
  },
  root: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  skip: {
    color: C.textLight,
    fontSize: 14,
  },
  spacer: {
    flex: 1,
  },
  stepLabel: {
    color: C.primary,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
  },
  text: {
    color: C.tourText,
    fontSize: 16,
    lineHeight: 23,
    marginTop: 8,
  },
  title: {
    color: C.tourText,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 8,
    opacity: 0.7,
  },
  waiting: {
    alignSelf: 'center',
    color: C.textLight,
    fontSize: 13,
    fontStyle: 'italic',
  },
});
