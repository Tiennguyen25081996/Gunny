import { describe, it, expect } from 'vitest';
import { checkCircleCircleCollision, distance, isOutOfBounds } from '../src/physics/collision';
import { Terrain } from '../src/world/Terrain';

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

  it('Terrain.solidMask đồng bộ bitmap O(1) và cập nhật version khi clear / crater', () => {
    const terrain = new Terrain(10, 10);
    const buf = new Uint8ClampedArray(10 * 10 * 4);
    // Đặt pixel (4, 5) solid (alpha = 255)
    const idx = (5 * 10 + 4) * 4;
    buf[idx + 3] = 255;
    const ctx = terrain.getContext() as unknown as {
      getImageData: (x: number, y: number, w: number, h: number) => { data: Uint8ClampedArray };
    };
    ctx.getImageData = (sx, sy, sw, sh) => {
      const out = new Uint8ClampedArray(sw * sh * 4);
      for (let r = 0; r < sh; r++) {
        for (let c = 0; c < sw; c++) {
          const src = ((sy + r) * 10 + (sx + c)) * 4;
          const dst = (r * sw + c) * 4;
          out[dst + 3] = buf[src + 3];
        }
      }
      return { data: out };
    };

    const v0 = terrain.version;
    terrain.syncSolidMask();
    expect(terrain.version).toBe(v0 + 1);
    expect(terrain.isSolid(4, 5)).toBe(true);
    expect(terrain.isSolid(0, 0)).toBe(false);

    // Xóa pixel (4, 5) rồi crater đồng bộ vùng nhỏ
    buf[idx + 3] = 0;
    terrain.crater(4, 5, 2, 2);
    expect(terrain.version).toBe(v0 + 2);
    expect(terrain.isSolid(4, 5)).toBe(false);

    terrain.clear();
    expect(terrain.version).toBe(v0 + 3);
  });
});
