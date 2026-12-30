import { describe, expect, it } from 'vitest';
import { MAX_ANIMAL_COUNT } from '../src/systems/FarmSystem';
import { FarmAnimalMotion, zoneCenters } from '../src/ui/FarmAnimalMotion';

const counts = { cow: 1, chicken: 1, fish: 1 };

describe('Chuyển động vật nuôi', () => {
  it('dùng đủ các dáng bước, ăn và quẫy đuôi trong một chu kỳ', () => {
    const motion = new FarmAnimalMotion();
    const frames = { chicken: new Set(), cow: new Set(), sheep: new Set(), fish: new Set() };
    for (let i = 0; i < 300; i++) {
      motion.update(0.05, counts, 0, 0.68, false);
      for (const pose of motion.poses) frames[pose.kind].add(pose.frame);
    }
    for (const sequence of Object.values(frames)) expect(sequence.size).toBe(8);
  });

  it('cho gà ăn chỉ dừng đàn gà, ăn xong đi lại bình thường', () => {
    const motion = new FarmAnimalMotion();
    const tick = (dt: number) => motion.update(dt, counts, 0, 0.68, false);
    tick(0.1);
    const [chicken, cow] = motion.poses;
    motion.feed('chicken');
    tick(0.32);
    expect(motion.poses[0]).toMatchObject({ feeding: true, x: chicken.x, z: chicken.z, frame: 7 });
    expect(motion.poses[1].x).not.toBe(cow.x);
    tick(3.2);
    expect(motion.poses[0].x).toBe(chicken.x);
    tick(0.25);
    expect(motion.poses[0].feeding).toBe(false);
    expect(motion.poses[0].x).not.toBe(chicken.x);
  });

  it('đóng băng hoạt cảnh và bỏ qua hiệu ứng cho ăn khi giảm chuyển động', () => {
    const motion = new FarmAnimalMotion();
    motion.update(0.4, counts, 0, 0.68, false);
    const before = [...motion.poses];
    motion.feed('fish');
    motion.update(1.2, counts, 0, 0.68, true);
    expect(motion.poses).toEqual(before);
  });

  it('đàn đầy đủ vẫn ở đúng khu và không cùng nhịp', () => {
    const motion = new FarmAnimalMotion();
    const herd = { cow: MAX_ANIMAL_COUNT, chicken: MAX_ANIMAL_COUNT, fish: MAX_ANIMAL_COUNT };
    motion.update(0.2, herd, 0, 0.68, false);
    expect(motion.poses.length).toBe(3 * MAX_ANIMAL_COUNT + 1);
    for (const kind of ['chicken', 'cow', 'fish'] as const) {
      const group = motion.poses.filter(p => p.kind === kind);
      expect(new Set(group.map(p => p.frame)).size).toBeGreaterThan(1);
      for (const p of group) {
        expect(Math.abs(p.x - zoneCenters[kind].x)).toBeLessThan(1.77);
        expect(Math.abs(p.z - zoneCenters[kind].z)).toBeLessThan(2.2);
      }
    }
  });

  it('cá đổi hướng theo camera, không dịch vị trí khi chỉ xoay góc nhìn', () => {
    const motion = new FarmAnimalMotion();
    motion.update(1, counts, 0, 0.68, false);
    const first = motion.poses.find(p => p.kind === 'fish')!;
    motion.update(0, counts, Math.PI, 0.68, false);
    const second = motion.poses.find(p => p.kind === 'fish')!;
    expect(second.x).toBe(first.x);
    expect(second.z).toBe(first.z);
    expect(Math.abs(second.rotation - first.rotation)).toBeCloseTo(Math.PI);
  });
});
