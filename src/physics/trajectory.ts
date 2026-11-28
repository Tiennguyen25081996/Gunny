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

export interface TrajectoryPreviewResult {
  points: Vector2D[];
  landingPoint: Vector2D;
  hitCharacterId: string | null;
  flightTimeSec: number;
  distanceScreens: number;
  status: 'safe' | 'near' | 'hit' | 'self_danger';
}

export interface PreviewTargetCircle {
  id: string;
  team: 1 | 2;
  x: number;
  y: number;
  radius: number;
  isAlive: boolean;
}

/**
 * Mô phỏng quỹ đạo ngắm cho UI:
 * - Dừng chính xác khi chạm terrain hoặc nhân vật mục tiêu.
 * - Tính thời gian bay, số khúc (10 khúc = 1200px) và phân loại mức độ trúng/nguy hiểm.
 */
export function computeTrajectoryPreview(
  startPos: Vector2D,
  shooter: { id: string; team: 1 | 2; x: number; y: number },
  trueAngleRad: number,
  power: number,
  facing: PlayerFacing,
  wind: WindState,
  windMultiplier: number,
  blastRadius: number,
  isSolidAt: (x: number, y: number) => boolean,
  targets: PreviewTargetCircle[],
  bounds: { width: number; height: number } = { width: 2000, height: 1000 }
): TrajectoryPreviewResult {
  const dt = 0.03;
  const maxSteps = 140;
  let pos = { ...startPos };
  let vel = calculateLaunchVelocity(trueAngleRad, power, facing);
  const points: Vector2D[] = [{ ...pos }];
  let hitCharacterId: string | null = null;
  let elapsed = 0;

  for (let i = 0; i < maxSteps; i++) {
    const next = stepPhysics(pos, vel, wind, windMultiplier, dt);
    const segDx = next.pos.x - pos.x;
    const segDy = next.pos.y - pos.y;
    const subSteps = Math.max(1, Math.ceil(Math.hypot(segDx, segDy) / 4));
    let collided = false;

    for (let s = 1; s <= subSteps; s++) {
      const ratio = s / subSteps;
      const sx = pos.x + segDx * ratio;
      const sy = pos.y + segDy * ratio;

      if (sx < 0 || sx > bounds.width || sy > bounds.height) {
        points.push({ x: Math.max(0, Math.min(bounds.width, sx)), y: Math.min(bounds.height, sy) });
        collided = true;
        break;
      }

      for (const t of targets) {
        if (!t.isAlive) continue;
        if (t.id === shooter.id && elapsed < 0.09) continue;
        if (Math.hypot(sx - t.x, sy - t.y) <= t.radius + 4) {
          hitCharacterId = t.id;
          points.push({ x: sx, y: sy });
          collided = true;
          break;
        }
      }
      if (collided) break;

      if (sy >= 0 && isSolidAt(sx, sy)) {
        points.push({ x: sx, y: sy });
        collided = true;
        break;
      }
    }

    elapsed += dt;
    pos = next.pos;
    vel = next.vel;

    if (collided) break;
    points.push({ ...pos });
  }

  const landingPoint = points[points.length - 1];
  const distanceScreens = Number(((Math.abs(landingPoint.x - shooter.x) / 1200) * 10).toFixed(1));

  let status: TrajectoryPreviewResult['status'] = 'safe';
  const selfDist = Math.hypot(landingPoint.x - shooter.x, landingPoint.y - shooter.y);
  if (selfDist <= blastRadius * 1.15 || hitCharacterId === shooter.id) {
    status = 'self_danger';
  } else if (hitCharacterId) {
    status = 'hit';
  } else {
    for (const t of targets) {
      if (!t.isAlive || t.team === shooter.team) continue;
      if (Math.hypot(landingPoint.x - t.x, landingPoint.y - t.y) <= blastRadius * 1.35 + t.radius) {
        status = 'near';
        break;
      }
    }
  }

  return {
    points,
    landingPoint,
    hitCharacterId,
    flightTimeSec: Number(elapsed.toFixed(2)),
    distanceScreens,
    status
  };
}
