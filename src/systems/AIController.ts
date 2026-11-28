import { Character } from '../entities/Character';
import { WindState, AIDifficulty, PlayerFacing, ItemId } from '../types/game';
import { simulateTrajectory } from '../physics/trajectory';
import { Terrain } from '../world/Terrain';
import { WEAPONS_DATA } from '../data/weapons';

export interface AIShotDecision {
  angle: number;
  power: number;
  recommendedItems: ItemId[];
}

/**
 * Trí tuệ nhân tạo (AI Bot) sử dụng mô phỏng đạn đạo thực (tính cả độ dốc địa hình & gió),
 * tránh bắn gần đồng đội 2v2 và lựa chọn đạo cụ chiến thuật theo tình huống.
 */
export class AIController {
  public static calculateShot(
    bot: Character,
    targets: Character[],
    wind: WindState,
    terrain: Terrain,
    difficulty: AIDifficulty
  ): AIShotDecision {
    const enemies = targets.filter((c) => c.isAlive && c.team !== bot.team && !c.isInvisible());
    const visibleEnemies = enemies.length > 0 ? enemies : targets.filter((c) => c.isAlive && c.team !== bot.team);
    if (visibleEnemies.length === 0) return { angle: 45, power: 50, recommendedItems: [] };

    const allies = targets.filter((c) => c.isAlive && c.team === bot.team && c.id !== bot.id);

    // Ưu tiên mục tiêu máu thấp hoặc gần hơn
    const sortedEnemies = [...visibleEnemies].sort((a, b) => {
      const scoreA = a.hp * 0.6 + Math.abs(a.x - bot.x) * 0.25;
      const scoreB = b.hp * 0.6 + Math.abs(b.x - bot.x) * 0.25;
      return scoreA - scoreB;
    });

    const weaponDef = WEAPONS_DATA[bot.weaponId];
    let target = sortedEnemies[0];

    // Tránh chọn mục tiêu đứng quá sát đồng đội nếu còn lựa chọn khác
    for (const candidate of sortedEnemies) {
      const allyNear = allies.some(
        (ally) => Math.hypot(ally.x - candidate.x, ally.y - candidate.y) < weaponDef.craterRadiusX * 1.4
      );
      if (!allyNear) {
        target = candidate;
        break;
      }
    }

    const dx = target.x - bot.x;
    const facing: PlayerFacing = dx >= 0 ? 1 : -1;
    bot.facing = facing;
    bot.updateAngles(terrain);

    // Chọn góc bắn chiến thuật dựa trên khoảng cách
    let chosenAngle = Math.round((weaponDef.minAngle + weaponDef.maxAngle) / 2);
    if (Math.abs(dx) > 650) {
      chosenAngle = Math.min(weaponDef.maxAngle, 60);
    } else if (Math.abs(dx) < 220) {
      chosenAngle = Math.max(weaponDef.minAngle, 35);
    }

    bot.weaponAngle = chosenAngle;
    bot.updateAngles(terrain);
    const trueRad = (bot.trueAngle * Math.PI) / 180;
    const startPos = bot.getBarrelPosition();

    // Binary search lực bắn P in [15, 100]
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
        90,
        0.032
      );

      let landPoint = points[points.length - 1];
      for (const pt of points) {
        if (terrain.isSolid(pt.x, pt.y) || pt.y >= target.y) {
          landPoint = pt;
          break;
        }
      }

      const distToTarget = Math.hypot(landPoint.x - target.x, landPoint.y - target.y);
      if (distToTarget < minDistance) {
        minDistance = distToTarget;
        bestPower = mid;
      }

      if (facing === 1) {
        if (landPoint.x < target.x) low = mid;
        else high = mid;
      } else {
        if (landPoint.x > target.x) low = mid;
        else high = mid;
      }
    }

    let error = 0;
    if (difficulty === 'easy') {
      error = Math.random() * 14 - 7;
    } else if (difficulty === 'normal') {
      error = Math.random() * 6 - 3;
    } else {
      error = Math.random() * 1.6 - 0.8;
    }

    const finalPower = Math.max(10, Math.min(100, Math.round(bestPower + error)));
    const recommendedItems: ItemId[] = [];

    if (difficulty !== 'easy') {
      let availStamina = bot.stamina;

      // Hồi máu nếu HP < 45% và còn lượt hồi
      if (bot.hp / bot.maxHp < 0.45 && bot.healUsedCount < 2 && availStamina >= 100) {
        recommendedItems.push('heal');
        availStamina -= 100;
      }

      // Nếu gần mép vực và đối phương không đứng sát, ưu tiên máy bay thoát hiểm
      if (bot.isNearPitEdge(terrain) && availStamina >= 150 && difficulty === 'hard') {
        recommendedItems.push('airplane');
        availStamina -= 150;
      } else if (bot.rage >= 100) {
        recommendedItems.push('pow');
      } else {
        const clusteredEnemies = visibleEnemies.filter(
          (e) => e.id !== target.id && Math.hypot(e.x - target.x, e.y - target.y) < 160
        );
        if (difficulty === 'hard' && clusteredEnemies.length > 0 && availStamina >= 110) {
          recommendedItems.push('three_way');
          availStamina -= 110;
        } else if (difficulty === 'hard' && availStamina >= 110) {
          recommendedItems.push('plus_two');
          availStamina -= 110;
        } else if (availStamina >= 80) {
          recommendedItems.push('plus_one');
          availStamina -= 80;
        }

        if (difficulty === 'hard' && availStamina >= 85 && !recommendedItems.includes('airplane')) {
          recommendedItems.push('dmg_50');
        }
      }
    }

    return { angle: chosenAngle, power: finalPower, recommendedItems };
  }
}
