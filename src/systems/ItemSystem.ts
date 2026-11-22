import { Character } from '../entities/Character';
import { ItemId } from '../types/game';
import { ITEMS_DATA } from '../data/items';

export interface TurnComboState {
  isPlusOne: boolean;
  isPlusTwo: boolean;
  isThreeWay: boolean;
  dmgBonusPercent: number;
  isAirplane: boolean;
  isFreeze: boolean;
  isPOW: boolean;
  usedItems: ItemId[];
}

export class ItemSystem {
  public activeCombo: TurnComboState = this.getEmptyCombo();

  public getEmptyCombo(): TurnComboState {
    return {
      isPlusOne: false,
      isPlusTwo: false,
      isThreeWay: false,
      dmgBonusPercent: 0,
      isAirplane: false,
      isFreeze: false,
      isPOW: false,
      usedItems: []
    };
  }

  public resetCombo(): void {
    this.activeCombo = this.getEmptyCombo();
  }

  /**
   * Kích hoạt đạo cụ chiến đấu và kiểm tra điều kiện kết hợp (Combo Stacking) Section 3.5:
   * Tổng Stamina <= 240.
   * Không thể dùng Máy bay hoặc Đạn băng chung với POW hoặc 3 Tia.
   */
  public activateItem(char: Character, itemId: ItemId): boolean {
    const item = ITEMS_DATA[itemId];
    if (!item) return false;

    // 1. Kiểm tra Thể lực
    if (char.stamina < item.staminaCost) {
      return false;
    }

    // 2. Kiểm tra POW
    if (itemId === 'pow') {
      if (char.rage < 100 || this.activeCombo.isPOW || this.activeCombo.isAirplane || this.activeCombo.isFreeze) {
        return false;
      }
      this.activeCombo.isPOW = true;
      this.activeCombo.usedItems.push(itemId);
      char.consumeRage();
      return true;
    }

    // 3. Kiểm tra Hồi máu
    if (itemId === 'heal') {
      if (char.healUsedCount >= 2) return false;
      char.stamina -= item.staminaCost;
      char.heal(350);
      char.healUsedCount++;
      this.activeCombo.usedItems.push(itemId);
      return true;
    }

    // 4. Kiểm tra Tàng hình
    if (itemId === 'invis') {
      char.stamina -= item.staminaCost;
      char.addBuff('invisible', 2);
      this.activeCombo.usedItems.push(itemId);
      return true;
    }

    // 5. Kiểm tra Máy bay giấy
    if (itemId === 'airplane') {
      if (this.activeCombo.isPOW || this.activeCombo.isThreeWay || this.activeCombo.isFreeze) {
        return false;
      }
      char.stamina -= item.staminaCost;
      this.activeCombo.isAirplane = true;
      this.activeCombo.usedItems.push(itemId);
      return true;
    }

    // 6. Kiểm tra Đạn băng
    if (itemId === 'freeze') {
      if (this.activeCombo.isPOW || this.activeCombo.isThreeWay || this.activeCombo.isAirplane) {
        return false;
      }
      char.stamina -= item.staminaCost;
      this.activeCombo.isFreeze = true;
      this.activeCombo.usedItems.push(itemId);
      return true;
    }

    // 7. Các đạo cụ bắn nhiều lần và tăng sát thương (+2, +1, 3 Tia, +50%, +30%, +10%)
    if (itemId === 'plus_two') {
      if (this.activeCombo.isPlusOne || this.activeCombo.isPlusTwo) return false;
      char.stamina -= item.staminaCost;
      this.activeCombo.isPlusTwo = true;
      this.activeCombo.usedItems.push(itemId);
      return true;
    }

    if (itemId === 'plus_one') {
      if (this.activeCombo.isPlusOne || this.activeCombo.isPlusTwo) return false;
      char.stamina -= item.staminaCost;
      this.activeCombo.isPlusOne = true;
      this.activeCombo.usedItems.push(itemId);
      return true;
    }

    if (itemId === 'three_way') {
      if (this.activeCombo.isThreeWay || this.activeCombo.isAirplane || this.activeCombo.isFreeze) return false;
      char.stamina -= item.staminaCost;
      this.activeCombo.isThreeWay = true;
      this.activeCombo.usedItems.push(itemId);
      return true;
    }

    if (itemId === 'dmg_50') {
      char.stamina -= item.staminaCost;
      this.activeCombo.dmgBonusPercent += 50;
      this.activeCombo.usedItems.push(itemId);
      return true;
    }

    if (itemId === 'dmg_30') {
      char.stamina -= item.staminaCost;
      this.activeCombo.dmgBonusPercent += 30;
      this.activeCombo.usedItems.push(itemId);
      return true;
    }

    if (itemId === 'dmg_10') {
      char.stamina -= item.staminaCost;
      this.activeCombo.dmgBonusPercent += 10;
      this.activeCombo.usedItems.push(itemId);
      return true;
    }

    return false;
  }
}
