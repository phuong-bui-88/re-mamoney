import React, { useEffect, useRef } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Google from 'expo-auth-session/providers/google';
import { useAuthStore } from '@store/index';
import { C } from '@theme/colors';
import GoogleButton from './GoogleButton';

export const EXPO_GO_MESSAGE =
  'Google sign-in needs a development build. It does not work in Expo Go.';
export const MISSING_CLIENT_ID_MESSAGE =
  'Google sign-in is not configured for this platform. Add the Google client ID to .env.local.';

/** Client ID for the running native platform. EXPO_PUBLIC_* must be read statically. */
function getPlatformClientId(): string | undefined {
  const id = Platform.select({
    ios: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    android: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
    default: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  });
  return id ? id : undefined;
}

function getUnavailableReason(): string | null {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return EXPO_GO_MESSAGE;
  if (!getPlatformClientId()) return MISSING_CLIENT_ID_MESSAGE;
  return null;
}

function ConfiguredGoogleSignInButton(): React.ReactElement {
  const { signInWithGoogle, isLoading, setError } = useAuthStore();
  const handledResponse = useRef(false);

  const [, response, promptAsync] = Google.useIdTokenAuthRequest({
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || undefined,
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || undefined,
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || undefined,
  });

  useEffect(() => {
    if (!response || handledResponse.current) return;
    handledResponse.current = true;

    if (response.type === 'success') {
      const idToken = response.params.id_token;
      if (!idToken) {
        setError('Google did not return an ID token. Check your OAuth client IDs.');
        return;
      }
      // signInWithGoogle already stores the error message on failure.
      signInWithGoogle(idToken).catch(() => {});
    } else if (response.type !== 'cancel' && response.type !== 'dismiss') {
      setError('Google sign-in failed. Please try again.');
    }
  }, [response, signInWithGoogle, setError]);

  const handlePress = () => {
    handledResponse.current = false;
    setError(null);
    promptAsync().catch((error: Error) => setError(error.message));
  };

  return <GoogleButton onPress={handlePress} loading={isLoading} />;
}

function UnavailableGoogleSignInButton({ reason }: { reason: string }): React.ReactElement {
  return (
    <View>
      <GoogleButton onPress={() => {}} disabled />
      <Text style={styles.hint} testID="google-sign-in-unavailable">
        {reason}
      </Text>
    </View>
  );
}

export default function GoogleSignInButton(): React.ReactElement {
  const reason = getUnavailableReason();
  // Split so useIdTokenAuthRequest only runs when a client ID exists: it throws otherwise.
  return reason ? (
    <UnavailableGoogleSignInButton reason={reason} />
  ) : (
    <ConfiguredGoogleSignInButton />
  );
}

const styles = StyleSheet.create({
  hint: {
    color: C.textMuted,
    fontSize: 12,
    marginBottom: 10,
    textAlign: 'center',
  },
});
