import { ProjectileState, ProjectileType, Vector2D, WindState, WeaponId } from '../types/game';
import { stepPhysics } from '../physics/trajectory';
import { COLLISION_SUBSTEP_DISTANCE, MAP_WIDTH, MAP_HEIGHT } from '../physics/constants';
import { Terrain } from '../world/Terrain';
import { Character } from './Character';
import { WEAPONS_DATA } from '../data/weapons';

export class Projectile implements ProjectileState {
  public id: string;
  public ownerId: string;
  public type: ProjectileType;
  public x: number;
  public y: number;
  public vx: number;
  public vy: number;
  public radius: number;
  public craterRadiusX: number;
  public craterRadiusY: number;
  public damage: number;
  public color: string;
  public trail: Vector2D[] = [];
  public isActive: boolean = true;
  public isCritical: boolean = false;
  public weaponId: WeaponId;

  constructor(
    ownerId: string,
    type: ProjectileType,
    startPos: Vector2D,
    initialVel: Vector2D,
    weaponId: WeaponId,
    damageMultiplier: number = 1.0,
    isCritical: boolean = false
  ) {
    const weaponDef = WEAPONS_DATA[weaponId];
    this.id = `proj_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    this.ownerId = ownerId;
    this.type = type;
    this.weaponId = weaponId;
    this.x = startPos.x;
    this.y = startPos.y;
    this.vx = initialVel.x;
    this.vy = initialVel.y;
    this.isCritical = isCritical;

    // Thiết lập thông số theo loại đạn (POW, máy bay, đạn băng, thường)
    if (type === 'pow') {
      this.radius = weaponDef.bulletRadius * 1.5;
      this.craterRadiusX = weaponDef.craterRadiusX * 1.4;
      this.craterRadiusY = this.craterRadiusX * 0.85;
      this.damage = Math.round(weaponDef.baseDamage * 2.2 * damageMultiplier);
      this.color = '#ef4444';
    } else if (type === 'airplane') {
      this.radius = 6;
      this.craterRadiusX = 0; // Không đào hố
      this.craterRadiusY = 0;
      this.damage = 0;        // Không gây sát thương
      this.color = '#ffffff';
    } else if (type === 'freeze') {
      this.radius = 7;
      this.craterRadiusX = 20;
      this.craterRadiusY = 16;
      this.damage = 50;
      this.color = '#38bdf8';
    } else {
      this.radius = weaponDef.bulletRadius;
      this.craterRadiusX = weaponDef.craterRadiusX;
      this.craterRadiusY = this.craterRadiusX * 0.85;
      this.damage = Math.round(weaponDef.baseDamage * damageMultiplier);
      this.color = weaponDef.color;
    }

    if (isCritical) {
      this.damage = Math.round(this.damage * 1.5);
    }

    this.trail.push({ x: this.x, y: this.y });
  }

  /**
   * Cập nhật vị trí và thực hiện Sub-stepping 2px kiểm tra va chạm tránh xuyên vật thể.
   */
  public update(
    wind: WindState,
    dt: number,
    terrain: Terrain,
    characters: Character[],
    onHit: (hitPos: Vector2D, hitCharacter: Character | null) => void
  ): void {
    if (!this.isActive) return;

    const weaponDef = WEAPONS_DATA[this.weaponId];
    const { pos: nextPos, vel: nextVel } = stepPhysics(
      { x: this.x, y: this.y },
      { x: this.vx, y: this.vy },
      wind,
      weaponDef.windMultiplier,
      dt
    );

    // Tính vector dịch chuyển trong frame này
    const dx = nextPos.x - this.x;
    const dy = nextPos.y - this.y;
    const moveDist = Math.sqrt(dx * dx + dy * dy);

    // Sub-stepping kiểm tra va chạm từng bước 2px
    const steps = Math.max(1, Math.ceil(moveDist / COLLISION_SUBSTEP_DISTANCE));
    const stepX = dx / steps;
    const stepY = dy / steps;

    let curX = this.x;
    let curY = this.y;

    for (let i = 0; i < steps; i++) {
      curX += stepX;
      curY += stepY;

      // Ra khỏi biên bản đồ rơi vực sâu
      if (curX < -50 || curX > MAP_WIDTH + 50 || curY > MAP_HEIGHT + 50) {
        this.isActive = false;
        onHit({ x: curX, y: curY }, null);
        return;
      }

      // Va chạm với Địa hình
      if (terrain.isSolid(curX, curY)) {
        this.isActive = false;
        this.x = curX;
        this.y = curY;
        onHit({ x: curX, y: curY }, null);
        return;
      }

      // Va chạm với Hitbox Nhân vật
      for (const char of characters) {
        if (!char.isAlive || char.id === this.ownerId) continue;
        const distSq = (curX - char.x) ** 2 + (curY - char.y) ** 2;
        const totalR = this.radius + char.radius;
        if (distSq <= totalR * totalR) {
          this.isActive = false;
          this.x = curX;
          this.y = curY;
          onHit({ x: curX, y: curY }, char);
          return;
        }
      }
    }

    // Hoàn tất frame nếu không va chạm
    this.x = nextPos.x;
    this.y = nextPos.y;
    this.vx = nextVel.x;
    this.vy = nextVel.y;

    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 50) {
      this.trail.shift();
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (!this.isActive) return;

    ctx.save();

    // 1. Vẽ vệt khói đạn
    if (this.trail.length > 1) {
      for (let i = 0; i < this.trail.length - 1; i++) {
        const p1 = this.trail[i];
        const p2 = this.trail[i + 1];
        const alpha = (i / this.trail.length) * 0.45;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.strokeStyle = this.type === 'freeze' ? `rgba(56, 189, 248, ${alpha})` : `rgba(226, 232, 240, ${alpha})`;
        ctx.lineWidth = 2 + (i / this.trail.length) * 3;
        ctx.stroke();
      }
    }

    // 2. Vẽ hình ảnh viên đạn theo loại
    if (this.type === 'airplane') {
      // Máy bay giấy hình tam giác Origami
      const angle = Math.atan2(this.vy, this.vx);
      ctx.translate(this.x, this.y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-8, -6);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-8, 6);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else if (this.type === 'pow') {
      // Đạn POW bốc lửa to lớn
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#ef4444';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#facc15';
      ctx.stroke();

      // Vòng hào quang năng lượng
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + 5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (this.type === 'freeze') {
      // Cầu băng xanh lấp lánh
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      // Đạn vũ khí thường
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fillStyle = this.color;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.restore();
  }
}
