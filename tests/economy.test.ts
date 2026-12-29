import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../server/authCore.mjs';
import { AuthClient } from '../src/network/AuthClient';
import { PlayerStore } from '../src/systems/PlayerStore';
import { FarmSystem } from '../src/systems/FarmSystem';

function register() {
  const server = new AuthStore({ storagePath: null, requireCaptcha: false });
  const account = server.register({
    username: 'StoreTest1', password: 'Player2026Gold', displayName: 'Store Test',
    preferredTeam: 1, starterWeaponId: 'bazooka'
  });
  if (!account.user) throw new Error(account.message);
  return { server, user: account.user };
}

describe('Authenticated purchases and harvests', () => {
  const store = PlayerStore.getInstance();

  beforeEach(() => {
    store.profile = store.createStarterProfile();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('charges the catalog price once and delivers a missing receipt once on login', () => {
    const { server, user } = register();
    const id = user.accountId;
    const purchase = server.buyShopOffer(id, 'shop_stone_5', 0);
    expect(purchase.user?.gold).toBe(2800);
    const retry = server.buyShopOffer(id, 'shop_stone_5', 0);
    expect(retry.status).toBe(409);
    expect(retry.user?.gold).toBe(2800);
    expect(server.buyShopOffer(id, 'shop_gem_atk', 0).ok).toBe(false);
    expect(server.buyShopOffer(id, 'unknown', 0).ok).toBe(false);
    const stones = () => store.profile.inventoryConsumables.find((c) => c.type === 'enhance_stone')!.count;
    const before = stones();
    store.applyAuthenticatedUser(retry.user!);
    expect(stones()).toBe(before + 5);
    store.deliverPurchases(retry.user!.shopPurchases);
    expect(stones()).toBe(before + 5);
    store.applyWallet(user);
    expect(store.profile.gold).toBe(2800);
  });

  it('keeps balance and receipt unchanged if the account file cannot be saved', () => {
    const { server, user } = register();
    Object.assign(server, { persistToDisk: () => false });
    expect(server.buyShopOffer(user.accountId, 'shop_gem_def', 0).status).toBe(503);
    const account = server.getAccountById(user.accountId);
    expect(account?.gold).toBe(5000);
    expect(account?.shopPurchases).toBeUndefined();
  });

  it('submits one combined reward and awards level-up gold only once on retry', () => {
    const { server, user } = register();
    const farm = new FarmSystem(store);
    farm.onGoldDelta = vi.fn();
    farm.plantSeed(0, 'seed_clover', 1000);
    farm.plantSeed(1, 'seed_clover', 1000);
    const result = farm.harvestAll(900000);
    expect(result.count).toBe(2);
    expect(farm.onGoldDelta).toHaveBeenCalledExactlyOnceWith(180, 16);
    server.grantExp(user.accountId, 90);
    const submit = () => server.applyFarmGoldDelta(user.accountId, 180, 16, 'a'.repeat(32));
    expect(submit()?.user).toMatchObject({ gold: 5780, level: 2, exp: 6 });
    expect(submit()?.user).toMatchObject({ gold: 5780, level: 2, exp: 6 });
  });

  it('ignores an in-flight purchase response after switching profiles', async () => {
    const { server, user } = register();
    store.applyAuthenticatedUser(user);
    vi.spyOn(store, 'getSessionToken').mockReturnValue('session');
    let finish!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => { finish = resolve; });
    vi.stubGlobal('fetch', () => pending);
    const purchase = AuthClient.buyShopOffer('shop_gem_atk');
    await Promise.resolve();
    const other = store.createStarterProfile();
    store.profile = other;
    const initialGold = other.gold;
    const initialGems = other.inventoryGems.length;
    finish(Response.json(server.buyShopOffer(user.accountId, 'shop_gem_atk', 0)));
    await purchase;
    expect(store.profile.gold).toBe(initialGold);
    expect(store.profile.inventoryGems).toHaveLength(initialGems);
  });

  it('serializes farm saves and resumes after losing a response', async () => {
    const { server, user } = register();
    store.applyAuthenticatedUser(user);
    vi.spyOn(store, 'getSessionToken').mockReturnValue('session');
    let lost = true;
    const post = vi.fn(async (_url, options) => {
      const { operationId, delta, exp } = JSON.parse(options.body);
      const data = server.applyFarmGoldDelta(user.accountId, delta, exp, operationId);
      if (lost) {
        lost = false;
        throw new Error('offline');
      }
      return Response.json(data);
    });
    vi.stubGlobal('fetch', post);
    await AuthClient.syncFarmGoldDelta(180, 16);
    expect(store.profile.pendingFarm).toHaveLength(1);
    await Promise.all([AuthClient.syncFarmGoldDelta(-80), AuthClient.syncFarmGoldDelta(90, 8)]);
    expect(post).toHaveBeenCalledTimes(4);
    expect(store.profile.pendingFarm).toHaveLength(0);
    expect(store.profile.gold).toBe(5190);
    expect(store.profile.exp).toBe(24);
  });
});
