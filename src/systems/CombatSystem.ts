import { Character } from '../entities/Character';
import { Projectile } from '../entities/Projectile';
import { ParticleSystem } from './ParticleSystem';
import { SoundManager } from '../core/SoundManager';
import { Terrain } from '../world/Terrain';
import { Vector2D } from '../types/game';

/**
 * Xử lý va chạm nổ, tính toán sát thương rơi (Falloff Damage) và kích hoạt hiệu ứng.
 */
export class CombatSystem {
  public static handleExplosion(
    proj: Projectile,
    hitPos: Vector2D,
    characters: Character[],
    terrain: Terrain,
    particles: ParticleSystem,
    sounds: SoundManager
  ): void {
    // 1. Máy bay giấy: Dịch chuyển nhân vật đến điểm rơi
    if (proj.type === 'airplane') {
      const owner = characters.find((c) => c.id === proj.ownerId);
      if (owner && owner.isAlive) {
        owner.x = hitPos.x;
        owner.y = terrain.getSurfaceY(hitPos.x, Math.max(0, hitPos.y - 20)) - owner.radius;
        particles.addDamageNumber(owner.x, owner.y, 'DỊCH CHUYỂN!', '#38bdf8', true);
        sounds.playPaperPlane();
      }
      return;
    }

    // 2. Đạn băng: Đóng băng đối thủ trong 2 lượt
    if (proj.type === 'freeze') {
      terrain.crater(hitPos.x, hitPos.y, proj.craterRadiusX, proj.craterRadiusY);
      particles.createFreezeEffect(hitPos.x, hitPos.y);
      sounds.playFreeze();

      for (const char of characters) {
        if (!char.isAlive || char.id === proj.ownerId) continue;
        const dist = Math.sqrt((hitPos.x - char.x) ** 2 + (hitPos.y - char.y) ** 2);
        if (dist <= 65) {
          char.addBuff('frozen', 2);
          char.takeDamage(proj.damage, true);
          particles.addDamageNumber(char.x, char.y, 'ĐÓNG BĂNG!', '#38bdf8', true);
        }
      }
      return;
    }

    // 3. Đạn nổ bình thường hoặc POW
    terrain.crater(hitPos.x, hitPos.y, proj.craterRadiusX, proj.craterRadiusY);
    particles.createExplosion(hitPos.x, hitPos.y, proj.craterRadiusX);
    sounds.playExplosion(proj.craterRadiusX);

    // Bán kính sát thương nổ lan: R_dmg = R_crater * 1.35
    const dmgRadius = proj.craterRadiusX * 1.35;

    for (const char of characters) {
      if (!char.isAlive) continue;

      const dist = Math.sqrt((hitPos.x - char.x) ** 2 + (hitPos.y - char.y) ** 2);
      if (dist <= dmgRadius + char.radius) {
        // Công thức Falloff Mục 3.6: Falloff = max(0.35, 1 - (d / R_dmg) * 0.65)
        const falloff = Math.max(0.35, 1 - (dist / dmgRadius) * 0.65);
        const finalDamage = Math.round(proj.damage * falloff);

        char.takeDamage(finalDamage, true);

        // Hiển thị số sát thương
        if (proj.isCritical) {
          particles.addDamageNumber(char.x, char.y, `CRIT! -${finalDamage}`, '#facc15', true);
        } else if (proj.type === 'pow') {
          particles.addDamageNumber(char.x, char.y, `POW! -${finalDamage}`, '#ef4444', true);
        } else {
          particles.addDamageNumber(char.x, char.y, `-${finalDamage}`, '#f87171', false);
        }

        // Tích nộ cho người bắn khi bắn trúng (+12 nộ)
        const owner = characters.find((c) => c.id === proj.ownerId);
        if (owner && owner.id !== char.id) {
          owner.addRage(12);
        }
      }
    }
  }
}
