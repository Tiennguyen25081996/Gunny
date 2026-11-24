import { Character } from '../entities/Character';
import { Projectile } from '../entities/Projectile';
import { ParticleSystem } from './ParticleSystem';
import { SoundManager } from '../core/SoundManager';
import { Terrain } from '../world/Terrain';
import { Vector2D } from '../types/game';
import { PlayerStore } from './PlayerStore';

/**
 * CombatSystem.ts - Tính toán sát thương theo 7 chỉ số RPG & Proc Châu Báu chuẩn Gunny (Mục 4.1 & 4.3):
 * - Tấn công (ATK): M_atk = 1 + ATK / 400.
 * - Phòng thủ (DEF): R_def = 1 - DEF / (DEF + 600).
 * - Hộ giáp (ARM): Trừ thẳng vào sát thương sau DEF.
 * - Proc Ngọc Công (Xuyên giáp, Hút máu, Phỏng, Tăng dame, Liên kích).
 * - Proc Ngọc Thủ (Giảm thương, Hấp thụ, Phản đòn).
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
    const store = PlayerStore.getInstance();
    const attacker = characters.find((c) => c.id === proj.ownerId);

    // 1. Máy bay giấy: Dịch chuyển nhân vật đến điểm rơi
    if (proj.type === 'airplane') {
      if (attacker && attacker.isAlive) {
        attacker.x = hitPos.x;
        attacker.y = terrain.getSurfaceY(hitPos.x, Math.max(0, hitPos.y - 20)) - attacker.radius;
        particles.addDamageNumber(attacker.x, attacker.y, 'DỊCH CHUYỂN!', '#38BDF8', true);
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
          particles.addDamageNumber(char.x, char.y, 'ĐÓNG BĂNG!', '#38BDF8', true);
        }
      }
      return;
    }

    // 3. Đạn nổ bình thường hoặc POW
    terrain.crater(hitPos.x, hitPos.y, proj.craterRadiusX, proj.craterRadiusY);
    particles.createExplosion(hitPos.x, hitPos.y, proj.craterRadiusX);
    sounds.playExplosion(proj.craterRadiusX, proj.type === 'pow');

    // Bán kính sát thương nổ lan: R_dmg = R_crater * 1.35
    const dmgRadius = proj.craterRadiusX * 1.35;

    // Lấy chỉ số RPG của người bắn
    const atkStats = attacker?.stats ?? store.calculateStats();
    const mAtk = 1 + atkStats.atk / 400;

    for (const char of characters) {
      if (!char.isAlive) continue;

      const dist = Math.sqrt((hitPos.x - char.x) ** 2 + (hitPos.y - char.y) ** 2);
      if (dist <= dmgRadius + char.radius) {
        // Falloff Mục 3.6: Falloff = max(0.35, 1 - (d / R_dmg) * 0.65)
        const falloff = Math.max(0.35, 1 - (dist / dmgRadius) * 0.65);

        // Lấy chỉ số RPG của nạn nhân
        const defStats = char.stats ?? { def: 100, arm: 20, atk: 100, agi: 100, luk: 100, dmg: 0, hp: 1000, cp: 1000 };

        // PROC NGỌC CÔNG (Bên Tấn Công)
        let isArmorPierce = false;
        let bonusDmgPercent = 0;
        let lifestealPercent = 0;

        if (attacker && attacker.team === 1) {
          // Kiểm tra các ngọc khảm trên vũ khí người chơi
          const wp = store.profile.equipped.weapon;
          if (wp) {
            for (const sock of wp.sockets) {
              if (sock.isOpen && sock.gem) {
                const g = sock.gem;
                if (Math.random() < g.procChance) {
                  if (g.effectId === 'armor_pierce') {
                    isArmorPierce = true;
                    sounds.playGemProc();
                    particles.addDamageNumber(attacker.x, attacker.y - 30, 'XUYÊN GIÁP!', '#F43F5E', true);
                  } else if (g.effectId === 'damage') {
                    bonusDmgPercent += g.value;
                    sounds.playGemProc();
                    particles.addDamageNumber(attacker.x, attacker.y - 30, `SÁT THƯƠNG +${g.value}%`, '#F43F5E', true);
                  } else if (g.effectId === 'lifesteal') {
                    lifestealPercent += g.value;
                    sounds.playGemProc();
                  }
                }
              }
            }
          }
        }

        // PROC NGỌC THỦ (Bên Phòng Thủ)
        let dmgReducePercent = 0;
        let isAbsorb = false;
        let reflectPercent = 0;

        if (char.team === 1) {
          const hat = store.profile.equipped.hat;
          const cloth = store.profile.equipped.cloth;
          const socks = [...(hat?.sockets ?? []), ...(cloth?.sockets ?? [])];

          for (const sock of socks) {
            if (sock.isOpen && sock.gem) {
              const g = sock.gem;
              if (Math.random() < g.procChance) {
                if (g.effectId === 'damage_reduce') {
                  dmgReducePercent += g.value;
                  sounds.playGemProc();
                  particles.addDamageNumber(char.x, char.y - 35, `GIẢM THƯƠNG -${g.value}%`, '#38BDF8', true);
                } else if (g.effectId === 'absorb') {
                  isAbsorb = true;
                  sounds.playGemProc();
                  particles.addDamageNumber(char.x, char.y - 35, 'HẤP THỤ!', '#38BDF8', true);
                } else if (g.effectId === 'reflect') {
                  reflectPercent += g.value;
                  sounds.playGemProc();
                  particles.addDamageNumber(char.x, char.y - 35, `PHẢN ĐÒN ${g.value}%`, '#38BDF8', true);
                }
              }
            }
          }
        }

        // TÍNH TOÁN SÁT THƯƠNG THEO CÔNG THỨC 7 CHỈ SỐ RPG
        const effectiveDef = isArmorPierce ? 0 : defStats.def;
        const effectiveArm = isArmorPierce ? 0 : defStats.arm;
        const rDef = 1 - effectiveDef / (effectiveDef + 600);

        let baseCalc = (proj.damage * mAtk * (1 + bonusDmgPercent / 100) - effectiveArm) * rDef * falloff;
        if (dmgReducePercent > 0) {
          baseCalc *= (1 - dmgReducePercent / 100);
        }

        const finalDamage = Math.max(10, Math.round(baseCalc));

        if (isAbsorb) {
          // Hấp thụ dame thành hồi máu
          char.heal(Math.round(finalDamage * 0.4));
          particles.addDamageNumber(char.x, char.y, `+${Math.round(finalDamage * 0.4)} HP`, '#22C55E', true);
        } else {
          char.takeDamage(finalDamage, true);

          // Phản đòn ngược lại người bắn nếu proc
          if (reflectPercent > 0 && attacker && attacker.id !== char.id) {
            const reflected = Math.round(finalDamage * (reflectPercent / 100));
            attacker.takeDamage(reflected, false);
            particles.addDamageNumber(attacker.x, attacker.y, `PHẢN -${reflected}`, '#F43F5E', true);
          }

          // Hút máu nếu proc
          if (lifestealPercent > 0 && attacker && attacker.id !== char.id) {
            const healed = Math.round(finalDamage * (lifestealPercent / 100));
            attacker.heal(healed);
            particles.addDamageNumber(attacker.x, attacker.y, `HÚT +${healed} HP`, '#22C55E', true);
          }

          // Hiển thị số sát thương & Âm thanh
          if (proj.isCritical) {
            sounds.playCrit();
            particles.addDamageNumber(char.x, char.y, `CRITICAL! -${finalDamage}`, '#FACC15', true);
          } else if (proj.type === 'pow') {
            particles.addDamageNumber(char.x, char.y, `POW! -${finalDamage}`, '#EF4444', true);
          } else {
            particles.addDamageNumber(char.x, char.y, `-${finalDamage}`, '#F87171', false);
          }
          sounds.playHurt(!char.isAlive);
        }

        // Tích nộ khi bắn trúng (+12 nộ)
        if (attacker && attacker.id !== char.id) {
          attacker.addRage(12);
        }
      }
    }
  }
}
