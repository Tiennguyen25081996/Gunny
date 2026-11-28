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
  public spinAngle: number = 0;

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

    this.spinAngle += (this.vx >= 0 ? 14 : -14) * dt;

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

    // 1. Vẽ vệt khói / vệt lửa sao băng đạn POW
    if (this.trail.length > 1) {
      for (let i = 0; i < this.trail.length - 1; i++) {
        const p1 = this.trail[i];
        const p2 = this.trail[i + 1];
        const ratio = i / this.trail.length;
        const alpha = this.type === 'pow' ? ratio * 0.8 : ratio * 0.45;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        if (this.type === 'pow') {
          ctx.strokeStyle = i % 2 === 0 ? `rgba(249, 115, 22, ${alpha})` : `rgba(254, 240, 138, ${alpha})`;
          ctx.lineWidth = 4 + ratio * 7;
        } else {
          ctx.strokeStyle = this.type === 'freeze' ? `rgba(56, 189, 248, ${alpha})` : `rgba(226, 232, 240, ${alpha})`;
          ctx.lineWidth = 2 + ratio * 3;
        }
        ctx.stroke();
      }
    }

    // 2. Vẽ hình ảnh viên đạn xoay 3D theo từng vũ khí kinh điển
    ctx.save();
    ctx.translate(this.x, this.y);

    // Nếu là Đạn POW: Phóng to đạn & bọc quanh ngọn lửa rực sáng
    if (this.type === 'pow') {
      const flamePulse = Math.sin(Date.now() / 55) * 4;
      const powAura = ctx.createRadialGradient(0, 0, 2, 0, 0, this.radius + 14 + flamePulse);
      powAura.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
      powAura.addColorStop(0.5, 'rgba(239, 68, 68, 0.55)');
      powAura.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = powAura;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 14 + flamePulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.scale(1.55, 1.55);
    }

    if (this.type === 'airplane') {
      // Máy bay giấy hình tam giác Origami
      const angle = Math.atan2(this.vy, this.vx);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-10, -7);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-10, 7);
      ctx.closePath();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Nếp gấp sống lưng máy bay
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-5, 0);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else if (this.type === 'freeze') {
      // Đạn Băng: Khối băng tinh thể xoay
      ctx.rotate(this.spinAngle);
      ctx.beginPath();
      ctx.roundRect(-8, -8, 16, 16, 3);
      ctx.fillStyle = '#38BDF8';
      ctx.fill();
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Dấu bông tuyết
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -6); ctx.lineTo(0, 6);
      ctx.moveTo(-6, 0); ctx.lineTo(6, 0);
      ctx.stroke();
    } else if (this.weaponId === 'brick') {
      // 1. LU GẠCH: Viên gạch đất nung đỏ 3 lỗ xoay tròn
      ctx.rotate(this.spinAngle);
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.roundRect(-10, -6, 20, 12, 2);
      ctx.fill();
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // 3 lỗ tròn trên viên gạch
      ctx.fillStyle = '#451A03';
      ctx.beginPath();
      ctx.arc(-5, 0, 2, 0, Math.PI * 2);
      ctx.arc(0, 0, 2, 0, Math.PI * 2);
      ctx.arc(5, 0, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.weaponId === 'fridge') {
      // 2. TỦ LẠNH: Chiếc tủ lạnh mini cổ điển có tay nắm cửa xoay trong không trung
      ctx.rotate(this.spinAngle);
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath();
      ctx.roundRect(-7, -11, 14, 22, 3);
      ctx.fill();
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Rãnh ngăn tủ lạnh
      ctx.beginPath();
      ctx.moveTo(-7, -2);
      ctx.lineTo(7, -2);
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Tay nắm cửa
      ctx.fillStyle = '#64748B';
      ctx.fillRect(4, -8, 2, 4);
      ctx.fillRect(4, 2, 2, 4);
    } else if (this.weaponId === 'bazooka') {
      // 3. LỰU ĐẠN / BAZOOKA: Quả bom tròn hải tặc kèm kíp nổ có tia lửa
      ctx.rotate(this.spinAngle);
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#1E293B';
      ctx.fill();
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Vệt sáng bóng kính trên quả bom
      ctx.beginPath();
      ctx.arc(-3, -3, 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.fill();

      // Ngòi nổ & tia lửa
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-2, -12, 4, 3);
      ctx.beginPath();
      ctx.arc(0, -14, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#EF4444';
      ctx.fill();
    } else if (this.weaponId === 'thunder') {
      // 4. SẤM SÉT: Quả cầu năng lượng điện trường plasma
      ctx.rotate(this.spinAngle);
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#FEF08A';
      ctx.fill();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Tia chớp điện bao quanh
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-12, 0); ctx.lineTo(-6, -4); ctx.lineTo(0, -12); ctx.lineTo(6, -4); ctx.lineTo(12, 0);
      ctx.stroke();
    } else if (this.weaponId === 'boomerang') {
      // 5. BOOMERANG: Cung boomerang thổ dân cong vút xoay tít mù
      ctx.rotate(this.spinAngle * 1.5);
      ctx.beginPath();
      ctx.moveTo(-11, 8);
      ctx.quadraticCurveTo(0, -10, 11, 8);
      ctx.lineTo(8, 6);
      ctx.quadraticCurveTo(0, -6, -8, 6);
      ctx.closePath();
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Vạch thổ dân đỏ
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, 0); ctx.lineTo(-2, 3);
      ctx.moveTo(4, 0); ctx.lineTo(2, 3);
      ctx.stroke();
    } else {
      // Mặc định
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fillStyle = this.color;
      ctx.fill();
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.restore();
    ctx.restore();
  }
}
