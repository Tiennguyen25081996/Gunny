import { CharacterState, PlayerFacing, WeaponId, BuffState, BuffType, PlayerStats } from '../types/game';
import {
  CHARACTER_RADIUS,
  MAX_STAMINA,
  MOVE_SPEED,
  MOVE_STAMINA_COST,
  MAX_CLIMB_HEIGHT,
  MAP_HEIGHT
} from '../physics/constants';
import { Terrain } from '../world/Terrain';
import { WEAPONS_DATA } from '../data/weapons';

export class Character implements CharacterState {
  public id: string;
  public name: string;
  public team: 1 | 2;
  public color: string;
  public x: number;
  public y: number;
  public radius: number = CHARACTER_RADIUS;
  public facing: PlayerFacing;
  public weaponAngle: number;
  public trueAngle: number = 45;
  public terrainAngle: number = 0;
  public power: number = 0;
  public lastPower: number | null = null;
  public hp: number = 1000;
  public maxHp: number = 1000;
  public stamina: number = MAX_STAMINA;
  public maxStamina: number = MAX_STAMINA;
  public rage: number = 0;
  public delay: number = 0;
  public isAlive: boolean = true;
  public isGrounded: boolean = true;
  public weaponId: WeaponId;
  public buffs: BuffState[] = [];
  public healUsedCount: number = 0;
  public enhanceLevel: number = 0;
  public stats?: PlayerStats;

  // Trạng thái hoạt ảnh Chibi
  private blinkTimer: number = 0;
  private isBlinking: boolean = false;
  private hurtTimer: number = 0;

  constructor(
    id: string,
    name: string,
    team: 1 | 2,
    color: string,
    initialX: number,
    weaponId: WeaponId,
    terrain: Terrain
  ) {
    this.id = id;
    this.name = name;
    this.team = team;
    this.color = color;
    this.facing = team === 1 ? 1 : -1;
    this.weaponId = weaponId;
    this.weaponAngle = 45;

    this.x = initialX;
    this.y = terrain.getSurfaceY(initialX, 0) - this.radius;
    this.updateAngles(terrain);
  }

  public resetTurn(): void {
    this.stamina = this.maxStamina;
    this.power = 0;
  }

  public updateAngles(terrain: Terrain): void {
    this.terrainAngle = terrain.getTerrainAngle(this.x, this.y);
    const weaponDef = WEAPONS_DATA[this.weaponId];
    // Giới hạn góc súng trong dải góc hợp lệ của vũ khí
    this.weaponAngle = Math.max(weaponDef.minAngle, Math.min(weaponDef.maxAngle, this.weaponAngle));

    // Công thức Góc bắn thật (True Angle) Section 3.1:
    // theta_true = theta_weapon - facing * theta_terrain (đổi radian -> độ)
    const terrainDeg = (this.terrainAngle * 180) / Math.PI;
    this.trueAngle = this.weaponAngle - this.facing * terrainDeg;
  }

  public adjustAngle(deltaDeg: number, terrain: Terrain): void {
    const weaponDef = WEAPONS_DATA[this.weaponId];
    this.weaponAngle = Math.max(weaponDef.minAngle, Math.min(weaponDef.maxAngle, this.weaponAngle + deltaDeg));
    this.updateAngles(terrain);
  }

  public move(dir: PlayerFacing, dt: number, terrain: Terrain): void {
    if (!this.isAlive || this.stamina <= 0 || this.isFrozen()) return;

    this.facing = dir;
    const moveDist = MOVE_SPEED * dt;
    const targetX = this.x + dir * moveDist;

    // Giới hạn trong bản đồ
    if (targetX < this.radius || targetX > terrain.width - this.radius) return;

    // Quét tìm bề mặt đất tại vị trí mới, cho phép leo dốc tối đa MAX_CLIMB_HEIGHT (12 px)
    const scanStartY = Math.max(0, this.y + this.radius - MAX_CLIMB_HEIGHT);
    const targetSurfaceY = terrain.getSurfaceY(targetX, scanStartY);
    const deltaY = targetSurfaceY - (this.y + this.radius);

    // Bị chặn nếu dốc dựng đứng quá 12 px
    if (deltaY < -MAX_CLIMB_HEIGHT) {
      return;
    }

    this.x = targetX;
    this.y = targetSurfaceY - this.radius;
    this.stamina = Math.max(0, this.stamina - moveDist * MOVE_STAMINA_COST);
    this.updateAngles(terrain);
  }

