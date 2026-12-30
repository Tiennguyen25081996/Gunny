import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SHOP_CATALOG, PlayerStore } from '../src/systems/PlayerStore';
import { RoomClient } from '../src/network/RoomClient';
import { PORTAL_Y, STORES } from '../src/ui/ShoppingStreet';
import { TownUI } from '../src/ui/TownUI';
import { AuthStore } from '../server/authCore.mjs';

function shoppingStreet() {
  const client = new RoomClient();
  vi.spyOn(client, 'connect').mockImplementation(() => {});
  const ui = new TownUI(client);
  ui.handleClick(946, 490);
  return ui;
}

function walk(ui: TownUI, frames: number, ...keys: string[]) {
  const held = new Set(keys);
  for (let i = 0; i < frames; i++) {
    const shop = ui.tick(1 / 60, held);
    if (shop) return shop;
  }
}

describe('Phố mua sắm', () => {
  it('requires walking into each portal and leaves the hero clear of it after closing', () => {
    const ui = shoppingStreet();
    for (const shop of STORES) {
      expect(ui.handleClick(shop.x, PORTAL_Y)).toBeNull();
      expect(walk(ui, 6)).toBeUndefined();
      expect(walk(ui, 360)).toEqual(shop);
      ui.exitStore();
      expect(walk(ui, 60)).toBeUndefined();
    }
  });

  it('allows keyboard entry, cancels a tapped path and does not trigger in another zone', () => {
    const ui = shoppingStreet();
    ui.handleClick(108, 255);
    expect(walk(ui, 25, 'KeyA')).toBeUndefined();
    expect(walk(ui, 65, 'ArrowUp')?.id).toBe('weapon');
    ui.exitStore();
    ui.back();
    ui.handleClick(940, 150);
    ui.handleClick(503, PORTAL_Y);
    expect(walk(ui, 150)).toBeUndefined();
  });

  const store = PlayerStore.getInstance();
  beforeEach(() => { store.resetProfile(); });

  it('delivers the correct type of wearable gear once per receipt in each specialty store', () => {
    const ids = new Set(SHOP_CATALOG.map(o => o.id));
    expect(ids.size).toBe(SHOP_CATALOG.length);
    for (const shop of STORES) {
      const offers = SHOP_CATALOG.filter(o => (o.department ?? 'supplies') === shop.id);
      expect(offers.length).toBeGreaterThan(0);
      for (const offer of offers) {
        if (shop.id === 'supplies') {
          expect(offer.category).not.toBe('equipment');
          continue;
        }
        const bag = store.profile.inventoryEquipment;
        const before = bag.length;
        store.deliverPurchases({ [offer.id]: 1 });
        store.deliverPurchases({ [offer.id]: 1 });
        expect(bag.length).toBe(before + 1);
        const item = bag.at(-1)!;
        expect(item.id.startsWith(offer.equipmentId + '_')).toBe(true);
        expect(item.enhanceLevel).toBe(offer.level);
        if (shop.id === 'jewelry') expect(item.slot).toMatch(/^(ring|bracelet)/);
        else expect(item.slot).toBe(shop.id);
        expect(store.equipItem(item)).toBe(true);
        expect(store.profile.equipped[item.slot]).toEqual(item);
      }
    }
  });

  it('charges the catalog price on the server and rejects replayed equipment purchases', () => {
    const server = new AuthStore({ storagePath: null, requireCaptcha: false });
    const result = server.register({
      username: 'MallTest1', displayName: 'Sky', password: 'Player2026Gold',
      preferredTeam: 1, starterWeaponId: 'bazooka'
    });
    const user = result.user!;
    const offer = SHOP_CATALOG.find(o => o.id === 'shop_cloth_mage')!;
    const purchase = server.buyShopOffer(user.accountId, offer.id, 0);
    expect(purchase.ok).toBe(true);
    expect(purchase.user?.gold).toBe(user.gold - offer.priceGold);
    expect(purchase.user?.shopPurchases?.[offer.id]).toBe(1);
    expect(server.buyShopOffer(user.accountId, offer.id, 0).ok).toBe(false);
  });
});
