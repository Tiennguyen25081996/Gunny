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
    // 1. Vẽ hạt nổ vật lý
    for (const p of this.particles) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.alpha;
      ctx.fill();
      ctx.restore();
    }

    // 2. Vẽ chữ số sát thương và Pop-up Comic Blast chuẩn Flash Gunny (DDTank)
    for (const d of this.damageNumbers) {
      ctx.save();
      ctx.globalAlpha = d.alpha;

      // Hiệu ứng Elastic Pop-in (Nảy văng mạnh khi vừa xuất hiện)
      const timeSpent = d.maxLife - d.life;
      let animScale = d.scale;
      if (timeSpent < 0.2) {
        // Nảy từ 0.5 lên 1.4 rồi dịu lại 1.0
        const progress = timeSpent / 0.2;
        animScale = d.scale * (0.6 + Math.sin(progress * Math.PI * 0.7) * 0.7);
      }

      // COMIC STARBURST: Vẽ ngôi sao bùng nổ kiểu truyện tranh phía sau nếu là đòn đánh mạnh
      const isCriticalOrPow = d.scale > 1.2 || d.text.includes('CRITICAL') || d.text.includes('POW');
      if (isCriticalOrPow) {
        const starPoints = 14;
        const outerR = 34 * animScale;
        const innerR = 18 * animScale;

        ctx.save();
        ctx.translate(d.x, d.y - 6);

        // Gradient lửa nổ 3D
        const starGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, outerR);
        starGrad.addColorStop(0, '#FEF08A');
        starGrad.addColorStop(0.4, '#F97316');
        starGrad.addColorStop(1, '#DC2626');
        ctx.fillStyle = starGrad;

        ctx.beginPath();
        for (let i = 0; i < starPoints * 2; i++) {
          const r = i % 2 === 0 ? outerR : innerR;
          const angle = (i * Math.PI) / starPoints;
          const sx = Math.cos(angle) * r;
          const sy = Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#2B180A';
        ctx.lineWidth = 2.5 * animScale;
        ctx.stroke();
        ctx.restore();
      }

      const fontSize = Math.round(22 * animScale);
      ctx.font = `bold ${fontSize}px Impact, "Arial Black", sans-serif`;
      ctx.textAlign = 'center';

      // Viền đen đậm sắc nét chuẩn Flash DDTank
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 5 * animScale;
      ctx.strokeText(d.text, d.x, d.y);

      // Ruột chữ 3D (Đổ màu gradient vàng/đỏ cho Critical/Pow)
      if (isCriticalOrPow) {
        const textGrad = ctx.createLinearGradient(d.x, d.y - fontSize, d.x, d.y);
        textGrad.addColorStop(0, '#FFFFFF');
        textGrad.addColorStop(0.3, '#FEF08A');
        textGrad.addColorStop(0.8, '#FACC15');
        textGrad.addColorStop(1, '#F97316');
        ctx.fillStyle = textGrad;
      } else {
        ctx.fillStyle = d.color;
      }
      ctx.fillText(d.text, d.x, d.y);

      ctx.restore();
    }
  }

  public clear(): void {
    this.particles = [];
    this.damageNumbers = [];
  }
}
