import type { AuthStore } from './authCore.mjs';

export function applySecurityHeaders(res: unknown): void;
export function handleAuthHttpRequest(
  req: unknown,
  res: unknown,
  authStore: AuthStore,
  opts?: {
    googleConfig?: { clientId: string; clientSecret: string; redirectUri?: string };
    exchangeGoogleCode?: (params: Record<string, string>) => Promise<Record<string, unknown>>;
    verifyGoogleIdToken?: (idToken: string) => Promise<Record<string, unknown>>;
  }
): Promise<boolean>;
