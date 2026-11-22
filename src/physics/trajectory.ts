import { Vector2D, Wind, PlayerFacing } from '../types/game';
import { GRAVITY, WIND_ACCELERATION_FACTOR, POWER_SPEED_MULTIPLIER } from './constants';

/**
 * Tính vận tốc phóng ban đầu dựa trên góc bắn, lực và hướng mặt nhân vật.
 * @param angleDeg Góc ngẩng từ 0 đến 90 độ
 * @param power Lực bắn từ 0 đến 100
 * @param facing Hướng nhìn ('left' hoặc 'right')
 */
export function calculateLaunchVelocity(
  angleDeg: number,
  power: number,
  facing: PlayerFacing
): Vector2D {
  const angleRad = (angleDeg * Math.PI) / 180;
  const speed = power * POWER_SPEED_MULTIPLIER;

  const vx = Math.cos(angleRad) * speed * (facing === 'right' ? 1 : -1);
  const vy = -Math.sin(angleRad) * speed; // Trục Y hướng xuống dưới trong Canvas

  return { x: vx, y: vy };
}

/**
 * Cập nhật vị trí và vận tốc đạn sau một khoảng thời gian dt.
 */
export function stepPhysics(
  pos: Vector2D,
  vel: Vector2D,
  wind: Wind,
  dt: number
): { pos: Vector2D; vel: Vector2D } {
  // Gia tốc gió tác động lên trục X
  const windAccel = wind.direction * wind.speed * WIND_ACCELERATION_FACTOR;

  const newVx = vel.x + windAccel * dt;
  const newVy = vel.y + GRAVITY * dt;

  const newX = pos.x + newVx * dt;
  const newY = pos.y + newVy * dt;

  return {
    pos: { x: newX, y: newY },
    vel: { x: newVx, y: newVy }
  };
}

/**
 * Dự đoán quỹ đạo bay của đạn (phục vụ đường ngắm hỗ trợ hoặc AI)
 */
export function predictTrajectory(
  startPos: Vector2D,
  angleDeg: number,
  power: number,
  facing: PlayerFacing,
  wind: Wind,
  steps: number = 30,
  dt: number = 0.05
): Vector2D[] {
  const points: Vector2D[] = [];
  let pos = { ...startPos };
  let vel = calculateLaunchVelocity(angleDeg, power, facing);

  for (let i = 0; i < steps; i++) {
    points.push({ ...pos });
    const step = stepPhysics(pos, vel, wind, dt);
    pos = step.pos;
    vel = step.vel;
  }

  return points;
}
