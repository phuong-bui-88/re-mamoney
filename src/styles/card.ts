import { StyleSheet } from 'react-native';
import { C } from '@theme/index';

/** The rounded white card every screen uses (see layout/h1.png). */
export const cardStyles = StyleSheet.create({
  card: {
    backgroundColor: C.cardBg,
    borderRadius: 24,
    elevation: 3,
    marginHorizontal: 16,
    marginVertical: 8,
    shadowColor: C.textDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
  },
});
