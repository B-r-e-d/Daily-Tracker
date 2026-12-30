export const GOOGLE_DRIVE_APPDATA_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: GisTokenResponse) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
  }) => GisTokenClient;
  revoke: (token: string, done?: () => void) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleAccountsOAuth2;
      };
    };
  }
}

let gisLoadPromise: Promise<void> | null = null;
let cachedToken: { accessToken: string; expiresAt: number } | null = null;

export function getGoogleClientId(): string {
  const raw = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'your-client-id.apps.googleusercontent.com') {
    return '';
  }
  return trimmed;
}

export function isGoogleDriveConfigured(): boolean {
  return getGoogleClientId().length > 0;
}

export function getCachedAccessToken(): string | null {
  if (!cachedToken) return null;
  // Refresh 60 seconds before expiry
  if (Date.now() >= cachedToken.expiresAt - 60_000) return null;
  return cachedToken.accessToken;
}

export function clearCachedAccessToken(): void {
  cachedToken = null;
}

function loadGisScript(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Google Identity Services requires a browser environment'));
  }
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SCRIPT_URL}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => {
        gisLoadPromise = null;
        reject(new Error('Failed to load Google Sign-In script'));
      }, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoadPromise = null;
      reject(new Error('Failed to load Google Sign-In script. Check your internet connection.'));
    };
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

export async function requestGoogleAccessToken(
  interactive: boolean
): Promise<{ accessToken: string; expiresAt: number }> {
  const clientId = getGoogleClientId();
  if (!clientId) {
    throw new Error('Google Drive sync is not configured (missing VITE_GOOGLE_CLIENT_ID).');
  }

  const existing = getCachedAccessToken();
  if (existing && cachedToken && !interactive) {
    return cachedToken;
  }

  await loadGisScript();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google Identity Services failed to initialize.');
  }

  return new Promise<{ accessToken: string; expiresAt: number }>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: GOOGLE_DRIVE_APPDATA_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error_description || resp.error || 'Google sign-in failed'));
          return;
        }
        const expiresInMs = (resp.expires_in ?? 3600) * 1000;
        cachedToken = {
          accessToken: resp.access_token,
          expiresAt: Date.now() + expiresInMs,
        };
        resolve(cachedToken);
      },
      error_callback: (err) => {
        reject(new Error(err.message || err.type || 'Google sign-in was cancelled'));
      },
    });

    client.requestAccessToken({ prompt: interactive ? 'consent' : '' });
  });
}

export async function revokeGoogleAccessToken(token: string): Promise<void> {
  clearCachedAccessToken();
  if (!token) return;
  try {
    await loadGisScript();
    const oauth2 = window.google?.accounts?.oauth2;
    if (oauth2) {
      await new Promise<void>((resolve) => {
        oauth2.revoke(token, () => resolve());
      });
    }
  } catch {
    // Ignore revoke errors when offline
  }
}