  public updateFalling(terrain: Terrain, dt: number): void {
    if (!this.isAlive) return;

    const surfaceY = terrain.getSurfaceY(this.x, Math.max(0, this.y - 10));
    const targetY = surfaceY - this.radius;

    if (this.y < targetY) {
      this.isGrounded = false;
      this.y += 420 * dt; // Rơi xuống hố
      if (this.y >= targetY) {
        this.y = targetY;
        this.isGrounded = true;
        this.updateAngles(terrain);
      }
    } else {
      this.isGrounded = true;
    }

    // Rơi hố tử thần
    if (this.y > MAP_HEIGHT + 40) {
      this.takeDamage(this.maxHp, false);
    }

    // Cập nhật hoạt ảnh chớp mắt và nháy đỏ khi bị thương
    this.blinkTimer += dt;
    if (this.blinkTimer > 3.0) {
      this.isBlinking = true;
      if (this.blinkTimer > 3.15) {
        this.isBlinking = false;
        this.blinkTimer = 0;
      }
    }
    if (this.hurtTimer > 0) {
      this.hurtTimer -= dt;
    }
  }

  public takeDamage(amount: number, addRage: boolean = true): void {
    this.hp = Math.max(0, this.hp - amount);
    this.hurtTimer = 0.4; // Nháy đỏ 0.4s

    // Phá băng ngay lập tức nếu bị dính sát thương
    this.removeBuff('frozen');

    if (addRage) {
      // Tích Nộ theo sát thương nhận: min(35, floor(Damage / 18))
      const gainedRage = Math.min(35, Math.floor(amount / 18));
      this.addRage(gainedRage);
    }

    if (this.hp <= 0) {
      this.isAlive = false;
    }
  }

