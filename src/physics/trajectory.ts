import { Vector2D, WindState, PlayerFacing } from '../types/game';
import {
  POWER_MULTIPLIER,
  GRAVITY,
  WIND_FACTOR,
  DRAG_COEFFICIENT
} from './constants';

/**
 * Tính vận tốc phóng ban đầu dựa trên góc bắn thật, lực bắn và hướng mặt.
 * @param trueAngleRad Góc bắn thật tính bằng radian
 * @param power Lực bắn từ 0 đến 100
 * @param facing Hướng nhìn (-1: trái, 1: phải)
 */
export function calculateLaunchVelocity(
  trueAngleRad: number,
  power: number,
  facing: PlayerFacing
): Vector2D {
  const v0 = power * POWER_MULTIPLIER;
  const vx = facing * v0 * Math.cos(trueAngleRad);
  const vy = -v0 * Math.sin(trueAngleRad); // Trục Y hướng xuống trong Canvas

  return { x: vx, y: vy };
}

/**
 * Cập nhật gia tốc, vận tốc và vị trí theo phương trình vi phân có lực cản không khí & gió:
 * a_x = W * K_wind * windMultiplier - k_drag * v_x
 * a_y = g - k_drag * v_y
 */
export function stepPhysics(
  pos: Vector2D,
  vel: Vector2D,
  wind: WindState,
  windMultiplier: number,
  dt: number
): { pos: Vector2D; vel: Vector2D } {
  const windAccel = wind.direction * wind.speed * WIND_FACTOR * windMultiplier;

  const ax = windAccel - DRAG_COEFFICIENT * vel.x;
  const ay = GRAVITY - DRAG_COEFFICIENT * vel.y;

  const newVx = vel.x + ax * dt;
  const newVy = vel.y + ay * dt;

  const newX = pos.x + newVx * dt;
  const newY = pos.y + newVy * dt;

  return {
    pos: { x: newX, y: newY },
    vel: { x: newVx, y: newVy }
  };
}

/**
 * Mô phỏng quỹ đạo bay nhanh (dùng cho đường ngắm dự đoán hoặc AI Bot tính lực).
 */
export function simulateTrajectory(
  startPos: Vector2D,
  trueAngleRad: number,
  power: number,
  facing: PlayerFacing,
  wind: WindState,
  windMultiplier: number,
  maxSteps: number = 80,
  dt: number = 0.04
): Vector2D[] {
  const points: Vector2D[] = [];
  let pos = { ...startPos };
  let vel = calculateLaunchVelocity(trueAngleRad, power, facing);

  for (let i = 0; i < maxSteps; i++) {
    points.push({ ...pos });
    const step = stepPhysics(pos, vel, wind, windMultiplier, dt);
    pos = step.pos;
    vel = step.vel;
  }

  return points;
}
