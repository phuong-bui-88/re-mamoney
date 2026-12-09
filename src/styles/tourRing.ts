import { StyleSheet } from 'react-native';
import { C } from '@theme/colors';

/** Ring drawn around the control the current hands-on guide step points at (keeps its own radius). */
export const tourRing = StyleSheet.create({
  ring: {
    borderColor: C.primary,
    borderWidth: 2,
  },
});
