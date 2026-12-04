import React from 'react';
import { useAuthStore } from '@store/index';
import { isMobileDevice } from '@utils/platform';
import { isGoogleIdentityConfigured, promptGoogleIdToken } from '@utils/googleIdentity.web';
import { authErrorText } from '@utils/authError';
import GoogleButton from './GoogleButton';

const POPUP_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/operation-not-supported-in-this-environment',
]);

// Diagnostic: decode the JWT payload (no signature check) to log which OAuth
// client the id_token was issued for — Firebase rejects tokens whose `aud`
// doesn't match a client the project's Google provider accepts.
const logIdTokenClaims = (idToken: string) => {
  try {
    const payload = JSON.parse(atob(idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    console.info('[GoogleSignIn] id_token claims', {
      aud: payload.aud,
      iss: payload.iss,
      exp: payload.exp ? new Date(payload.exp * 1000).toISOString() : undefined,
    });
  } catch {
    console.info('[GoogleSignIn] id_token claims undecodable');
  }
};

export default function GoogleSignInButton(): React.ReactElement {
  const { signInWithGoogle, signInWithGoogleRedirect, isLoading, setError } = useAuthStore();

  const handlePress = async () => {
    setError(null);
    try {
      const origin = window?.location?.origin ?? 'n/a';
      // Mobile browsers can't complete the popup handshake — the whole tab
      // navigates away and never returns. Redirect works everywhere.
      if (isMobileDevice()) {
        // iOS Safari loses Firebase's sessionStorage pending-redirect flag during
        // the cross-site round-trip, so prefer GIS One Tap which returns an
        // id_token in-page. Fall back to the Firebase redirect on any failure.
        if (isGoogleIdentityConfigured()) {
          console.info('[GoogleSignIn] mobile → GIS', origin);
          const idToken = await promptGoogleIdToken();
          if (idToken) {
            logIdTokenClaims(idToken);
            await signInWithGoogle(idToken);
            return;
          }
          console.info('[GoogleSignIn] GIS unavailable, falling back to redirect', origin);
        } else {
          console.info('[GoogleSignIn] mobile → redirect flow (GIS not configured)', origin);
        }
        await signInWithGoogleRedirect();
        return;
      }
      console.info('[GoogleSignIn] desktop → popup flow', origin);
      await signInWithGoogle();
    } catch (error) {
      console.error('[GoogleSignIn] sign-in failed', error);
      const code = (error as { code?: string }).code;
      if (code === 'auth/popup-closed-by-user') return;
      if (code && POPUP_FALLBACK_CODES.has(code)) {
        try {
          await signInWithGoogleRedirect();
        } catch (redirectError) {
          console.error('[GoogleSignIn] redirect fallback failed', redirectError);
          setError(authErrorText(redirectError));
        }
        return;
      }
      setError(authErrorText(error));
    }
  };

  return <GoogleButton onPress={handlePress} loading={isLoading} />;
}
