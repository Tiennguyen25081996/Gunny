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
        void this.resumeFarmSync();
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
        void this.resumeFarmSync();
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
        void this.resumeFarmSync();
      }
      return data;
    } catch {
      return { ok: false, message: 'Không kết nối được máy chủ xác thực!' };
    }
  }

  public static async restoreSession(): Promise<PublicAuthUser | null> {
    const store = PlayerStore.getInstance();
    const token = store.getSessionToken();
    if (!token) return null;
    try {
      const res = await fetch('/api/auth/me', {
        method: 'GET',
        headers: this.getHeaders(false),
        cache: 'no-store'
      });
      if (token !== store.getSessionToken()) return null;
      if (!res.ok) {
        if (res.status === 401) store.logoutSession();
        return null;
      }
      const data = (await res.json()) as { ok?: boolean; user?: PublicAuthUser };
      if (!data.ok || !data.user || token !== store.getSessionToken()) return null;
      store.applyAuthenticatedUser(data.user, false);
      void this.resumeFarmSync();
      return data.user;
    } catch {
      return null;
    }
  }

  public static async requestWsTicket(): Promise<{ ok: boolean; ticket?: string; unauthorized?: boolean }> {
    try {
      const res = await fetch('/api/auth/ws-ticket', {
        method: 'POST',
        headers: this.getHeaders(true),
        body: '{}'
      });
      if (res.status === 401) {
        return { ok: false, unauthorized: true };
      }
      if (!res.ok) return { ok: false };
      const data = (await res.json()) as { ok?: boolean; ticket?: string };
      if (!data.ok || !data.ticket) return { ok: false };
      return { ok: true, ticket: data.ticket };
    } catch {
      return { ok: false };
    }
  }

  // Keep account mutations in order. Only the last response can replace optimistic rewards.
  private static tail = Promise.resolve();
  private static pending = 0;

  private static enqueue(
    action: (active: () => boolean) => Promise<AuthResponse>
  ): Promise<AuthResponse> {
    const store = PlayerStore.getInstance();
    const profile = store.profile;
    const token = store.getSessionToken();
    const active = () => !!token && store.profile === profile && store.getSessionToken() === token;
    this.pending++;
    const task = this.tail.then(async () => {
      try {
        if (!active()) return { ok: false, message: 'Phiên đăng nhập đã thay đổi.' };
        return await action(active);
      } catch {
        return { ok: false, message: 'Chưa nhận được xác nhận từ máy chủ.' };
      } finally {
        this.pending--;
      }
    });
    this.tail = task.then(() => {});
    return task;
  }

  private static async postEconomy(path: string, body: object): Promise<AuthResponse> {
    const response = await fetch('/api/auth/' + path, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12000)
    });
    if (response.status >= 500) throw new Error('Server unavailable');
    return response.json();
  }

  private static reconcile(user: PublicAuthUser, syncGold: boolean): void {
    const store = PlayerStore.getInstance();
    if (user.accountId !== store.profile.accountId) return;
    store.deliverPurchases(user.shopPurchases);
    if (syncGold && !store.profile.pendingFarm?.length) store.applyWallet(user);
    if (this.pending === 1 && !store.profile.pendingFarm?.length) {
      store.profile.level = user.level;
      store.profile.exp = user.exp;
    }
    store.save();
  }

  public static async addExp(amount: number): Promise<void> {
    if (!PlayerStore.getInstance().getSessionToken() || amount <= 0) return;
    await this.enqueue(async (active) => {
      const data = await this.postEconomy('add-exp', { amount: Math.min(250, Math.round(amount)) });
      if (active() && data.ok && data.user) this.reconcile(data.user, false);
      return data;
    });
  }

  public static async buyShopOffer(offerId: string): Promise<AuthResponse> {
    const store = PlayerStore.getInstance();
    const expectedCount = store.profile.shopPurchases?.[offerId] ?? 0;
    return this.enqueue(async (active) => {
      if (store.profile.pendingFarm?.length) {
        return { ok: false, message: 'Vui lòng đồng bộ nông trại trước khi mua.' };
      }
      const data = await this.postEconomy('shop', { offerId, expectedCount });
      if (active() && data.user) this.reconcile(data.user, true);
      return data;
    });
  }

  public static async syncFarmGoldDelta(delta: number, exp = 0): Promise<void> {
    const store = PlayerStore.getInstance();
    if (!store.getSessionToken() || !delta) return;
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    const operationId = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    const queue = store.profile.pendingFarm ??= [];
    queue.push({ delta, exp, operationId });
    store.save();
    await this.resumeFarmSync();
  }

  public static async resumeFarmSync(): Promise<void> {
    const store = PlayerStore.getInstance();
    const queue = store.profile.pendingFarm;
    if (!queue?.length || !store.getSessionToken()) return;
    const last = queue[queue.length - 1];
    await this.enqueue(async (active) => {
      if (!queue.includes(last)) return { ok: true };
      while (queue.length && active()) {
        const operation = queue[0];
        const data = await this.postEconomy('farm-delta', operation);
        if (!active() || !data.user) return data;
        queue.shift();
        this.reconcile(data.user, true);
        if (operation === last) return data;
      }
      return { ok: true };
    });
  }

  public static async logout(): Promise<void> {
    const token = PlayerStore.getInstance().getSessionToken();
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: this.getHeaders(true),
        body: '{}'
      });
    } catch {
      // Bỏ qua lỗi mạng khi đăng xuất
    } finally {
      const store = PlayerStore.getInstance();
      if (store.getSessionToken() === token) store.logoutSession();
    }
  }
}