  public heal(amount: number): void {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  public addRage(amount: number): void {
    this.rage = Math.min(100, Math.max(0, this.rage + amount));
  }

  public consumeRage(): void {
    this.rage = 0;
  }

  public addBuff(type: BuffType, durationTurns: number): void {
    this.buffs = this.buffs.filter((b) => b.type !== type);
    this.buffs.push({ type, durationTurns });
  }

  public removeBuff(type: BuffType): void {
    this.buffs = this.buffs.filter((b) => b.type !== type);
  }

  public hasBuff(type: BuffType): boolean {
    return this.buffs.some((b) => b.type === type);
  }

  public isFrozen(): boolean {
    return this.hasBuff('frozen');
  }

  public isInvisible(): boolean {
    return this.hasBuff('invisible');
  }

  public getBarrelPosition(): { x: number; y: number } {
    const trueRad = (this.trueAngle * Math.PI) / 180;
    const length = this.radius + 12;

    return {
      x: this.x + Math.cos(trueRad) * length * this.facing,
      y: this.y - Math.sin(trueRad) * length
    };
  }

  public render(ctx: CanvasRenderingContext2D, isCurrentTurn: boolean, isLocalTeam: boolean): void {
    if (!this.isAlive) return;

    ctx.save();

    // VÒNG SÁNG CƯỜNG HÓA VŨ KHÍ TRONG TRẬN (+7 đến +12) - Mục 4.4
    if (this.enhanceLevel >= 12) {
      // Vòng sáng Kim Hoàng / Đỏ Rực xoay quanh
      const time = Date.now() / 350;
      ctx.beginPath();
      ctx.ellipse(this.x, this.y + 10, 46, 20, time, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(this.x, this.y + 10, 40, 16, -time, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else if (this.enhanceLevel >= 10) {
      // Hào quang vàng cam có đốm sáng
      ctx.beginPath();
      ctx.arc(this.x, this.y, 38, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.2)';
      ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else if (this.enhanceLevel >= 7) {
      // Hào quang xanh lam nhẹ
      ctx.beginPath();
      ctx.arc(this.x, this.y, 34, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.15)';
      ctx.fill();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Nếu đang tàng hình: hiển thị mờ 30% với phe mình, ẩn hoàn toàn với đối thủ
    if (this.isInvisible()) {
      if (isLocalTeam) {
        ctx.globalAlpha = 0.35;
      } else {
        ctx.restore();
        return; // Đối thủ không nhìn thấy gì
      }
    }

    // 1. Vẽ thân Chibi Gunny
    // Đầu to tròn
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.hurtTimer > 0 ? '#ef4444' : '#fed7aa'; // Mặt da người hoặc nháy đỏ khi bị thương
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#7c2d12';
    ctx.stroke();

    // Mũ / Tóc Chibi màu đội
    ctx.beginPath();
    ctx.arc(this.x, this.y - 4, this.radius, Math.PI, 0, false);
    ctx.fillStyle = this.color;
    ctx.fill();
    ctx.stroke();

    // Má hồng Chibi
    ctx.beginPath();
    ctx.arc(this.x + this.facing * 9, this.y + 4, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(244, 63, 94, 0.6)';
    ctx.fill();

    // Mắt Chibi: Chớp mắt định kỳ hoặc hiện mắt X_X khi dính đạn
    const eyeX = this.x + this.facing * 6;
    const eyeY = this.y - 1;

    if (this.hurtTimer > 0) {
      // Mắt X_X
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(eyeX - 3, eyeY - 3);
      ctx.lineTo(eyeX + 3, eyeY + 3);
      ctx.moveTo(eyeX + 3, eyeY - 3);
      ctx.lineTo(eyeX - 3, eyeY + 3);
      ctx.stroke();
    } else if (!this.isBlinking) {
      // Mắt to tròn đen láy có đốm sáng
      ctx.beginPath();
      ctx.arc(eyeX, eyeY, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(eyeX + this.facing * 1.5, eyeY - 1.5, 1.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    } else {
      // Đang chớp mắt (đường thẳng ngang)
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(eyeX - 4, eyeY);
      ctx.lineTo(eyeX + 4, eyeY);
      ctx.stroke();
    }

    // 2. Vẽ Vũ khí cầm tay xoay theo góc bắn thật
    const barrel = this.getBarrelPosition();
    const weaponDef = WEAPONS_DATA[this.weaponId];

    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(barrel.x, barrel.y);
    ctx.lineWidth = 6;
    ctx.strokeStyle = weaponDef.color;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(barrel.x, barrel.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#facc15';
    ctx.fill();

    // 3. Hiệu ứng Khối Băng (Frozen Ice Block) nếu bị đóng băng
    if (this.isFrozen()) {
      ctx.beginPath();
      ctx.roundRect(this.x - 24, this.y - 26, 48, 52, 6);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#e0f2fe';
      ctx.stroke();
    }

    // 4. Thanh máu & Tên hiển thị trên đầu
    const barW = 50;
    const barH = 6;
    const barX = this.x - barW / 2;
    const barY = this.y - this.radius - 20;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);

    const hpRatio = this.hp / this.maxHp;
    ctx.fillStyle = hpRatio > 0.5 ? '#22c55e' : hpRatio > 0.25 ? '#eab308' : '#ef4444';
    ctx.fillRect(barX, barY, barW * hpRatio, barH);

    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 4;
    ctx.fillText(`${this.name} (${Math.ceil(this.hp)})`, this.x, barY - 5);
    ctx.shadowBlur = 0;

    // 5. Mũi tên chỉ lượt
    if (isCurrentTurn) {
      const arrowY = barY - 20 + Math.sin(Date.now() / 140) * 4;
      ctx.beginPath();
      ctx.moveTo(this.x, arrowY + 8);
      ctx.lineTo(this.x - 7, arrowY);
      ctx.lineTo(this.x + 7, arrowY);
      ctx.closePath();
      ctx.fillStyle = '#facc15';
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 6. Dải chấm ngắm bắn (Aiming Guide Dots)
      const trueRad = (this.trueAngle * Math.PI) / 180;
      for (let d = 1; d <= 4; d++) {
        const dist = d * 14;
        const gx = barrel.x + Math.cos(trueRad) * dist * this.facing;
        const gy = barrel.y - Math.sin(trueRad) * dist;
        ctx.beginPath();
        ctx.arc(gx, gy, 3.5 - d * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = '#FDE047';
        ctx.fill();
        ctx.strokeStyle = '#2B180A';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    ctx.restore();
  }
}
