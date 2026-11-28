import { DamageNumber, WeaponId } from '../types/game';
import { GUNNY_FONT, GUNNY_NUM_FONT } from '../ui/GunnyTheme';

export type ParticleKind = 'smoke' | 'fire' | 'spark' | 'debris' | 'ice';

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
  kind?: ParticleKind;
  gravity?: number;
  drag?: number;
  rotation?: number;
  vr?: number;
  growRate?: number;
  outline?: string;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  innerColor: string;
  lineWidth: number;
  life: number;
  maxLife: number;
}

export interface ExplosionFlash {
  x: number;
  y: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface LightningBolt {
  points: { x: number; y: number }[];
  color: string;
  life: number;
  maxLife: number;
}

export interface ExplosionOptions {
  weaponId?: WeaponId;
  isPow?: boolean;
  isCrit?: boolean;
}

/**
 * Quản lý toàn bộ hiệu ứng hạt & VFX nổ đạn chuẩn Flash Gunny (DDTank):
 * - Chớp sáng tâm nổ (Impact Flash) & Screen Flash nhẹ khi nổ POW/Crit.
 * - Sóng xung kích lan tỏa (Shockwave Rings).
 * - Quả cầu lửa nhiều tầng & khói cartoon viền đậm (#2B180A).
 * - Tia lửa tốc độ cao (Sparks), mảnh đất đá vỡ xoay tròn (Debris) & tia sét (Lightning).
 * - Hạt băng tuyết tinh thể khi đóng băng & vòng dịch chuyển máy bay.
 * - Chữ số sát thương tự động xếp tầng chống chồng chữ + Comic Starburst.
 */
export class ParticleSystem {
  private particles: Particle[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private flashes: ExplosionFlash[] = [];
  private bolts: LightningBolt[] = [];
  private damageNumbers: DamageNumber[] = [];
  private screenFlashAlpha: number = 0;
  private screenFlashColor: string = '#FEF08A';

  public createExplosion(
    x: number,
    y: number,
    radius: number,
    options: ExplosionOptions = {}
  ): void {
    const r = Math.max(16, radius);
    const isPow = Boolean(options.isPow);
    const isCrit = Boolean(options.isCrit);
    const weaponId = options.weaponId;

    // 1. Impact Flash & Screen Flash
    const flashRadius = r * (isPow ? 1.85 : 1.35);
    let flashColor = '#FEF08A';
    if (weaponId === 'thunder') flashColor = '#BAE6FD';
    else if (weaponId === 'fridge') flashColor = '#E0F2FE';
    else if (isPow) flashColor = '#FDE047';

    this.flashes.push({
      x,
      y,
      maxRadius: flashRadius,
      color: flashColor,
      life: isPow ? 0.24 : 0.16,
      maxLife: isPow ? 0.24 : 0.16
    });

    if (isPow) {
      this.screenFlashAlpha = Math.max(this.screenFlashAlpha, 0.26);
      this.screenFlashColor = '#FEF08A';
    } else if (isCrit || r >= 52) {
      this.screenFlashAlpha = Math.max(this.screenFlashAlpha, 0.12);
      this.screenFlashColor = weaponId === 'thunder' ? '#E0F2FE' : '#FDE68A';
    }

    // 2. Sóng xung kích lan tỏa (Shockwave Ring)
    const ringColor = weaponId === 'thunder' ? '#38BDF8' : weaponId === 'fridge' ? '#7DD3FC' : '#F97316';
    const ringInner = weaponId === 'thunder' || weaponId === 'fridge' ? '#FFFFFF' : '#FEF08A';
    this.shockwaves.push({
      x,
      y,
      radius: r * 0.22,
      maxRadius: r * (isPow ? 2.1 : 1.65),
      color: ringColor,
      innerColor: ringInner,
      lineWidth: isPow ? 7 : 4.5,
      life: isPow ? 0.42 : 0.3,
      maxLife: isPow ? 0.42 : 0.3
    });

    if (isPow) {
      this.shockwaves.push({
        x,
        y,
        radius: r * 0.1,
        maxRadius: r * 1.45,
        color: '#EF4444',
        innerColor: '#FFFFFF',
        lineWidth: 5,
        life: 0.32,
        maxLife: 0.32
      });
    }

    // 3. Quả cầu lửa Cartoon (Fireballs) + Khói bốc lên
    const fireCount = Math.min(26, Math.max(10, Math.floor(r * 0.35))) + (isPow ? 10 : 0);
    const fireColors =
      weaponId === 'fridge'
        ? ['#E0F2FE', '#7DD3FC', '#38BDF8']
        : weaponId === 'thunder'
          ? ['#FEF9C3', '#38BDF8', '#FACC15']
          : ['#FEF08A', '#FACC15', '#F97316', '#EF4444'];

    for (let i = 0; i < fireCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.random() * r * 0.45;
      const speed = 25 + Math.random() * (r * 2.2);
      const life = 0.28 + Math.random() * 0.28;
      this.particles.push({
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed - 35,
        radius: 6 + Math.random() * (r * 0.22),
        color: fireColors[Math.floor(Math.random() * fireColors.length)],
        alpha: 0.95,
        life,
        maxLife: life,
        kind: 'fire',
        gravity: -55, // Lửa bốc nhẹ lên
        drag: 0.92,
        growRate: 18,
        outline: '#2B180A'
      });
    }

    // Khói xám nâu cuộn lên trên
    const smokeCount = Math.min(18, Math.max(8, Math.floor(r * 0.25)));
    for (let i = 0; i < smokeCount; i++) {
      const ang = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
      const speed = 20 + Math.random() * (r * 1.4);
      const life = 0.55 + Math.random() * 0.45;
      this.particles.push({
        x: x + (Math.random() - 0.5) * r * 0.6,
        y: y + (Math.random() - 0.5) * r * 0.35,
        vx: Math.cos(ang) * speed * 0.6,
        vy: Math.sin(ang) * speed - 20,
        radius: 7 + Math.random() * (r * 0.24),
        color: i % 2 === 0 ? '#64748B' : '#475569',
        alpha: 0.72,
        life,
        maxLife: life,
        kind: 'smoke',
        gravity: -40,
        drag: 0.95,
        growRate: 14,
        outline: '#1E293B'
      });
    }

    // 4. Tia lửa văng tốc độ cao (Sparks)
    const sparkCount = Math.min(36, Math.max(14, Math.floor(r * 0.5))) + (isPow ? 14 : 0);
    for (let i = 0; i < sparkCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const speed = 110 + Math.random() * (r * 6.5);
      const life = 0.26 + Math.random() * 0.35;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed - 60,
        radius: 2 + Math.random() * 2.2,
        color: i % 3 === 0 ? '#FFFFFF' : '#FEF08A',
        alpha: 1,
        life,
        maxLife: life,
        kind: 'spark',
        gravity: 340,
        drag: 0.96
      });
    }

