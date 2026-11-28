import type { AuthStore } from './authCore.mjs';

export const SESSION_COOKIE_NAME: string;
export function parseCookies(cookieHeader: string | undefined): Record<string, string>;
export function extractBearerOrCookieToken(req: unknown): string;
export function verifyHttpSession(
  req: unknown,
  authStore: AuthStore
): { token: string; account: Record<string, unknown>; payload: Record<string, unknown> } | null;
export function buildSessionCookieHeader(token: string, maxAgeSec: number, isHttps: boolean): string;
export function sanitizeWhitelistFields(raw: unknown, allowedKeys: string[]): Record<string, unknown>;
