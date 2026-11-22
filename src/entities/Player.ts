import { PlayerState, PlayerFacing, Vector2D } from '../types/game';
import {
  PLAYER_RADIUS,
  MIN_AIM_ANGLE,
  MAX_AIM_ANGLE,
  PLAYER_MOVE_SPEED,
  MOVE_STAMINA_COST_PER_SEC
} from '../physics/constants';
import { Terrain } from '../terrain/Terrain';

export class Player implements PlayerState {
  public id: string;
  public name: string;
  public team: 1 | 2;
  public color: string;
  public x: number;
  public y: number;
  public radius: number = PLAYER_RADIUS;
  public facing: PlayerFacing;
  public angle: number = 45; // Góc bắn mặc định 45 độ
  public power: number = 0;
  public hp: number = 1000;
  public maxHp: number = 1000;
  public stamina: number = 100;
  public maxStamina: number = 100;
  public delay: number = 0;
  public isAlive: boolean = true;
  public isGrounded: boolean = true;

  constructor(
    id: string,
    name: string,
    team: 1 | 2,
    color: string,
    initialX: number,
    terrain: Terrain
  ) {
    this.id = id;
    this.name = name;
    this.team = team;
    this.color = color;
    this.facing = team === 1 ? 'right' : 'left';
    this.x = initialX;
    this.y = terrain.getSurfaceY(initialX, 0) - this.radius;
  }

  public resetTurn(): void {
    this.stamina = this.maxStamina;
    this.power = 0;
  }

  public adjustAngle(delta: number): void {
    this.angle = Math.max(MIN_AIM_ANGLE, Math.min(MAX_AIM_ANGLE, this.angle + delta));
  }

  public setPower(power: number): void {
    this.power = Math.max(0, Math.min(100, power));
  }

  public move(direction: -1 | 1, dt: number, terrain: Terrain): void {
    if (this.stamina <= 0 || !this.isAlive) return;

    this.facing = direction === 1 ? 'right' : 'left';
    const moveDist = PLAYER_MOVE_SPEED * dt;
    const targetX = this.x + direction * moveDist;

    // Giới hạn trong màn hình
    if (targetX < this.radius || targetX > 1200 - this.radius) return;

    // Tìm độ cao mặt đất tại vị trí mới
    const surfaceY = terrain.getSurfaceY(targetX, Math.max(0, this.y - 25));
    const deltaY = surfaceY - (this.y + this.radius);

    // Dốc quá cao không thể leo (vượt quá 20px mỗi bước di chuyển)
    if (deltaY < -18) {
      return;
    }

    this.x = targetX;
    this.y = surfaceY - this.radius;
    this.stamina = Math.max(0, this.stamina - MOVE_STAMINA_COST_PER_SEC * dt);
  }

  public updateFalling(terrain: Terrain, dt: number): void {
    if (!this.isAlive) return;

    const surfaceY = terrain.getSurfaceY(this.x, Math.max(0, this.y - 10));
    const targetY = surfaceY - this.radius;

    if (this.y < targetY) {
      this.isGrounded = false;
      this.y += 350 * dt; // Rơi tự do xuống khi đất bị đào hố
      if (this.y >= targetY) {
        this.y = targetY;
        this.isGrounded = true;
      }
    } else {
      this.isGrounded = true;
    }

    // Nếu rơi xuống mép dưới màn hình thì chết (lọt hố tử thần)
    if (this.y > 690) {
      this.takeDamage(this.maxHp);
    }
  }

  public takeDamage(amount: number): void {
    this.hp = Math.max(0, this.hp - amount);
    if (this.hp <= 0) {
      this.isAlive = false;
    }
  }

  public getBarrelPosition(): Vector2D {
    const angleRad = (this.angle * Math.PI) / 180;
    const dir = this.facing === 'right' ? 1 : -1;
    const barrelLength = this.radius + 10;

    return {
      x: this.x + Math.cos(angleRad) * barrelLength * dir,
      y: this.y - Math.sin(angleRad) * barrelLength
    };
  }

  public render(ctx: CanvasRenderingContext2D, isCurrentTurn: boolean): void {
    if (!this.isAlive) return;

    ctx.save();

    // 1. Vẽ thân người chơi (phong cách nhân vật hoạt hình Gunny chibi)
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // Mắt nhân vật nhìn theo hướng mặt
    const eyeOffsetX = this.facing === 'right' ? 5 : -5;
    ctx.beginPath();
    ctx.arc(this.x + eyeOffsetX, this.y - 3, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(this.x + eyeOffsetX + (this.facing === 'right' ? 1 : -1), this.y - 3, 2, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();

    // 2. Nòng súng / Hướng bắn
    const barrel = this.getBarrelPosition();
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(barrel.x, barrel.y);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#334155';
    ctx.stroke();

    // Đầu nòng súng
    ctx.beginPath();
    ctx.arc(barrel.x, barrel.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#f59e0b';
    ctx.fill();

    // 3. Thanh máu (HP bar) trên đầu nhân vật
    const hpBarWidth = 46;
    const hpBarHeight = 6;
    const hpBarX = this.x - hpBarWidth / 2;
    const hpBarY = this.y - this.radius - 18;

    // Nền thanh máu
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.fillRect(hpBarX - 1, hpBarY - 1, hpBarWidth + 2, hpBarHeight + 2);

    // Máu hiện tại
    const hpRatio = this.hp / this.maxHp;
    ctx.fillStyle = hpRatio > 0.5 ? '#22c55e' : hpRatio > 0.25 ? '#eab308' : '#ef4444';
    ctx.fillRect(hpBarX, hpBarY, hpBarWidth * hpRatio, hpBarHeight);

    // Tên người chơi
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 4;
    ctx.fillText(`${this.name} (${Math.ceil(this.hp)})`, this.x, hpBarY - 4);
    ctx.shadowBlur = 0;

    // 4. Mũi tên chỉ người chơi đang đến lượt
    if (isCurrentTurn) {
      const arrowY = hpBarY - 18 + Math.sin(Date.now() / 150) * 4;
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
    }

    ctx.restore();
  }
}
