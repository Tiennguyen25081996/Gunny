import {
  EquipmentItem,
  ConsumableItem,
  GemItem,
  PlayerStats,
  EquipSlot
} from '../types/game';
import { STARTER_EQUIPMENT, STARTER_CONSUMABLES } from '../data/equipmentData';
import { GEMS_CATALOG } from '../data/gemsData';

export interface PlayerProfileData {
  name: string;
  level: number;
  gold: number;
  equipped: Partial<Record<EquipSlot, EquipmentItem>>;
  inventoryEquipment: EquipmentItem[];
  inventoryGems: GemItem[];
  inventoryConsumables: ConsumableItem[];
}

const STORAGE_KEY = 'gunny_player_profile_v1';

export class PlayerStore {
  private static instance: PlayerStore;
  public profile: PlayerProfileData;

  private constructor() {
    this.profile = this.loadProfile();
  }

  public static getInstance(): PlayerStore {
    if (!PlayerStore.instance) {
      PlayerStore.instance = new PlayerStore();
    }
    return PlayerStore.instance;
  }

  private loadProfile(): PlayerProfileData {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch {
          console.warn('Lỗi đọc profile từ localStorage, tạo lại dữ liệu tân thủ');
        }
      }
    }
    return this.createStarterProfile();
  }

  public save(): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.profile));
      } catch (err) {
        console.error('Không thể lưu profile:', err);
      }
    }
  }

  public createStarterProfile(): PlayerProfileData {
    const starterEquipped: Partial<Record<EquipSlot, EquipmentItem>> = {};
    const starterInventoryEquip: EquipmentItem[] = [];

    // Trang bị mặc định cho người chơi
    for (const eq of STARTER_EQUIPMENT) {
      if (eq.id === 'wp_bazooka') {
        starterEquipped.weapon = { ...eq };
      } else if (eq.id === 'hat_knight') {
        starterEquipped.hat = { ...eq };
      } else if (eq.id === 'cloth_armor') {
        starterEquipped.cloth = { ...eq };
      } else if (eq.id === 'wing_demon') {
        starterEquipped.wing = { ...eq };
      } else if (eq.id === 'ring_love_1') {
        starterEquipped.ring1 = { ...eq };
      } else if (eq.id === 'bracelet_star_1') {
        starterEquipped.bracelet1 = { ...eq };
      } else {
        starterInventoryEquip.push({ ...eq });
      }
    }

    // Gói quà 10 viên ngọc tân thủ
    const starterGems: GemItem[] = [
      { ...GEMS_CATALOG[0] }, // Sát thương Lv1
      { ...GEMS_CATALOG[1] }, // Sát thương Lv2
      { ...GEMS_CATALOG[4] }, // Xuyên giáp Lv1
      { ...GEMS_CATALOG[6] }, // Hút máu Lv2
      { ...GEMS_CATALOG[8] }, // Giảm thương Lv1
      { ...GEMS_CATALOG[10] }, // Hấp thụ Lv2
      { ...GEMS_CATALOG[12] }, // Công kích Lv1
      { ...GEMS_CATALOG[12] }, // Công kích Lv1
      { ...GEMS_CATALOG[12] }, // Công kích Lv1 (đủ ghép Lv2)
      { ...GEMS_CATALOG[16] }  // Thể lực máu Lv3
    ];

    const starterProfile: PlayerProfileData = {
      name: 'Gunner Dũng Cảm',
      level: 15,
      gold: 25000, // 25,000 Vàng tân thủ
      equipped: starterEquipped,
      inventoryEquipment: starterInventoryEquip,
      inventoryGems: starterGems,
      inventoryConsumables: STARTER_CONSUMABLES.map((c) => ({ ...c }))
    };

    return starterProfile;
  }

  /**
   * Tính toán toàn bộ 7 chỉ số RPG & Lực chiến (CP) theo Mục 4.1:
   * CP = floor(DMG * 3.2 + ARM * 2.5 + (ATK + DEF + AGI + LUK) * 1.4 + MaxHP * 0.35)
   */
  public calculateStats(): PlayerStats {
    let atk = 100;
    let def = 100;
    let agi = 100;
    let luk = 100;
    let dmg = 0;
    let arm = 0;
    let bonusHp = 0;

    // Cộng chỉ số từ toàn bộ trang bị đang mặc
    for (const slotKey in this.profile.equipped) {
      const eq = this.profile.equipped[slotKey as EquipSlot];
      if (!eq) continue;

      // Hệ số cường hóa (+10% chỉ số gốc mỗi cấp cường hóa)
      const enhanceMult = 1 + eq.enhanceLevel * 0.1;

      if (eq.baseStats.dmg) dmg += Math.round(eq.baseStats.dmg * enhanceMult);
      if (eq.baseStats.arm) arm += Math.round(eq.baseStats.arm * enhanceMult);
      if (eq.baseStats.hp) bonusHp += Math.round(eq.baseStats.hp * enhanceMult);
      if (eq.baseStats.atk) atk += Math.round(eq.baseStats.atk * enhanceMult);
      if (eq.baseStats.def) def += Math.round(eq.baseStats.def * enhanceMult);
      if (eq.baseStats.agi) agi += Math.round(eq.baseStats.agi * enhanceMult);
      if (eq.baseStats.luk) luk += Math.round(eq.baseStats.luk * enhanceMult);

      // Cộng chỉ số từ các viên ngọc đã khảm vào lỗ
      for (const sock of eq.sockets) {
        if (sock.isOpen && sock.gem) {
          const g = sock.gem;
          if (g.effectId === 'atk_stat') atk += g.value;
          else if (g.effectId === 'def_stat') def += g.value;
          else if (g.effectId === 'agi_stat') agi += g.value;
          else if (g.effectId === 'luk_stat') luk += g.value;
          else if (g.effectId === 'hp_stat') bonusHp += g.value;
        }
      }
    }

    const hp = 1000 + bonusHp + Math.floor(def * 1.2);
    const cp = Math.floor(dmg * 3.2 + arm * 2.5 + (atk + def + agi + luk) * 1.4 + hp * 0.35);

    return { atk, def, agi, luk, dmg, arm, hp, cp };
  }

  /**
   * Mặc trang bị từ kho đồ vào slot tương ứng
   */
  public equipItem(item: EquipmentItem): boolean {
    const slot = item.slot;
    const currentEquipped = this.profile.equipped[slot];

    // Gỡ item cũ ra kho nếu có
    if (currentEquipped) {
      this.profile.inventoryEquipment.push(currentEquipped);
    }

    // Xóa item khỏi kho đồ
    const idx = this.profile.inventoryEquipment.findIndex((i) => i.id === item.id);
    if (idx !== -1) {
      this.profile.inventoryEquipment.splice(idx, 1);
    }

    this.profile.equipped[slot] = item;
    this.save();
    return true;
  }

  /**
   * Tháo trang bị đang mặc vào kho đồ
   */
  public unequipItem(slot: EquipSlot): boolean {
    const current = this.profile.equipped[slot];
    if (!current) return false;

    delete this.profile.equipped[slot];
    this.profile.inventoryEquipment.push(current);
    this.save();
    return true;
  }

  /**
   * Cường hóa trang bị tại Tiệm Rèn (+1 đến +12):
   * Tỉ lệ thành công tính theo số lượng đá cường hóa và bùa may mắn.
   */
  public enhanceItem(
    targetItem: EquipmentItem,
    stoneCount: number,
    luckyCharmId: string | null,
    useProtection: boolean
  ): { success: boolean; newLevel: number; message: string } {
    // 1. Kiểm tra đá cường hóa
    const stoneConsumable = this.profile.inventoryConsumables.find((c) => c.type === 'enhance_stone');
    if (!stoneConsumable || stoneConsumable.count < stoneCount) {
      return { success: false, newLevel: targetItem.enhanceLevel, message: 'Không đủ Đá Cường Hóa!' };
    }

    // 2. Kiểm tra chi phí Vàng
    const costGold = (targetItem.enhanceLevel + 1) * 600;
    if (this.profile.gold < costGold) {
      return { success: false, newLevel: targetItem.enhanceLevel, message: 'Không đủ Vàng cường hóa!' };
    }

    // Trừ tài nguyên
    this.profile.gold -= costGold;
    stoneConsumable.count -= stoneCount;

    let luckyRate = 0;
    if (luckyCharmId) {
      const charm = this.profile.inventoryConsumables.find((c) => c.id === luckyCharmId);
      if (charm && charm.count > 0) {
        luckyRate = charm.rateBonus ?? 15;
        charm.count--;
      }
    }

    let hasProtect = false;
    if (useProtection) {
      const protect = this.profile.inventoryConsumables.find((c) => c.type === 'protection_charm');
      if (protect && protect.count > 0) {
        hasProtect = true;
        protect.count--;
      }
    }

    // 3. Tính toán tỉ lệ thành công cơ bản theo cấp
    const lvl = targetItem.enhanceLevel;
    let baseRate = 100;
    if (lvl <= 2) baseRate = 95;
    else if (lvl <= 4) baseRate = 75;
    else if (lvl <= 6) baseRate = 50;
    else if (lvl <= 8) baseRate = 35;
    else if (lvl <= 10) baseRate = 22;
    else baseRate = 14;

    // Cộng dồn đá cường hóa (mỗi viên đá +12%) + bùa may mắn
    const totalRate = Math.min(100, baseRate + stoneCount * 10 + luckyRate);
    const roll = Math.random() * 100;

    if (roll <= totalRate) {
      // CƯỜNG HÓA THÀNH CÔNG!
      targetItem.enhanceLevel = Math.min(12, targetItem.enhanceLevel + 1);
      this.save();
      return {
        success: true,
        newLevel: targetItem.enhanceLevel,
        message: `Chúc mừng! Cường hóa thành công lên +${targetItem.enhanceLevel}!`
      };
    } else {
      // THẤT BẠI
      if (lvl >= 6 && !hasProtect) {
        targetItem.enhanceLevel = Math.max(0, targetItem.enhanceLevel - 1);
        this.save();
        return {
          success: false,
          newLevel: targetItem.enhanceLevel,
          message: `Rất tiếc! Cường hóa thất bại và bị tụt xuống +${targetItem.enhanceLevel}!`
        };
      }
      this.save();
      return {
        success: false,
        newLevel: targetItem.enhanceLevel,
        message: 'Cường hóa thất bại! Cấp trang bị được giữ nguyên.'
      };
    }
  }

  /**
   * Đục lỗ khóa trang bị bằng Mũi khoan
   */
  public drillSocket(item: EquipmentItem, socketIndex: number): boolean {
    const socket = item.sockets[socketIndex];
    if (!socket || socket.isOpen) return false;

    // Tìm mũi khoan phù hợp
    const drill = this.profile.inventoryConsumables.find(
      (c) => c.type === 'drill' && (c.level ?? 1) >= socket.requiredDrillLevel && c.count > 0
    );

    if (!drill) return false;

    drill.count--;
    socket.isOpen = true;
    this.save();
    return true;
  }

  /**
   * Khảm ngọc vào lỗ
   */
  public socketGem(item: EquipmentItem, socketIndex: number, gem: GemItem): boolean {
    const socket = item.sockets[socketIndex];
    if (!socket || !socket.isOpen) return false;

    // Phải đúng loại màu lỗ
    if (socket.category !== gem.category) return false;

    // Gỡ ngọc cũ ra nếu có
    if (socket.gem) {
      this.profile.inventoryGems.push(socket.gem);
    }

    // Xóa ngọc khỏi kho
    const idx = this.profile.inventoryGems.findIndex((g) => g.id === gem.id);
    if (idx !== -1) {
      this.profile.inventoryGems.splice(idx, 1);
    }

    socket.gem = gem;
    this.save();
    return true;
  }

  /**
   * Tháo ngọc đã khảm ra khỏi lỗ và trả lại kho
   */
  public removeGemFromSocket(item: EquipmentItem, socketIndex: number): boolean {
    const socket = item.sockets[socketIndex];
    if (!socket || !socket.isOpen || !socket.gem) return false;

    this.profile.inventoryGems.push(socket.gem);
    socket.gem = null;
    this.save();
    return true;
  }

  /**
   * Hợp thành Ngọc: 3 viên cùng loại & cùng cấp lên 1 viên cấp cao hơn
   */
  public synthesizeGems(effectId: string, level: number): { success: boolean; resultGem?: GemItem } {
    if (level >= 4) return { success: false };

    const matchingGems = this.profile.inventoryGems.filter(
      (g) => g.effectId === effectId && g.level === level
    );

    if (matchingGems.length < 3) return { success: false };

    // Xóa 3 viên cũ
    let removedCount = 0;
    for (let i = this.profile.inventoryGems.length - 1; i >= 0 && removedCount < 3; i--) {
      const g = this.profile.inventoryGems[i];
      if (g.effectId === effectId && g.level === level) {
        this.profile.inventoryGems.splice(i, 1);
        removedCount++;
      }
    }

    // Tạo viên mới cấp cao hơn
    const nextGemTemplate = GEMS_CATALOG.find(
      (g) => g.effectId === effectId && g.level === level + 1
    );

    if (nextGemTemplate) {
      const newGem = { ...nextGemTemplate };
      this.profile.inventoryGems.push(newGem);
      this.save();
      return { success: true, resultGem: newGem };
    }

    return { success: false };
  }

  /**
   * Nhận phần thưởng sau trận đấu (Vàng, Ngọc, Đá cường hóa)
   */
  public addBattleRewards(isVictory: boolean): { gold: number; bonusItems: string[] } {
    const goldEarned = isVictory
      ? Math.floor(1500 + Math.random() * 2500)
      : 500;

    this.profile.gold += goldEarned;
    const bonusItems: string[] = [];

    if (isVictory) {
      // Rơi 1 Đá cường hóa
      const stone = this.profile.inventoryConsumables.find((c) => c.type === 'enhance_stone');
      if (stone) {
        stone.count += 2;
        bonusItems.push('2x Đá Cường Hóa');
      }

      // 40% rơi thêm ngọc ngẫu nhiên
      if (Math.random() < 0.4) {
        const randomGem = { ...GEMS_CATALOG[Math.floor(Math.random() * GEMS_CATALOG.length)] };
        this.profile.inventoryGems.push(randomGem);
        bonusItems.push(randomGem.name);
      }
    }

    this.save();
    return { gold: goldEarned, bonusItems };
  }
}
