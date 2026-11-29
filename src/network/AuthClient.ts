import type { PublicAuthUser } from '../../server/authCore.mjs';
import { WeaponId } from '../types/game';
import { PlayerStore } from '../systems/PlayerStore';

export interface CaptchaChallenge {
  captchaToken: string;
  question: string;
}

export interface AuthResponse {
  ok: boolean;
  isNew?: boolean;
  message?: string;
  retryAfterSec?: number;
  user?: PublicAuthUser;
  sessionToken?: string;
}

export interface AuthProvidersStatus {
  googleEnabled: boolean;
  googleCallbackUrl: string;
}

export class AuthClient {
  public static onSessionInvalidated?: (message: string, code?: string) => void;

  private static async handleUnauthorizedResponse(res: Response, fallbackMsg: string): Promise<{ code?: string; message: string }> {
    let code: string | undefined;
    let message = fallbackMsg;
    try {
      const data = (await res.json()) as { code?: string; message?: string };
      if (data?.code) code = data.code;
      if (data?.message) message = data.message;
    } catch {
      // Bỏ qua nếu response không phải JSON
    }
    PlayerStore.getInstance().logoutSession();
    AuthClient.onSessionInvalidated?.(message, code);
    return { code, message };
  }

  private static getHeaders(withJson: boolean = true): Record<string, string> {
    const headers: Record<string, string> = {};
    if (withJson) headers['Content-Type'] = 'application/json';
    const token = PlayerStore.getInstance().getSessionToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
  }

  public static async fetchProviders(): Promise<AuthProvidersStatus> {
    try {
      const res = await fetch('/api/auth/providers', { method: 'GET', cache: 'no-store' });
      if (!res.ok) return { googleEnabled: false, googleCallbackUrl: '' };
      const data = (await res.json()) as { ok?: boolean; googleEnabled?: boolean; googleCallbackUrl?: string };
      return {
        googleEnabled: Boolean(data.googleEnabled),
        googleCallbackUrl: data.googleCallbackUrl || ''
      };
    } catch {
      return { googleEnabled: false, googleCallbackUrl: '' };
    }
  }

  public static async exchangeGoogleCode(code: string): Promise<AuthResponse> {
    try {
      const res = await fetch('/api/auth/google/exchange', {
        method: 'POST',
        headers: this.getHeaders(true),
        body: JSON.stringify({ code })
      });
      const data = (await res.json()) as AuthResponse;
      if (res.ok && data.ok && data.user && data.sessionToken) {
        const store = PlayerStore.getInstance();
        store.setSessionToken(data.sessionToken);
        store.applyAuthenticatedUser(data.user, Boolean(data.isNew));
      }
      return data;
    } catch {
      return { ok: false, message: 'Không thể hoàn tất đăng nhập Google!' };
    }
  }

  public static async fetchCaptcha(): Promise<CaptchaChallenge | null> {
    try {
      const res = await fetch('/api/auth/captcha', { method: 'GET', cache: 'no-store' });
      if (!res.ok) return null;
      const data = (await res.json()) as { ok?: boolean; captchaToken?: string; question?: string };
      if (!data.ok || !data.captchaToken || !data.question) return null;
      return { captchaToken: data.captchaToken, question: data.question };
    } catch {
      return null;
    }
  }

