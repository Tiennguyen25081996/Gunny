import { Vector2D } from '../types/game';

/**
 * Kiểm tra va chạm hình tròn với hình tròn (đạn và người chơi).
 */
export function checkCircleCircleCollision(
  c1: Vector2D,
  r1: number,
  c2: Vector2D,
  r2: number
): boolean {
  const dx = c1.x - c2.x;
  const dy = c1.y - c2.y;
  const distanceSq = dx * dx + dy * dy;
  const radiiSum = r1 + r2;
  return distanceSq <= radiiSum * radiiSum;
}

/**
 * Tính khoảng cách Euclid giữa hai điểm.
 */
export function distance(p1: Vector2D, p2: Vector2D): number {
  const dx = p1.x - p2.x;
  const dy = p1.y - p2.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Kiểm tra điểm có nằm trong ranh giới bản đồ hay không.
 */
export function isOutOfBounds(
  x: number,
  y: number,
  width: number,
  height: number,
  bottomBuffer: number = 50
): boolean {
  return x < -100 || x > width + 100 || y > height + bottomBuffer;
}
