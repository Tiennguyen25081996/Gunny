import { describe, it, expect } from 'vitest';
import { calculateLaunchVelocity, stepPhysics, simulateTrajectory } from '../src/physics/trajectory';

describe('Vật lý Đạn đạo Chuẩn Gunny (Artillery Physics)', () => {
  it('Tính chính xác vận tốc ban đầu với K_power = 12.5', () => {
    // Góc 45 độ, lực 100, hướng phải
    const rad45 = (45 * Math.PI) / 180;
    const velRight = calculateLaunchVelocity(rad45, 100, 1);

    // v0 = 100 * 12.5 = 1250 px/s
    const expectedSpeed = 1250;
    const expectedVx = expectedSpeed * Math.cos(rad45);
    const expectedVy = -expectedSpeed * Math.sin(rad45);

    expect(velRight.x).toBeCloseTo(expectedVx, 2);
    expect(velRight.y).toBeCloseTo(expectedVy, 2);

    // Hướng trái (facing = -1)
    const velLeft = calculateLaunchVelocity(rad45, 100, -1);
    expect(velLeft.x).toBeCloseTo(-expectedVx, 2);
    expect(velLeft.y).toBeCloseTo(expectedVy, 2);
  });

  it('Góc 90 độ thẳng đứng thì vận tốc ngang vx bằng 0', () => {
    const rad90 = (90 * Math.PI) / 180;
    const vel = calculateLaunchVelocity(rad90, 80, 1);
    expect(Math.abs(vel.x)).toBeLessThan(0.0001);
    expect(vel.y).toBeLessThan(0);
  });

  it('Phương trình vi phân có lực cản không khí k_drag và gia tốc gió', () => {
    const pos = { x: 200, y: 300 };
    const vel = { x: 100, y: -200 };
    const wind = { speed: 2.0, direction: 1 as const };
    const dt = 0.05;

    const next = stepPhysics(pos, vel, wind, 1.0, dt);
    expect(next.pos.x).toBeGreaterThan(pos.x);
    expect(next.vel.y).toBeGreaterThan(vel.y); // Trọng lực kéo xuống
  });

  it('Boomerang có hệ số nhạy gió 1.25 tác động mạnh hơn gió thường', () => {
    const pos = { x: 200, y: 300 };
    const vel = { x: 0, y: 0 };
    const wind = { speed: 3.0, direction: 1 as const };
    const dt = 0.1;

    const normalStep = stepPhysics(pos, vel, wind, 1.0, dt);
    const boomStep = stepPhysics(pos, vel, wind, 1.25, dt);

    expect(boomStep.vel.x).toBeGreaterThan(normalStep.vel.x);
  });

  it('Mô phỏng quỹ đạo simulateTrajectory trả về đủ số điểm mẫu', () => {
    const start = { x: 100, y: 400 };
    const rad45 = (45 * Math.PI) / 180;
    const wind = { speed: 1.0, direction: 1 as const };

    const pts = simulateTrajectory(start, rad45, 50, 1, wind, 1.0, 30, 0.04);
    expect(pts.length).toBe(30);
    expect(pts[0]).toEqual(start);
  });
});