    // 5. Mảnh đất đá / gạch / băng văng xoay tròn (Debris Chunks)
    const debrisCount = Math.min(24, Math.max(8, Math.floor(r * 0.35)));
    let debrisColors = ['#78350F', '#92400E', '#451A03', '#64748B'];
    if (weaponId === 'brick') {
      debrisColors = ['#DC2626', '#B91C1C', '#9A3412', '#78350F'];
    } else if (weaponId === 'fridge') {
      debrisColors = ['#E0F2FE', '#BAE6FD', '#38BDF8', '#78350F'];
    }

    for (let i = 0; i < debrisCount; i++) {
      // Ưu tiên bắn văng lên nửa trên để trông như hất tung đất
      const ang = -Math.PI * (0.08 + Math.random() * 0.84);
      const speed = 90 + Math.random() * (r * 4.8);
      const life = 0.45 + Math.random() * 0.45;
      this.particles.push({
        x: x + (Math.random() - 0.5) * r * 0.4,
        y: y + (Math.random() - 0.5) * r * 0.2,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed - 40,
        radius: 3 + Math.random() * 4.5,
        color: debrisColors[Math.floor(Math.random() * debrisColors.length)],
        alpha: 1,
        life,
        maxLife: life,
        kind: 'debris',
        gravity: 480,
        drag: 0.99,
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 16,
        outline: '#2B180A'
      });
    }

