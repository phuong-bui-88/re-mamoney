import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@react-native-vector-icons/ionicons';
import { C } from '@theme/colors';

interface GoogleButtonProps {
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}

export default function GoogleButton({
  onPress,
  disabled = false,
  loading = false,
}: GoogleButtonProps): React.ReactElement {
  return (
    <TouchableOpacity
      style={[styles.button, (disabled || loading) && styles.buttonDisabled]}
      onPress={onPress}
      disabled={disabled || loading}
      testID="google-sign-in-button"
    >
      {loading ? (
        <ActivityIndicator color={C.blue} />
      ) : (
        <View style={styles.content}>
          <Ionicons name="logo-google" size={18} color="#4285F4" />
          <Text style={styles.text}>Continue with Google</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    backgroundColor: C.white,
    borderColor: C.border,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 10,
    padding: 15,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  content: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  text: {
    color: C.textDark,
    fontSize: 16,
    fontWeight: '600',
  },
});
