/**
 * Google Identity Services (GIS) One Tap / ID-token sign-in for web.
 *
 * Used on mobile web where Firebase's signInWithRedirect loses its
 * sessionStorage pending flag during the cross-site round-trip on iOS Safari.
 * GIS returns an id_token credential in-page — no redirect, no iframe.
 */

const GIS_SRC = 'https://accounts.google.com/gsi/client';
const GIS_TIMEOUT_MS = 120_000;

interface GisCredentialResponse {
  credential?: string;
}

interface GisPromptNotification {
  isNotDisplayed?: () => boolean;
  isSkippedMoment?: () => boolean;
  isDismissedMoment?: () => boolean;
}

interface GisIdApi {
  initialize(config: {
    client_id: string;
    callback: (response: GisCredentialResponse) => void;
  }): void;
  prompt(listener?: (notification: GisPromptNotification) => void): void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GisIdApi } };
  }
}

function getClientId(): string {
  return process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '';
}

export function isGoogleIdentityConfigured(): boolean {
  return typeof window !== 'undefined' && getClientId().length > 0;
}

let gisPromise: Promise<GisIdApi | null> | null = null;

function loadGisScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = GIS_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Identity Services'));
    document.head.appendChild(script);
  });
}

async function getGis(): Promise<GisIdApi | null> {
  if (!isGoogleIdentityConfigured()) return null;
  if (!gisPromise) {
    gisPromise = loadGisScript()
      .then(() => window.google?.accounts?.id ?? null)
      .catch((error) => {
        console.error('[GoogleSignIn] GIS load failed', error);
        return null;
      });
  }
  return gisPromise;
}

/**
 * Show the Google One Tap prompt and resolve with the OIDC id_token,
 * or null when Google declines to display it / the user dismisses it.
 */
export async function promptGoogleIdToken(): Promise<string | null> {
  const gis = await getGis();
  if (!gis) return null;

  return new Promise((resolve) => {
    let settled = false;
    const done = (token: string | null) => {
      if (!settled) {
        settled = true;
        resolve(token);
      }
    };
    const timeout = setTimeout(() => done(null), GIS_TIMEOUT_MS);

    gis.initialize({
      client_id: getClientId(),
      callback: (response) => {
        clearTimeout(timeout);
        done(response.credential ?? null);
      },
    });
    gis.prompt((notification) => {
      if (
        notification.isNotDisplayed?.() ||
        notification.isSkippedMoment?.() ||
        notification.isDismissedMoment?.()
      ) {
        clearTimeout(timeout);
        done(null);
      }
    });
  });
}
