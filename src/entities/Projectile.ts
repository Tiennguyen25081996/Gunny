import { ProjectileState, Vector2D, Wind } from '../types/game';
import { stepPhysics } from '../physics/trajectory';

export class Projectile implements ProjectileState {
  public id: string;
  public ownerId: string;
  public x: number;
  public y: number;
  public vx: number;
  public vy: number;
  public radius: number;
  public craterRadius: number;
  public damage: number;
  public color: string;
  public trail: Vector2D[] = [];
  public isActive: boolean = true;

  constructor(
    ownerId: string,
    startPos: Vector2D,
    initialVel: Vector2D,
    radius: number,
    craterRadius: number,
    damage: number,
    color: string
  ) {
    this.id = `proj_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    this.ownerId = ownerId;
    this.x = startPos.x;
    this.y = startPos.y;
    this.vx = initialVel.x;
    this.vy = initialVel.y;
    this.radius = radius;
    this.craterRadius = craterRadius;
    this.damage = damage;
    this.color = color;
    this.trail.push({ x: this.x, y: this.y });
  }

  public update(wind: Wind, dt: number): void {
    if (!this.isActive) return;

    const { pos, vel } = stepPhysics({ x: this.x, y: this.y }, { x: this.vx, y: this.vy }, wind, dt);
    this.x = pos.x;
    this.y = pos.y;
    this.vx = vel.x;
    this.vy = vel.y;

    // Lưu vết đường đạn (tối đa 40 điểm khói)
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 40) {
      this.trail.shift();
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (!this.isActive) return;

    ctx.save();

    // Vẽ vệt khói đạn
    if (this.trail.length > 1) {
      for (let i = 0; i < this.trail.length - 1; i++) {
        const p1 = this.trail[i];
        const p2 = this.trail[i + 1];
        const alpha = (i / this.trail.length) * 0.45;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.strokeStyle = `rgba(226, 232, 240, ${alpha})`;
        ctx.lineWidth = 2 + (i / this.trail.length) * 3;
        ctx.stroke();
      }
    }

    // Vẽ quả đạn pháo
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // Hiệu ứng ánh lửa sau đuôi đạn
    ctx.beginPath();
    ctx.arc(this.x - this.vx * 0.015, this.y - this.vy * 0.015, this.radius * 0.7, 0, Math.PI * 2);
    ctx.fillStyle = '#f97316';
    ctx.fill();

    ctx.restore();
  }
}
