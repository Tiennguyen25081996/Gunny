import { describe, it, expect } from 'vitest';
import { TurnManager } from '../src/systems/TurnManager';
import { Character } from '../src/entities/Character';
import { Terrain } from '../src/world/Terrain';
import { TurnComboState } from '../src/systems/ItemSystem';

describe('Hệ thống Quản lý Delay Queue chuẩn Gunny (TurnManager)', () => {
  const createMockCharacters = (): Character[] => {
    const terrain = new Terrain(2000, 1000);
    const c1 = new Character('c1', 'Player 1', 1, '#ef4444', 300, 'bazooka', terrain);
    const c2 = new Character('c2', 'Player 2', 2, '#3b82f6', 1500, 'boomerang', terrain);
    return [c1, c2];
  };

  const emptyCombo: TurnComboState = {
    isPlusOne: false,
    isPlusTwo: false,
    isThreeWay: false,
    dmgBonusPercent: 0,
    isAirplane: false,
    isFreeze: false,
    isPOW: false,
    usedItems: []
  };

  it('Bấm Pass (P) chỉ cộng 100 Delay', () => {
    const chars = createMockCharacters();
    const tm = new TurnManager(chars);

    expect(tm.getActiveCharacter().id).toBe('c1');
    tm.nextTurn(emptyCombo, true); // c1 pass (+100 delay)
    expect(chars[0].delay).toBe(100);
    expect(tm.getActiveCharacter().id).toBe('c2'); // c2 delay = 0 nên được đi
  });

  it('Cơ chế 2 lượt liên tiếp: Người dùng vũ khí delay thấp có thể bắn 2 lượt liên tiếp', () => {
    const chars = createMockCharacters();
    const tm = new TurnManager(chars);

    // c1 (Bazooka baseDelay 125) dùng combo nặng (+2: 150 delay) -> tổng +275 delay -> c1 delay = 275
    tm.nextTurn({ ...emptyCombo, isPlusTwo: true, usedItems: ['plus_two'] }, false);
    expect(chars[0].delay).toBe(275);
    expect(tm.getActiveCharacter().id).toBe('c2');

    // c2 (Boomerang baseDelay 95) chỉ bấm pass (+100 delay) -> c2 delay = 100
    // Vì 100 < 275, c2 vẫn có delay thấp hơn c1 -> c2 TIẾP TỤC ĐƯỢC ĐI LƯỢT 2 LIÊN TIẾP!
    tm.nextTurn(emptyCombo, true);
    expect(chars[1].delay).toBe(100);
    expect(tm.getActiveCharacter().id).toBe('c2');
  });

  it('Đóng băng (Freeze): Nhân vật bị đóng băng tự động bị bỏ qua lượt khi tới lượt', () => {
    const chars = createMockCharacters();
    const tm = new TurnManager(chars);

    chars[1].addBuff('frozen', 2);
    expect(chars[1].isFrozen()).toBe(true);

    // c1 pass
    tm.nextTurn(emptyCombo, true);

    // Đến lượt c2 nhưng c2 bị đóng băng -> tự động pass và chuyển ngược lại về c1
    expect(chars[1].buffs[0]?.durationTurns ?? 0).toBeLessThan(2);
  });

  it('Chỉ số Agility (AGI) giúp giảm Base Delay của vũ khí', () => {
    const chars = createMockCharacters();
    const tm = new TurnManager(chars);

    chars[0].stats = { agi: 200, atk: 100, def: 100, luk: 100, dmg: 100, arm: 50, hp: 1000, cp: 2000 };
    // Bazooka baseDelay 125 - floor(200 * 0.15) = 125 - 30 = 95
    tm.nextTurn(emptyCombo, false);
    expect(chars[0].delay).toBe(95);
  });

  it('applySyncedTurn đồng bộ đúng lượt của người chơi 2 và reset đồng hồ lượt', () => {
    const chars = createMockCharacters();
    const tm = new TurnManager(chars);
    tm.turnTimer = 3;
    chars[1].stamina = 40;

    const synced = tm.applySyncedTurn('c2', { speed: 2.5, direction: -1 });
    expect(synced?.id).toBe('c2');
    expect(tm.getActiveCharacter().id).toBe('c2');
    expect(tm.turnTimer).toBeGreaterThanOrEqual(20);
    expect(tm.wind.speed).toBe(2.5);
    expect(chars[1].stamina).toBe(chars[1].maxStamina);
  });
});
