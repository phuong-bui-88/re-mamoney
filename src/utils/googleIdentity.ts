/**
 * Non-web stub for Google Identity Services. GIS is only used on mobile web
 * (see googleIdentity.web.ts); native uses expo-auth-session instead.
 */

export function isGoogleIdentityConfigured(): boolean {
  return false;
}

export async function promptGoogleIdToken(): Promise<string | null> {
  return null;
}
