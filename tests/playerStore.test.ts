import { describe, it, expect, beforeEach } from 'vitest';
import { PlayerStore } from '../src/systems/PlayerStore';
import { EquipmentItem, GemItem } from '../src/types/game';

describe('PlayerStore & RPG Systems', () => {
  let store: PlayerStore;

  beforeEach(() => {
    store = PlayerStore.getInstance();
    store.profile = store.createStarterProfile();
  });

  it('khởi tạo thành công gói quà tân thủ', () => {
    expect(store.profile.gold).toBe(25000);
    expect(store.profile.equipped.weapon).toBeDefined();
    expect(store.profile.equipped.weapon?.id).toBe('wp_bazooka');
    expect(store.profile.inventoryEquipment.length).toBeGreaterThan(0);
    expect(store.profile.inventoryGems.length).toBe(10);
  });

  it('tính toán chính xác 7 chỉ số RPG và Lực Chiến (CP)', () => {
    const stats = store.calculateStats();
    expect(stats.atk).toBeGreaterThanOrEqual(100);
    expect(stats.def).toBeGreaterThanOrEqual(100);
    expect(stats.agi).toBeGreaterThanOrEqual(100);
    expect(stats.luk).toBeGreaterThanOrEqual(100);
    expect(stats.hp).toBeGreaterThan(1000);

    // Công thức Mục 4.1: CP = floor(DMG * 3.2 + ARM * 2.5 + (ATK + DEF + AGI + LUK) * 1.4 + MaxHP * 0.35)
    const expectedCp = Math.floor(
      stats.dmg * 3.2 +
      stats.arm * 2.5 +
      (stats.atk + stats.def + stats.agi + stats.luk) * 1.4 +
      stats.hp * 0.35
    );
    expect(stats.cp).toBe(expectedCp);
  });

  it('mặc và tháo trang bị chuẩn xác giữa người và kho đồ', () => {
    const weaponBefore = store.profile.equipped.weapon;
    expect(weaponBefore).toBeDefined();

    // Tìm vũ khí khác trong kho (ví dụ Lu Gạch)
    const brick = store.profile.inventoryEquipment.find((e) => e.id === 'wp_brick');
    expect(brick).toBeDefined();

    if (brick && weaponBefore) {
      // Mặc Lu Gạch
      store.equipItem(brick);
      expect(store.profile.equipped.weapon?.id).toBe('wp_brick');
      // Vũ khí cũ phải quay lại kho đồ
      const foundOld = store.profile.inventoryEquipment.find((e) => e.id === weaponBefore.id);
      expect(foundOld).toBeDefined();

      // Tháo vũ khí
      store.unequipItem('weapon');
      expect(store.profile.equipped.weapon).toBeUndefined();
      const foundBrickInInv = store.profile.inventoryEquipment.find((e) => e.id === 'wp_brick');
      expect(foundBrickInInv).toBeDefined();
    }
  });

  it('cường hóa trang bị tăng 10% chỉ số gốc mỗi cấp', () => {
    const testItem: EquipmentItem = {
      id: 'test_item',
      name: 'Vũ Khí Thử Nghiệm',
      slot: 'weapon',
      quality: 'epic',
      enhanceLevel: 0,
      baseStats: { dmg: 200, atk: 50 },
      sockets: [],
      description: 'Test item'
    };

    store.profile.inventoryEquipment.push(testItem);
    store.equipItem(testItem);

    const statsLvl0 = store.calculateStats();

    // Giả lập lên cấp +1 (+10% chỉ số gốc)
    testItem.enhanceLevel = 1;
    const statsLvl1 = store.calculateStats();
    expect(statsLvl1.dmg).toBe(Math.round(200 * 1.1));

    // Lên cấp +12 (+120% chỉ số gốc)
    testItem.enhanceLevel = 12;
    const statsLvl12 = store.calculateStats();
    expect(statsLvl12.dmg).toBe(Math.round(200 * 2.2));
    expect(statsLvl12.cp).toBeGreaterThan(statsLvl0.cp);
  });

  it('đục lỗ khóa bằng mũi khoan', () => {
    const wp = store.profile.equipped.weapon;
    expect(wp).toBeDefined();
    if (!wp) return;

    // Lỗ 3 và 4 ban đầu bị khóa
    expect(wp.sockets[2].isOpen).toBe(false);

    // Kiểm tra có mũi khoan phù hợp trong kho (cần Lv2 cho lỗ 3)
    const reqLevel = wp.sockets[2].requiredDrillLevel;
    const drill = store.profile.inventoryConsumables.find(
      (c) => c.type === 'drill' && (c.level ?? 1) >= reqLevel
    );
    expect(drill).toBeDefined();
    const initialDrillCount = drill?.count ?? 0;

    const res = store.drillSocket(wp, 2);
    expect(res).toBe(true);
    expect(wp.sockets[2].isOpen).toBe(true);
    expect(drill?.count).toBe(initialDrillCount - 1);
  });

  it('khảm ngọc và tháo ngọc trả về kho đồ đúng loại lỗ', () => {
    const wp = store.profile.equipped.weapon;
    expect(wp).toBeDefined();
    if (!wp) return;

    // Lỗ 1 là lỗ Công (atk)
    const sock = wp.sockets[0];
    expect(sock.isOpen).toBe(true);
    expect(sock.category).toBe('atk');

    const atkGem = store.profile.inventoryGems.find((g) => g.category === 'atk');
    expect(atkGem).toBeDefined();
    if (!atkGem) return;

    const initialGemsCount = store.profile.inventoryGems.length;
    // Khảm ngọc vào lỗ 1
    const res = store.socketGem(wp, 0, atkGem);
    expect(res).toBe(true);
    expect(sock.gem?.id).toBe(atkGem.id);
    expect(store.profile.inventoryGems.length).toBe(initialGemsCount - 1);

    // Tháo ngọc trả về kho
    const removeRes = store.removeGemFromSocket(wp, 0);
    expect(removeRes).toBe(true);
    expect(sock.gem).toBeNull();
    expect(store.profile.inventoryGems.length).toBe(initialGemsCount);
  });

  it('hợp thành 3 viên ngọc cùng loại & cùng cấp lên 1 viên cấp cao hơn', () => {
    // Thêm 3 viên ngọc Sát thương Lv1
    const g1: GemItem = { id: 'g1', name: 'Ngọc ST 1', category: 'atk', effectId: 'damage', level: 1, procChance: 0.15, value: 25, description: '' };
    const g2: GemItem = { id: 'g2', name: 'Ngọc ST 1', category: 'atk', effectId: 'damage', level: 1, procChance: 0.15, value: 25, description: '' };
    const g3: GemItem = { id: 'g3', name: 'Ngọc ST 1', category: 'atk', effectId: 'damage', level: 1, procChance: 0.15, value: 25, description: '' };

    store.profile.inventoryGems.push(g1, g2, g3);

    const synthRes = store.synthesizeGems('damage', 1);
    expect(synthRes.success).toBe(true);
    expect(synthRes.resultGem?.level).toBe(2);
    expect(synthRes.resultGem?.effectId).toBe('damage');
  });

  it('nhận phần thưởng sau trận đấu (Vàng & Vật phẩm)', () => {
    const initialGold = store.profile.gold;
    const rewardVictory = store.addBattleRewards(true);
    expect(rewardVictory.gold).toBeGreaterThanOrEqual(1500);
    expect(store.profile.gold).toBe(initialGold + rewardVictory.gold);
    expect(rewardVictory.bonusItems.length).toBeGreaterThan(0);

    const goldBeforeDefeat = store.profile.gold;
    const rewardDefeat = store.addBattleRewards(false);
    expect(rewardDefeat.gold).toBe(500);
    expect(store.profile.gold).toBe(goldBeforeDefeat + 500);
  });
});
