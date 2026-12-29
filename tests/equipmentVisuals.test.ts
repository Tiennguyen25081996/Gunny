import { beforeEach, describe, expect, it } from 'vitest';
import { DROP_ONLY_EQUIPMENT, STARTER_EQUIPMENT } from '../src/data/equipmentData';
import { appearance, equipmentIcon, previewOutfit } from '../src/data/equipmentVisuals';
import { PlayerStore } from '../src/systems/PlayerStore';
import { InventoryUI } from '../src/ui/InventoryUI';
import { LobbyUI } from '../src/ui/LobbyUI';
import { MobileLobbyUI } from '../src/ui/mobile/MobileLobbyUI';

describe('Trang bị nhân vật', () => {
  const store = PlayerStore.getInstance();
  beforeEach(() => {
    store.profile = store.createStarterProfile();
  });

  it('phân biệt từng món kể cả chiến lợi phẩm có hậu tố', () => {
    const items = [...STARTER_EQUIPMENT, ...DROP_ONLY_EQUIPMENT];
    expect(new Set(items.map(equipmentIcon)).size).toBe(items.length);
    for (const item of DROP_ONLY_EQUIPMENT) {
      const drop = { ...item, id: item.id + '_1791234000000_7' };
      expect(equipmentIcon(drop)).toBe(item.id);
      store.equipItem(drop);
    }
    expect(appearance(store.profile.equipped)).toMatchObject({
      hatStyle: 'tyrant', wingStyle: 'phoenix', weaponSkin: 'wp_storm_boomerang'
    });
  });

  it('mặc thử không thay đổi đồ hoặc chỉ số trước khi xác nhận', () => {
    const inv = new InventoryUI();
    const before = store.calculateStats();
    inv.handleClick(864, 188);
    expect(inv.selectedItem?.id).toBe('hat_royal');
    expect(store.profile.equipped.hat?.id).toBe('hat_knight');
    expect(store.calculateStats()).toEqual(before);
    inv.handleClick(970, 529);
    expect(appearance(store.profile.equipped).hatStyle).toBe('royal');
    expect(store.calculateStats().cp).not.toBe(before.cp);
    store.unequipItem('hat');
    store.unequipItem('wing');
    expect(previewOutfit(store.profile.equipped)).toMatchObject({
      hasHat: false, hatStyle: undefined, hasWing: false, wingStyle: undefined
    });
  });

  it('đổi vũ khí trên di động cập nhật đúng món trong kho', () => {
    const config = new LobbyUI().config;
    const mobile = new MobileLobbyUI(config);
    mobile.handleClick(745, 457, 1200);
    expect(config.weaponId).toBe('boomerang');
    expect(store.profile.equipped.weapon?.id).toBe('wp_boomerang');
    expect(store.profile.inventoryEquipment.some(i => i.id === 'wp_bazooka')).toBe(true);
  });

  it('không sửa món đang mặc để giả lập món đã phân rã', () => {
    const current = store.profile.equipped.weapon;
    store.profile.inventoryEquipment = [];
    expect(store.selectWeapon('fridge')).toBe(false);
    expect(store.profile.equipped.weapon).toBe(current);
    expect(current?.weaponId).toBe('bazooka');
  });

  it('giữ nguyên nguyên liệu và vàng khi trang bị đã đạt +12', () => {
    const weapon = store.profile.equipped.weapon!;
    weapon.enhanceLevel = 12;
    const before = JSON.stringify(store.profile);
    expect(store.enhanceItem(weapon, 3, null, true).success).toBe(false);
    expect(JSON.stringify(store.profile)).toBe(before);
  });
});
