import { describe, it, expect } from 'vitest';
import { ItemSystem } from '../src/systems/ItemSystem';
import { Character } from '../src/entities/Character';
import { Terrain } from '../src/world/Terrain';

describe('Hệ thống Đạo cụ & Thể lực (ItemSystem & Stamina)', () => {
  const createMockChar = (): Character => {
    const mockTerrain = new Terrain(2000, 1000);
    return new Character('c1', 'Gunner', 1, '#ef4444', 300, 'bazooka', mockTerrain);
  };

  it('Khởi tạo Thể lực đầy đủ 240 stamina', () => {
    const char = createMockChar();
    expect(char.stamina).toBe(240);
    expect(char.maxStamina).toBe(240);
  });

  it('Kích hoạt đạo cụ trừ đúng Stamina và lưu vào activeCombo', () => {
    const char = createMockChar();
    const itemSys = new ItemSystem();

    // +2 tốn 110 Stamina
    const ok1 = itemSys.activateItem(char, 'plus_two');
    expect(ok1).toBe(true);
    expect(char.stamina).toBe(130);
    expect(itemSys.activeCombo.isPlusTwo).toBe(true);

    // Kích hoạt tiếp +50% dmg tốn 85 Stamina (130 - 85 = 45 Stamina)
    const ok2 = itemSys.activateItem(char, 'dmg_50');
    expect(ok2).toBe(true);
    expect(char.stamina).toBe(45);
    expect(itemSys.activeCombo.dmgBonusPercent).toBe(50);

    // Không đủ stamina cho 3 Tia (cần 110 > 45) -> từ chối
    const ok3 = itemSys.activateItem(char, 'three_way');
    expect(ok3).toBe(false);
    expect(char.stamina).toBe(45);
  });

  it('POW chỉ kích hoạt khi thanh Nộ đạt 100%', () => {
    const char = createMockChar();
    const itemSys = new ItemSystem();

    char.rage = 70;
    const failPOW = itemSys.activateItem(char, 'pow');
    expect(failPOW).toBe(false);

    char.rage = 100;
    const okPOW = itemSys.activateItem(char, 'pow');
    expect(okPOW).toBe(true);
    expect(itemSys.activeCombo.isPOW).toBe(true);
    expect(char.rage).toBe(0); // Tiêu hao hết nộ
  });

  it('Không cho phép dùng Máy bay hoặc Đạn băng chung với POW hoặc 3 Tia', () => {
    const char = createMockChar();
    const itemSys = new ItemSystem();

    itemSys.activateItem(char, 'three_way');
    const cannotAirplane = itemSys.activateItem(char, 'airplane');
    expect(cannotAirplane).toBe(false);

    const cannotFreeze = itemSys.activateItem(char, 'freeze');
    expect(cannotFreeze).toBe(false);
  });
});
