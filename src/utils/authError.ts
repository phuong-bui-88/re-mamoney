/**
 * Human-readable text for a Firebase Auth error, keeping the error code
 * for debugging. auth/unauthorized-domain gets a friendly message because
 * it is the most common failure on web deployments.
 */
export function authErrorText(error: unknown): string {
  const code = (error as { code?: string })?.code;
  const message = error instanceof Error ? error.message : String(error);

  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not authorized for Google sign-in. Add it in Firebase Console → Authentication → Settings → Authorized domains.';
  }

  return code ? `${message} (${code})` : message;
}
