import { Character } from '../entities/Character';
import { WindState, AIDifficulty, PlayerFacing } from '../types/game';
import { simulateTrajectory } from '../physics/trajectory';
import { Terrain } from '../world/Terrain';
import { WEAPONS_DATA } from '../data/weapons';

/**
 * Trí tuệ nhân tạo (AI Bot) sử dụng thuật toán mô phỏng đạn đạo (Binary Search Simulation).
 * Bot không gian lận mà tự động tính toán lực theo vật lý thật và gió thật.
 */
export class AIController {
  public static calculateShot(
    bot: Character,
    targets: Character[],
    wind: WindState,
    terrain: Terrain,
    difficulty: AIDifficulty
  ): { angle: number; power: number } {
    // Tìm mục tiêu đối thủ gần nhất
    const enemies = targets.filter((c) => c.isAlive && c.team !== bot.team);
    if (enemies.length === 0) return { angle: 45, power: 50 };

    const target = enemies[0];
    const dx = target.x - bot.x;
    const facing: PlayerFacing = dx >= 0 ? 1 : -1;
    bot.facing = facing;

    // Chọn góc bắn chiến thuật
    const weaponDef = WEAPONS_DATA[bot.weaponId];
    let chosenAngle = Math.round((weaponDef.minAngle + weaponDef.maxAngle) / 2);

    // Nếu khoảng cách xa, ưu tiên góc cao 55 - 65 độ
    if (Math.abs(dx) > 600) {
      chosenAngle = Math.min(weaponDef.maxAngle, 60);
    }

    const trueRad = (chosenAngle * Math.PI) / 180;
    const startPos = bot.getBarrelPosition();

    // Thuật toán Binary Search quét lực bắn P in [15, 100]
    let low = 15;
    let high = 100;
    let bestPower = 50;
    let minDistance = Infinity;

    for (let iter = 0; iter < 18; iter++) {
      const mid = (low + high) / 2;
      const points = simulateTrajectory(
        startPos,
        trueRad,
        mid,
        facing,
        wind,
        weaponDef.windMultiplier,
        80,
        0.035
      );

      // Tìm điểm rơi chạm đất hoặc ngang độ cao mục tiêu
      let landPoint = points[points.length - 1];
      for (const pt of points) {
        if (terrain.isSolid(pt.x, pt.y) || pt.y >= target.y) {
          landPoint = pt;
          break;
        }
      }

      const distToTarget = Math.sqrt((landPoint.x - target.x) ** 2 + (landPoint.y - target.y) ** 2);
      if (distToTarget < minDistance) {
        minDistance = distToTarget;
        bestPower = mid;
      }

      // Điều chỉnh lực
      if (facing === 1) {
        if (landPoint.x < target.x) low = mid;
        else high = mid;
      } else {
        if (landPoint.x > target.x) low = mid;
        else high = mid;
      }
    }

    // Cộng sai số theo độ khó AI Mục 4:
    // - Gà Con: sai số [-7, +7]
    // - Trung Cấp: sai số [-3, +3]
    // - Cao Thủ: sai số [-0.8, +0.8]
    let error = 0;
    if (difficulty === 'easy') {
      error = (Math.random() * 14 - 7);
    } else if (difficulty === 'normal') {
      error = (Math.random() * 6 - 3);
    } else {
      error = (Math.random() * 1.6 - 0.8);
    }

    const finalPower = Math.max(10, Math.min(100, Math.round(bestPower + error)));
    return { angle: chosenAngle, power: finalPower };
  }
}
