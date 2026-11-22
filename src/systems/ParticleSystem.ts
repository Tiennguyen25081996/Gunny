import { ExplosionParticle } from '../types/game';

/**
 * Hệ thống hiệu ứng hạt (Hạt nổ, bụi đất văng khi đào hố, tia lửa).
 */
export class ParticleSystem {
  private particles: ExplosionParticle[] = [];

  public createExplosion(x: number, y: number, radius: number): void {
    const particleCount = Math.min(60, Math.floor(radius * 1.2));
    const colors = ['#f97316', '#ef4444', '#facc15', '#78350f', '#cbd5e1'];

    for (let i = 0; i < particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * (radius * 5);
      const life = 0.4 + Math.random() * 0.5;

      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 30, // Nổ hơi hướng lên trên
        radius: 2 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1,
        life,
        maxLife: life
      });
    }
  }

  public update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt; // Trọng lực kéo các mảnh vụn xuống
      p.life -= dt;
      p.alpha = Math.max(0, p.life / p.maxLife);

      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (this.particles.length === 0) return;

    ctx.save();
    for (const p of this.particles) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.alpha;
      ctx.fill();
    }
    ctx.restore();
  }

  public clear(): void {
    this.particles = [];
  }
}
