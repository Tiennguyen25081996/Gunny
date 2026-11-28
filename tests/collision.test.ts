import { describe, it, expect } from 'vitest';
import { checkCircleCircleCollision, distance, isOutOfBounds } from '../src/physics/collision';

describe('Hệ thống Va chạm (Collision System)', () => {
  it('Phát hiện chính xác va chạm giữa hai hình tròn cắt nhau', () => {
    const c1 = { x: 100, y: 100 };
    const r1 = 15;
    const c2 = { x: 120, y: 100 };
    const r2 = 15;

    // Khoảng cách 20 <= 15 + 15 = 30 -> va chạm
    expect(checkCircleCircleCollision(c1, r1, c2, r2)).toBe(true);
  });

  it('Không báo va chạm khi hai hình tròn ở xa nhau', () => {
    const c1 = { x: 100, y: 100 };
    const r1 = 10;
    const c2 = { x: 200, y: 200 };
    const r2 = 10;

    expect(checkCircleCircleCollision(c1, r1, c2, r2)).toBe(false);
  });

  it('Tính đúng khoảng cách Euclid giữa 2 điểm', () => {
    const p1 = { x: 0, y: 0 };
    const p2 = { x: 30, y: 40 };

    expect(distance(p1, p2)).toBe(50);
  });

  it('Kiểm tra chính xác đạn bay ra ngoài ranh giới bản đồ (Out of bounds)', () => {
    expect(isOutOfBounds(500, 300, 1200, 700)).toBe(false);
    expect(isOutOfBounds(-150, 200, 1200, 700)).toBe(true);
    expect(isOutOfBounds(1350, 200, 1200, 700)).toBe(true);
    expect(isOutOfBounds(500, 800, 1200, 700)).toBe(true);
  });
});
