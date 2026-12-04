import React, { useState } from 'react';
import { View, TextInput, TouchableOpacity, Text, StyleSheet, Platform } from 'react-native';
import { useAuthStore } from '@store/index';
import GoogleSignInButton from '@components/GoogleSignInButton';
import { C } from '@theme/colors';

export const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    backgroundColor: C.blue,
    borderRadius: 8,
    marginBottom: 10,
    padding: 15,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: C.white,
    fontSize: 16,
    fontWeight: 'bold',
  },
  container: {
    backgroundColor: C.white,
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  debugDomain: {
    color: C.textMuted,
    fontSize: 11,
    marginTop: 20,
    textAlign: 'center',
  },
  divider: {
    color: C.textMuted,
    marginBottom: 15,
    textAlign: 'center',
  },
  errorText: {
    color: C.red,
    marginBottom: 15,
    textAlign: 'center',
  },
  input: {
    borderColor: C.border,
    borderRadius: 8,
    borderWidth: 1,
    fontSize: 16,
    marginBottom: 15,
    padding: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 30,
    textAlign: 'center',
  },
  toggleText: {
    color: C.blue,
    marginTop: 15,
    textAlign: 'center',
  },
});

export default function LoginScreen(): React.ReactElement {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLogin, setIsLogin] = useState(true);
  const { signIn, signUp, isLoading, error, setError, clearError } = useAuthStore();

  const handleAuth = async () => {
    if (!email || !password) {
      setError('Please fill in all fields');
      return;
    }

    clearError();
    try {
      if (isLogin) {
        await signIn(email, password);
      } else {
        await signUp(email, password);
      }
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{isLogin ? 'Sign In' : 'Sign Up'}</Text>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <TextInput
        style={styles.input}
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        editable={!isLoading}
        keyboardType="email-address"
        autoCapitalize="none"
      />

      <TextInput
        style={styles.input}
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        editable={!isLoading}
        secureTextEntry
      />

      <TouchableOpacity
        style={[styles.button, isLoading && styles.buttonDisabled]}
        onPress={handleAuth}
        disabled={isLoading}
      >
        <Text style={styles.buttonText}>{isLogin ? 'Sign In' : 'Sign Up'}</Text>
      </TouchableOpacity>

      <Text style={styles.divider}>or</Text>

      <GoogleSignInButton />

      <Text style={styles.toggleText} onPress={() => setIsLogin(!isLogin)}>
        {isLogin ? "Don't have an account? Sign Up" : 'Already have an account? Sign In'}
      </Text>

      {Platform.OS === 'web' && typeof window !== 'undefined' ? (
        <Text style={styles.debugDomain}>Sign-in domain: {window.location.origin}</Text>
      ) : null}
    </View>
  );
}