  public static async register(params: {
    username: string;
    displayName: string;
    password: string;
    preferredTeam: 1 | 2;
    starterWeaponId: WeaponId;
    captchaToken: string;
    captchaAnswer: string;
  }): Promise<AuthResponse> {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: this.getHeaders(true),
        body: JSON.stringify(params)
      });
      const data = (await res.json()) as AuthResponse;
      if (res.ok && data.ok && data.user && data.sessionToken) {
        const store = PlayerStore.getInstance();
        store.setSessionToken(data.sessionToken);
        store.applyAuthenticatedUser(data.user, true);
      }
      return data;
    } catch {
      return { ok: false, message: 'Không kết nối được máy chủ xác thực!' };
    }
  }

  public static async login(params: {
    username: string;
    password: string;
    preferredTeam: 1 | 2;
  }): Promise<AuthResponse> {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: this.getHeaders(true),
        body: JSON.stringify(params)
      });
      const data = (await res.json()) as AuthResponse;
      if (res.ok && data.ok && data.user && data.sessionToken) {
        const store = PlayerStore.getInstance();
        store.setSessionToken(data.sessionToken);
        store.applyAuthenticatedUser(data.user, false);
      }
      return data;
    } catch {
      return { ok: false, message: 'Không kết nối được máy chủ xác thực!' };
    }
  }

  public static async restoreSession(): Promise<PublicAuthUser | null> {
    const store = PlayerStore.getInstance();
    if (!store.getSessionToken()) return null;
    try {
      const res = await fetch('/api/auth/me', {
        method: 'GET',
        headers: this.getHeaders(false),
        cache: 'no-store'
      });
      if (!res.ok) {
        if (res.status === 401) {
          await AuthClient.handleUnauthorizedResponse(
            res,
            'Phiên đăng nhập đã hết hạn hoặc được đăng nhập ở thiết bị khác!'
          );
        }
        return null;
      }
      const data = (await res.json()) as { ok?: boolean; user?: PublicAuthUser };
      if (!data.ok || !data.user) return null;
      store.applyAuthenticatedUser(data.user, false);
      return data.user;
    } catch {
      return null;
    }
  }

  public static async checkSession(): Promise<boolean> {
    const store = PlayerStore.getInstance();
    if (!store.getSessionToken()) return false;
    try {
      const res = await fetch('/api/auth/me', {
        method: 'GET',
        headers: this.getHeaders(false),
        cache: 'no-store'
      });
      if (res.status === 401) {
        await AuthClient.handleUnauthorizedResponse(
          res,
          'Tài khoản đã đăng nhập ở thiết bị khác, bạn đã bị đăng xuất!'
        );
        return false;
      }
      return res.ok;
    } catch {
      return true;
    }
  }

  public static async requestWsTicket(): Promise<{ ok: boolean; ticket?: string; unauthorized?: boolean; message?: string }> {
    try {
      const res = await fetch('/api/auth/ws-ticket', {
        method: 'POST',
        headers: this.getHeaders(true),
        body: '{}'
      });
      if (res.status === 401) {
        const info = await AuthClient.handleUnauthorizedResponse(
          res,
          'Phiên đăng nhập hết hạn hoặc đã đăng nhập ở nơi khác!'
        );
        return { ok: false, unauthorized: true, message: info.message };
      }
      if (!res.ok) return { ok: false };
      const data = (await res.json()) as { ok?: boolean; ticket?: string };
      if (!data.ok || !data.ticket) return { ok: false };
      return { ok: true, ticket: data.ticket };
    } catch {
      return { ok: false };
    }
  }

  public static async addExp(amount: number): Promise<void> {
    const store = PlayerStore.getInstance();
    if (!store.getSessionToken() || amount <= 0) return;
    try {
      const res = await fetch('/api/auth/add-exp', {
        method: 'POST',
        headers: this.getHeaders(true),
        body: JSON.stringify({ amount: Math.min(250, Math.round(amount)) })
      });
      if (!res.ok) {
        if (res.status === 401) {
          await AuthClient.handleUnauthorizedResponse(
            res,
            'Tài khoản đã đăng nhập ở thiết bị khác, bạn đã bị đăng xuất!'
          );
        }
        return;
      }
      const data = (await res.json()) as { ok?: boolean; user?: PublicAuthUser };
      if (data.ok && data.user) {
        store.profile.level = data.user.level;
        store.profile.exp = data.user.exp;
        store.save();
      }
    } catch {
      // Bỏ qua nếu offline hoặc đang test cục bộ
    }
  }

  public static async syncFarmGoldDelta(delta: number): Promise<void> {
    const store = PlayerStore.getInstance();
    if (!store.getSessionToken() || delta === 0) return;
    try {
      const res = await fetch('/api/auth/farm-delta', {
        method: 'POST',
        headers: this.getHeaders(true),
        body: JSON.stringify({ delta: Math.round(delta) })
      });
      if (!res.ok) {
        if (res.status === 401) {
          await AuthClient.handleUnauthorizedResponse(
            res,
            'Tài khoản đã đăng nhập ở thiết bị khác, bạn đã bị đăng xuất!'
          );
        }
        return;
      }
      const data = (await res.json()) as { ok?: boolean; gold?: number };
      if (data.ok && typeof data.gold === 'number') {
        store.profile.gold = data.gold;
        store.save();
      }
    } catch {
      // Bỏ qua khi chạy offline/unit test
    }
  }

  public static async logout(): Promise<void> {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: this.getHeaders(true),
        body: '{}'
      });
    } catch {
      // Bỏ qua lỗi mạng khi đăng xuất
    } finally {
      PlayerStore.getInstance().logoutSession();
    }
  }
}
