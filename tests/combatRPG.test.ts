import { describe, it, expect } from 'vitest';

describe('Combat RPG Formulas (Section 4.1)', () => {
  it('hệ số tấn công M_atk tỉ lệ thuận theo chỉ số ATK', () => {
    // M_atk = 1 + ATK / 400
    const calcMatk = (atk: number) => 1 + atk / 400;

    expect(calcMatk(0)).toBe(1.0);
    expect(calcMatk(200)).toBe(1.5);
    expect(calcMatk(400)).toBe(2.0);
    expect(calcMatk(800)).toBe(3.0);
  });

  it('hệ số phòng thủ R_def giảm sát thương nhận vào', () => {
    // R_def = 1 - DEF / (DEF + 600) = 600 / (DEF + 600)
    const calcRdef = (def: number) => 1 - def / (def + 600);

    expect(calcRdef(0)).toBe(1.0); // 0 DEF nhận 100% dame
    expect(calcRdef(200)).toBeCloseTo(0.75, 2); // Giảm 25% dame
    expect(calcRdef(600)).toBeCloseTo(0.5, 2); // Giảm 50% dame
  });

  it('tính toán tỉ lệ Chí Mạng (CritRate) theo chỉ số LUK', () => {
    // CritRate = min(60%, 5% + LUK / 25)
    const calcCritRate = (luk: number) => Math.min(60, 5 + luk / 25);

    expect(calcCritRate(0)).toBe(5);
    expect(calcCritRate(100)).toBe(9);
    expect(calcCritRate(500)).toBe(25);
    expect(calcCritRate(1500)).toBe(60); // Max cap 60%
  });

  it('công thức sát thương kết hợp ATK, DEF, ARM và Falloff', () => {
    const baseDamage = 250; // Sát thương đạn
    const atk = 300;
    const def = 200;
    const arm = 30;
    const falloff = 0.85; // Cự ly nổ gần

    const mAtk = 1 + atk / 400; // 1 + 0.75 = 1.75
    const rDef = 1 - def / (def + 600); // 600 / 800 = 0.75
    const rawDamage = baseDamage * mAtk; // 437.5
    const afterArm = rawDamage - arm; // 407.5
    const finalDamage = Math.max(10, Math.round(afterArm * rDef * falloff));

    expect(finalDamage).toBeGreaterThan(0);
    expect(finalDamage).toBe(Math.round(407.5 * 0.75 * 0.85));
  });
});