    // 6. Tia sét điện trường cho Sấm Sét hoặc POW
    if (weaponId === 'thunder' || isPow) {
      const boltCount = isPow ? 6 : 4;
      for (let b = 0; b < boltCount; b++) {
        const baseAng = (b / boltCount) * Math.PI * 2 + Math.random() * 0.5;
        const pts: { x: number; y: number }[] = [{ x, y }];
        const segs = 4;
        for (let s = 1; s <= segs; s++) {
          const dist = (s / segs) * r * (isPow ? 1.85 : 1.45);
          const jitter = (Math.random() - 0.5) * 18;
          pts.push({
            x: x + Math.cos(baseAng) * dist + Math.cos(baseAng + Math.PI / 2) * jitter,
            y: y + Math.sin(baseAng) * dist + Math.sin(baseAng + Math.PI / 2) * jitter
          });
        }
        this.bolts.push({
          points: pts,
          color: weaponId === 'thunder' ? '#7DD3FC' : '#FEF08A',
          life: 0.22,
          maxLife: 0.22
        });
      }
    }
  }

  public createFreezeEffect(x: number, y: number): void {
    this.flashes.push({
      x,
      y,
      maxRadius: 56,
      color: '#BAE6FD',
      life: 0.2,
      maxLife: 0.2
    });

    this.shockwaves.push({
      x,
      y,
      radius: 12,
      maxRadius: 72,
      color: '#38BDF8',
      innerColor: '#FFFFFF',
      lineWidth: 5,
      life: 0.35,
      maxLife: 0.35
    });

    for (let i = 0; i < 36; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 35 + Math.random() * 130;
      const life = 0.45 + Math.random() * 0.55;

      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35,
        radius: 3 + Math.random() * 4,
        color: i % 2 === 0 ? '#E0F2FE' : '#38BDF8',
        alpha: 1,
        life,
        maxLife: life,
        kind: 'ice',
        gravity: 220,
        rotation: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 10,
        outline: '#0369A1'
      });
    }
  }

  public createTeleportEffect(x: number, y: number): void {
    this.shockwaves.push({
      x,
      y,
      radius: 8,
      maxRadius: 52,
      color: '#38BDF8',
      innerColor: '#FFFFFF',
      lineWidth: 4,
      life: 0.3,
      maxLife: 0.3
    });

    for (let i = 0; i < 20; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 30 + Math.random() * 90;
      const life = 0.35 + Math.random() * 0.3;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        radius: 2 + Math.random() * 2.5,
        color: i % 2 === 0 ? '#FFFFFF' : '#7DD3FC',
        alpha: 1,
        life,
        maxLife: life,
        kind: 'spark',
        gravity: -40,
        drag: 0.94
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
    // Chống đè chữ nếu nhiều pop-up xuất hiện gần nhau cùng lúc
    let spawnY = y - 25;
    for (const existing of this.damageNumbers) {
      if (Math.abs(existing.x - x) < 48 && Math.abs(existing.y - spawnY) < 26) {
        spawnY = existing.y - 26;
      }
    }

    this.damageNumbers.push({
      id: `dmg_${Date.now()}_${Math.random()}`,
      x,
      y: spawnY,
      text,
      color,
      alpha: 1,
      scale: isLarge ? 1.35 : 1.0,
      life: 1.25,
      maxLife: 1.25
    });
  }

  public getActiveParticleCount(): number {
    return this.particles.length + this.shockwaves.length + this.flashes.length + this.bolts.length;
  }

  public getDamageNumbers(): readonly DamageNumber[] {
    return this.damageNumbers;
  }

  public update(dt: number): void {
    // 0. Giảm dần Screen Flash
    if (this.screenFlashAlpha > 0) {
      this.screenFlashAlpha = Math.max(0, this.screenFlashAlpha - dt * 1.4);
    }

    // 1. Cập nhật Flashes
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.life -= dt;
      if (f.life <= 0) this.flashes.splice(i, 1);
    }

    // 2. Cập nhật Shockwave Rings
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const progress = 1 - Math.max(0, sw.life / sw.maxLife);
      const eased = 1 - Math.pow(1 - progress, 2);
      sw.radius = sw.maxRadius * (0.2 + 0.8 * eased);
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }

    // 3. Cập nhật Lightning Bolts
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life -= dt;
      if (this.bolts[i].life <= 0) this.bolts.splice(i, 1);
    }

    // 4. Cập nhật hạt vật lý
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      const drag = p.drag ?? 0.98;
      p.vx *= Math.pow(drag, dt * 60);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.gravity ?? 360) * dt;
      if (p.rotation !== undefined && p.vr !== undefined) {
        p.rotation += p.vr * dt;
      }
      if (p.growRate) {
        p.radius += p.growRate * dt;
      }
      p.life -= dt;
      p.alpha = Math.max(0, p.life / p.maxLife);

      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    // 5. Cập nhật chữ số sát thương bay lên
    for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
      const d = this.damageNumbers[i];
      d.y -= 42 * dt;
      d.life -= dt;
      d.alpha = Math.max(0, d.life / d.maxLife);

      if (d.life <= 0) {
        this.damageNumbers.splice(i, 1);
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    // 1. Vẽ Hạt Khói & Mảnh Đất Đá trước, sau đó Quả Cầu Lửa & Tia Lửa
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.alpha;

      if (p.kind === 'spark') {
        // Vẽ tia lửa kéo dài theo hướng bay
        const tailX = p.x - p.vx * 0.032;
        const tailY = p.y - p.vy * 0.032;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.radius;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      } else if (p.kind === 'debris' || p.kind === 'ice') {
        // Mảnh vỡ đa giác xoay tròn có viền cartoon
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation ?? 0);
        const s = p.radius;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        if (p.kind === 'ice') {
          ctx.moveTo(0, -s * 1.2);
          ctx.lineTo(s * 0.9, 0);
          ctx.lineTo(0, s * 1.2);
          ctx.lineTo(-s * 0.9, 0);
        } else {
          ctx.moveTo(-s, -s * 0.6);
          ctx.lineTo(s * 0.8, -s);
          ctx.lineTo(s, s * 0.7);
          ctx.lineTo(-s * 0.5, s);
        }
        ctx.closePath();
        ctx.fill();
        if (p.outline) {
          ctx.strokeStyle = p.outline;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      } else {
        // Fireball & Smoke puff cartoon Gunny
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
        if (p.outline && p.alpha > 0.25) {
          ctx.strokeStyle = p.outline;
          ctx.lineWidth = p.kind === 'fire' ? 1.6 : 1.2;
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    // 2. Vẽ Shockwave Rings
    for (const sw of this.shockwaves) {
      const ratio = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = ratio * 0.88;

      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(1.5, sw.lineWidth * ratio);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius * 0.92, 0, Math.PI * 2);
      ctx.strokeStyle = sw.innerColor;
      ctx.lineWidth = Math.max(1, sw.lineWidth * 0.45 * ratio);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Vẽ Tia Sét (Lightning Bolts)
    for (const b of this.bolts) {
      const ratio = Math.max(0, b.life / b.maxLife);
      ctx.save();
      ctx.globalAlpha = ratio;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      b.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();

      ctx.strokeStyle = b.color;
      ctx.lineWidth = 6;
      ctx.globalAlpha = ratio * 0.55;
      ctx.stroke();
      ctx.restore();
    }

    // 4. Vẽ Quầng Chớp Tâm Nổ (Impact Flash)
    for (const f of this.flashes) {
      const ratio = Math.max(0, f.life / f.maxLife);
      const r = f.maxRadius * (0.45 + 0.55 * (1 - ratio));
      ctx.save();
      ctx.globalAlpha = ratio;
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.35, f.color);
      g.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Vẽ Chữ Số Sát Thương & Comic Starburst chuẩn Flash Gunny
    for (const d of this.damageNumbers) {
      ctx.save();
      ctx.globalAlpha = d.alpha;

      const timeSpent = d.maxLife - d.life;
      let animScale = d.scale;
      if (timeSpent < 0.2) {
        const progress = timeSpent / 0.2;
        animScale = d.scale * (0.65 + Math.sin(progress * Math.PI * 0.72) * 0.65);
      }

      const isCriticalOrPow = d.scale > 1.2 || d.text.includes('CRITICAL') || d.text.includes('POW');
      if (isCriticalOrPow) {
        const starPoints = 14;
        const outerR = 34 * animScale;
        const innerR = 18 * animScale;

        ctx.save();
        ctx.translate(d.x, d.y - 6);

        const starGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, outerR);
        starGrad.addColorStop(0, '#FEF08A');
        starGrad.addColorStop(0.45, '#F97316');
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

      const isNumeric = /^[-+]?\d/.test(d.text);
      const fontSize = Math.round(21 * animScale);
      ctx.font = `800 ${fontSize}px ${isNumeric ? GUNNY_NUM_FONT : GUNNY_FONT}`;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;

      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 5 * animScale;
      ctx.strokeText(d.text, d.x, d.y);

      if (isCriticalOrPow) {
        const textGrad = ctx.createLinearGradient(d.x, d.y - fontSize, d.x, d.y);
        textGrad.addColorStop(0, '#FFFFFF');
        textGrad.addColorStop(0.35, '#FEF08A');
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

  public createMuzzleBlast(x: number, y: number, angleDeg: number, isPow: boolean): void {
    const rad = (-angleDeg * Math.PI) / 180;
    this.flashes.push({
      x,
      y,
      maxRadius: isPow ? 34 : 20,
      color: isPow ? '#FACC15' : '#FEF08A',
      life: 0.14,
      maxLife: 0.14
    });
    const count = isPow ? 16 : 9;
    for (let i = 0; i < count; i++) {
      const spread = rad + (Math.random() - 0.5) * 0.75;
      const speed = (isPow ? 140 : 85) + Math.random() * 110;
      const life = 0.22 + Math.random() * 0.18;
      this.particles.push({
        x,
        y,
        vx: Math.cos(spread) * speed,
        vy: Math.sin(spread) * speed,
        radius: isPow ? 3.8 : 2.4,
        color: i % 2 === 0 ? '#FEF08A' : '#F97316',
        alpha: 1,
        life,
        maxLife: life,
        kind: 'spark',
        gravity: 90,
        drag: 0.91
      });
    }
  }

  public createFootstepDust(x: number, y: number, facing: number): void {
    const life = 0.28 + Math.random() * 0.14;
    this.particles.push({
      x: x - facing * 8 + (Math.random() - 0.5) * 6,
      y: y - 2,
      vx: -facing * (18 + Math.random() * 24),
      vy: -12 - Math.random() * 18,
      radius: 3 + Math.random() * 2.5,
      color: 'rgba(214, 211, 209, 0.85)',
      alpha: 0.75,
      life,
      maxLife: life,
      kind: 'smoke',
      gravity: -8,
      drag: 0.94,
      growRate: 8
    });
  }

  public createChargeAuraSpark(x: number, y: number, isPow: boolean): void {
    const life = 0.35 + Math.random() * 0.2;
    this.particles.push({
      x: x + (Math.random() - 0.5) * 34,
      y: y + 12 + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * 18,
      vy: -50 - Math.random() * 55,
      radius: isPow ? 3.2 : 2.2,
      color: isPow ? '#F97316' : '#FDE047',
      alpha: 0.95,
      life,
      maxLife: life,
      kind: 'spark',
      gravity: -25,
      drag: 0.96
    });
  }

  public createHealEffect(x: number, y: number): void {
    this.shockwaves.push({
      x,
      y,
      radius: 10,
      maxRadius: 56,
      color: '#4ADE80',
      innerColor: '#BBF7D0',
      lineWidth: 3.5,
      life: 0.42,
      maxLife: 0.42
    });
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2;
      const life = 0.55 + Math.random() * 0.35;
      this.particles.push({
        x: x + Math.cos(ang) * (8 + Math.random() * 14),
        y: y + Math.sin(ang) * 8,
        vx: (Math.random() - 0.5) * 28,
        vy: -55 - Math.random() * 65,
        radius: 2.5 + Math.random() * 2.5,
        color: i % 2 === 0 ? '#4ADE80' : '#FEF08A',
        alpha: 1,
        life,
        maxLife: life,
        kind: 'spark',
        gravity: -35,
        drag: 0.96
      });
    }
  }

  public createWaterSplash(x: number, y: number): void {
    this.shockwaves.push({
      x,
      y,
      radius: 10,
      maxRadius: 68,
      color: '#38BDF8',
      innerColor: '#E0F2FE',
      lineWidth: 4,
      life: 0.38,
      maxLife: 0.38
    });
    for (let i = 0; i < 24; i++) {
      const spread = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
      const speed = 90 + Math.random() * 170;
      const life = 0.45 + Math.random() * 0.35;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 20,
        y,
        vx: Math.cos(spread) * speed,
        vy: Math.sin(spread) * speed,
        radius: 3 + Math.random() * 3.5,
        color: i % 3 === 0 ? '#FFFFFF' : '#7DD3FC',
        alpha: 0.95,
        life,
        maxLife: life,
        kind: 'spark',
        gravity: 420,
        drag: 0.97,
        outline: '#0369A1'
      });
    }
  }

  public createProjectileTrail(x: number, y: number, weaponId: WeaponId, isPow: boolean): void {
    let color = '#FACC15';
    if (weaponId === 'thunder') color = '#7DD3FC';
    else if (weaponId === 'fridge') color = '#BAE6FD';
    else if (weaponId === 'brick') color = '#D6D3D1';
    else if (isPow) color = '#F97316';

    this.particles.push({
      x: x + (Math.random() - 0.5) * 4,
      y: y + (Math.random() - 0.5) * 4,
      vx: (Math.random() - 0.5) * 22,
      vy: (Math.random() - 0.5) * 22,
      radius: isPow ? 4.2 : 2.6,
      color,
      alpha: 0.85,
      life: isPow ? 0.28 : 0.18,
      maxLife: isPow ? 0.28 : 0.18,
      kind: 'spark',
      gravity: 0,
      drag: 0.92
    });
  }

  public renderWindParticles(
    ctx: CanvasRenderingContext2D,
    windSpeed: number,
    windDirection: number,
    cameraX: number,
    viewW: number,
    viewH: number,
    reducedMotion: boolean
  ): void {
    if (reducedMotion || windSpeed < 0.2) return;
    const count = Math.min(18, Math.max(4, Math.round(windSpeed * 3.5)));
    const t = Date.now() / 1000;
    const speedPx = (45 + windSpeed * 36) * windDirection;
    const streakLen = 14 + windSpeed * 6;

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const seedX = (i * 197) % viewW;
      const seedY = 65 + ((i * 113) % (viewH - 190));
      const rawX = (seedX + t * speedPx) % viewW;
      const sx = cameraX + (rawX < 0 ? rawX + viewW : rawX);
      const sy = seedY + Math.sin(t * 2.2 + i) * 7;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + streakLen * windDirection, sy + 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  public renderScreenFlash(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    if (this.screenFlashAlpha <= 0.005) return;
    ctx.save();
    ctx.globalAlpha = this.screenFlashAlpha;
    ctx.fillStyle = this.screenFlashColor;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  public clear(): void {
    this.particles = [];
    this.shockwaves = [];
    this.flashes = [];
    this.bolts = [];
    this.damageNumbers = [];
    this.screenFlashAlpha = 0;
  }
}
