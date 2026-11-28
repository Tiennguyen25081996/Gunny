import type { AuthStore } from './authCore.mjs';

export function applySecurityHeaders(res: unknown): void;
export function handleAuthHttpRequest(
  req: unknown,
  res: unknown,
  authStore: AuthStore
): Promise<boolean>;
