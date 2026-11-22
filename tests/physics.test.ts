import { describe, it, expect } from 'vitest';
import { calculateLaunchVelocity, stepPhysics, predictTrajectory } from '../src/physics/trajectory';
import { GRAVITY } from '../src/physics/constants';

describe('Hệ thống Vật lý & Đạn đạo (Physics & Trajectory)', () => {
  it('Phải tính đúng vận tốc phóng ban đầu theo hướng mặt và góc bắn', () => {
    // Góc 45 độ, lực 50, hướng phải
    const velRight = calculateLaunchVelocity(45, 50, 'right');
    expect(velRight.x).toBeGreaterThan(0);
    expect(velRight.y).toBeLessThan(0); // Canvas: Y âm là hướng lên trên trời

    // Hướng trái thì vx phải âm
    const velLeft = calculateLaunchVelocity(45, 50, 'left');
    expect(velLeft.x).toBeLessThan(0);
    expect(velLeft.y).toBeCloseTo(velRight.y, 3);
  });

  it('Góc 90 độ thẳng đứng thì vận tốc ngang vx xấp xỉ 0', () => {
    const vel = calculateLaunchVelocity(90, 80, 'right');
    expect(Math.abs(vel.x)).toBeLessThan(0.001);
    expect(vel.y).toBeLessThan(0);
  });

  it('Trọng lực kéo vận tốc vy tăng dần theo thời gian (hướng xuống đất)', () => {
    const pos = { x: 100, y: 200 };
    const vel = { x: 50, y: -100 };
    const wind = { speed: 0, direction: 1 as const };
    const dt = 0.1;

    const next = stepPhysics(pos, vel, wind, dt);
    expect(next.vel.y).toBeCloseTo(vel.y + GRAVITY * dt, 4);
    expect(next.pos.x).toBeCloseTo(pos.x + next.vel.x * dt, 4);
  });

  it('Gió thổi làm thay đổi vận tốc ngang vx theo hướng gió', () => {
    const pos = { x: 100, y: 200 };
    const vel = { x: 0, y: 0 };
    const windRight = { speed: 3.0, direction: 1 as const };
    const dt = 0.2;

    const next = stepPhysics(pos, vel, windRight, dt);
    expect(next.vel.x).toBeGreaterThan(0); // Bị gió thổi sang phải

    const windLeft = { speed: 3.0, direction: -1 as const };
    const nextLeft = stepPhysics(pos, vel, windLeft, dt);
    expect(nextLeft.vel.x).toBeLessThan(0); // Bị gió thổi sang trái
  });

  it('Dự đoán quỹ đạo trả về đúng số điểm mẫu bước', () => {
    const start = { x: 100, y: 300 };
    const wind = { speed: 1.5, direction: 1 as const };
    const trajectory = predictTrajectory(start, 45, 60, 'right', wind, 25, 0.04);

    expect(trajectory.length).toBe(25);
    expect(trajectory[0]).toEqual(start);
  });
});
