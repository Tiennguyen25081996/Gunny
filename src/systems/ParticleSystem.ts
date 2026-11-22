import { DamageNumber } from '../types/game';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

/**
 * Quản lý các hiệu ứng hạt:
 * - Vụ nổ lửa và đất vụn văng tung tóe khi nổ hố.
 * - Hạt băng tuyết rơi khi đóng băng.
 * - Chữ số sát thương và thông báo bay lên (Floating Damage Numbers).
 */
export class ParticleSystem {
  private particles: Particle[] = [];
  private damageNumbers: DamageNumber[] = [];

  public createExplosion(x: number, y: number, radius: number): void {
    const count = Math.min(80, Math.floor(radius * 1.4));
    const colors = ['#f97316', '#ef4444', '#facc15', '#78350f', '#451a03', '#cbd5e1'];

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * (radius * 6);
      const life = 0.4 + Math.random() * 0.55;

      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        radius: 2 + Math.random() * 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1,
        life,
        maxLife: life
      });
    }
  }

  public createFreezeEffect(x: number, y: number): void {
    for (let i = 0; i < 35; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 20 + Math.random() * 80;
      const life = 0.5 + Math.random() * 0.6;

      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        radius: 2 + Math.random() * 3,
        color: '#bae6fd',
        alpha: 1,
        life,
        maxLife: life
      });
    }
  }

  public addDamageNumber(
    x: number,
    y: number,
    text: string,
    color: string = '#ef4444',
    isLarge: boolean = false
  ): void {
    this.damageNumbers.push({
      id: `dmg_${Date.now()}_${Math.random()}`,
      x,
      y: y - 25,
      text,
      color,
      alpha: 1,
      scale: isLarge ? 1.4 : 1.0,
      life: 1.2,
      maxLife: 1.2
    });
  }

  public update(dt: number): void {
    // 1. Cập nhật hạt vật lý
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 360 * dt; // Trọng lực
      p.life -= dt;
      p.alpha = Math.max(0, p.life / p.maxLife);

      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    // 2. Cập nhật chữ số sát thương bay lên
    for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
      const d = this.damageNumbers[i];
      d.y -= 45 * dt; // Bay lên trên
      d.life -= dt;
      d.alpha = Math.max(0, d.life / d.maxLife);

      if (d.life <= 0) {
        this.damageNumbers.splice(i, 1);
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    // Vẽ hạt
    for (const p of this.particles) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.alpha;
      ctx.fill();
      ctx.restore();
    }

    // Vẽ chữ số sát thương nổi chuẩn Flash Gunny (Chữ đậm viền đen sắc nét #2B180A)
    for (const d of this.damageNumbers) {
      ctx.save();
      const fontSize = Math.round(22 * d.scale);
      ctx.font = `bold ${fontSize}px Impact, "Arial Black", sans-serif`;
      ctx.globalAlpha = d.alpha;
      ctx.textAlign = 'center';

      // Viền đen dày sắc nét
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 4.5 * d.scale;
      ctx.strokeText(d.text, d.x, d.y);

      // Ruột chữ
      ctx.fillStyle = d.color;
      ctx.fillText(d.text, d.x, d.y);
      ctx.restore();
    }
  }

  public clear(): void {
    this.particles = [];
    this.damageNumbers = [];
  }
}
