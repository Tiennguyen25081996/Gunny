export interface PublicAuthUser {
  accountId: string;
  username: string;
  displayName: string;
  authProvider?: 'local' | 'google';
  email?: string;
  level: number;
  exp: number;
  expToNext: number;
  gold: number;
  preferredTeam: 1 | 2;
  weaponId: 'brick' | 'thunder' | 'fridge' | 'bazooka' | 'boomerang';
  enhanceLevel: number;
  stats: {
    atk: number;
    def: number;
    agi: number;
    luk: number;
    dmg: number;
    arm: number;
    hp: number;
    cp: number;
  };
}

export function sanitizeDisplayName(raw: unknown): string;
export function validateUsername(raw: unknown): { ok: boolean; username?: string; key?: string; message?: string };
export function validatePassword(raw: unknown, username?: string): { ok: boolean; message?: string };

export class AuthStore {
  constructor(opts?: {
    storagePath?: string | null;
    maxLoginAttempts?: number;
    loginWindowMs?: number;
    maxRegisterPerHour?: number;
    sessionTtlMs?: number;
    requireCaptcha?: boolean;
    secret?: string;
  });
  createCaptcha(): { captchaToken: string; question: string };
  verifyCaptcha(captchaToken: string, rawAnswer: unknown): { ok: boolean; message?: string };
  register(
    inputRaw: Record<string, unknown>,
    ip?: string
  ): { ok: boolean; status: number; message?: string; user?: PublicAuthUser; sessionToken?: string };
  login(
    inputRaw: Record<string, unknown>,
    ip?: string
  ): { ok: boolean; status: number; retryAfterSec?: number; message?: string; user?: PublicAuthUser; sessionToken?: string };
  createGoogleOAuthTransaction(opts?: { preferredTeam?: number; starterWeaponId?: string }): {
    state: string;
    bindSecret: string;
    codeChallenge: string;
    nonce: string;
  };
  consumeGoogleOAuthTransaction(state: string, bindCookie: string): {
    bindSecret: string;
    codeVerifier: string;
    nonce: string;
    preferredTeam: 1 | 2;
    starterWeaponId: string;
  } | null;
  loginOrRegisterWithGoogle(
    claimsRaw: Record<string, unknown>,
    opts?: { preferredTeam?: number; starterWeaponId?: string },
    ip?: string
  ): { ok: boolean; status: number; isNew?: boolean; message?: string; user?: PublicAuthUser; sessionToken?: string };
  issueGoogleExchangeCode(accountId: string, bindSecret: string, isNew: boolean): string;
  redeemGoogleExchangeCode(
    code: string,
    bindCookie: string
  ): { isNew: boolean; user: PublicAuthUser; sessionToken: string } | null;
  addSessionListener(fn: (info: { accountId: string; jti: string; prevJti: string | null }) => void): () => void;
  verifySessionTokenDetailed(token: string): {
    ok: boolean;
    reason?: 'invalid' | 'revoked' | 'session_replaced';
    account?: Record<string, unknown>;
    payload?: Record<string, unknown>;
  };
  verifySessionToken(token: string): { account: Record<string, unknown>; payload: Record<string, unknown> } | null;
  revokeToken(token: string): void;
  issueWsTicket(accountId: string, sessionJti?: string | null): string | null;
  redeemWsTicket(ticket: string): Record<string, unknown> | null;
  getAccountById(accountId: string): Record<string, unknown> | null;
  adjustGold(accountId: string, delta: number): number | null;
  applyFarmGoldDelta(accountId: string, delta: number): { ok: boolean; message?: string; gold: number } | null;
  grantExp(accountId: string, amount: number): {
    user: PublicAuthUser;
    oldLevel: number;
    level: number;
    exp: number;
    expToNext: number;
    leveledUpCount: number;
    rewardGold: number;
    rewardStones: number;
    rewardKeys: number;
  } | null;
  updatePreferences(accountId: string, patchRaw: Record<string, unknown>): PublicAuthUser | null;
  toPublicUser(acc: Record<string, unknown>): PublicAuthUser;
}
