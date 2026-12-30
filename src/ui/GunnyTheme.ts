import { getArt } from './SceneArt';
import { drawHero } from './HeroRenderer';
import type { HeroPose } from './HeroMotion';
import { EquipmentCosmeticStyle, WeaponId, WeaponSkin } from '../types/game';
import { UIAssetManager } from './uiAssets';

export const GUNNY_FONT = '"Baloo 2", "Nunito", "Arial Black", sans-serif';
export const GUNNY_NUM_FONT = '"Baloo 2", Impact, "Arial Black", sans-serif';

export type PanelTheme = 'wood' | 'dark_wood' | 'parchment' | 'royal' | 'forge';
export type ButtonTheme = 'green' | 'blue' | 'orange' | 'red' | 'gold' | 'slate' | 'disabled';

export function isPointInRect(px: number, py: number, x: number, y: number, w: number, h: number): boolean {
  return px >= x && px <= x + w && py >= y && py <= y + h;
}

export function drawRivet(ctx: CanvasRenderingContext2D, x: number, y: number, r: number = 3.2): void {
  ctx.save();
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, '#FEF9C3');
  g.addColorStop(0.55, '#EAB308');
  g.addColorStop(1, '#78350F');
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#2B180A';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

export function drawOutlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: {
    font?: string;
    fill?: string;
    stroke?: string;
    lineWidth?: number;
    align?: CanvasTextAlign;
    baseline?: CanvasTextBaseline;
  } = {}
): void {
  ctx.save();
  if (opts.font) ctx.font = opts.font;
  ctx.textAlign = opts.align ?? 'left';
  ctx.textBaseline = opts.baseline ?? 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.strokeStyle = opts.stroke ?? '#2B180A';
  ctx.lineWidth = opts.lineWidth ?? 3.5;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = opts.fill ?? '#FFFFFF';
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function drawBeveledPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    theme?: PanelTheme;
    radius?: number;
    rivets?: boolean;
    borderWidth?: number;
    gloss?: boolean;
  } = {}
): void {
  const theme = opts.theme ?? 'wood';
  const r = opts.radius ?? 12;
  const bw = opts.borderWidth ?? 6;

  ctx.save();

  // Drop shadow
  ctx.fillStyle = 'rgba(20, 10, 4, 0.48)';
  ctx.beginPath();
  ctx.roundRect(x - 2, y + 4, w + 4, h + 4, r + 2);
  ctx.fill();

  // Outer dark brown outline #2B180A
  ctx.fillStyle = '#2B180A';
  ctx.beginPath();
  ctx.roundRect(x - 3, y - 3, w + 6, h + 6, r + 2);
  ctx.fill();

  // Metallic brass-gold beveled rim
  const rimGrad = ctx.createLinearGradient(x, y, x, y + h);
  rimGrad.addColorStop(0, '#FEF9C3');
  rimGrad.addColorStop(0.18, '#FACC15');
  rimGrad.addColorStop(0.55, '#D97706');
  rimGrad.addColorStop(0.85, '#92400E');
  rimGrad.addColorStop(1, '#5C2808');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();

  // Inner groove
  ctx.fillStyle = '#3B1E0A';
  ctx.beginPath();
  ctx.roundRect(x + bw - 1.5, y + bw - 1.5, w - (bw - 1.5) * 2, h - (bw - 1.5) * 2, Math.max(4, r - 3));
  ctx.fill();

  // Inner surface fill
  const ix = x + bw;
  const iy = y + bw;
  const iw = w - bw * 2;
  const ih = h - bw * 2;
  const ir = Math.max(4, r - 4);

  const innerGrad = ctx.createLinearGradient(ix, iy, ix, iy + ih);
  if (theme === 'parchment') {
    innerGrad.addColorStop(0, '#FFFBEB');
    innerGrad.addColorStop(0.6, '#FEF3C7');
    innerGrad.addColorStop(1, '#FDE68A');
  } else if (theme === 'royal') {
    innerGrad.addColorStop(0, '#2563EB');
    innerGrad.addColorStop(0.45, '#1E3A8A');
    innerGrad.addColorStop(1, '#172554');
  } else if (theme === 'forge') {
    innerGrad.addColorStop(0, '#431D0E');
    innerGrad.addColorStop(0.5, '#2A1209');
    innerGrad.addColorStop(1, '#180904');
  } else if (theme === 'dark_wood') {
    innerGrad.addColorStop(0, '#4A2611');
    innerGrad.addColorStop(0.55, '#311709');
    innerGrad.addColorStop(1, '#1F0E05');
  } else {
    innerGrad.addColorStop(0, '#713B1B');
    innerGrad.addColorStop(0.5, '#4F2711');
    innerGrad.addColorStop(1, '#331809');
  }

  ctx.fillStyle = innerGrad;
  ctx.beginPath();
  ctx.roundRect(ix, iy, iw, ih, ir);
  ctx.fill();

  if (opts.gloss !== false) {
    ctx.fillStyle = theme === 'parchment' ? 'rgba(255, 255, 255, 0.55)' : 'rgba(255, 255, 255, 0.1)';
    ctx.beginPath();
    ctx.roundRect(ix, iy, iw, Math.min(26, ih * 0.28), [ir, ir, 0, 0]);
    ctx.fill();
  }

  if (opts.rivets) {
    const pad = Math.max(6, bw * 0.78);
    drawRivet(ctx, x + pad, y + pad, 3.2);
    drawRivet(ctx, x + w - pad, y + pad, 3.2);
    drawRivet(ctx, x + pad, y + h - pad, 3.2);
    drawRivet(ctx, x + w - pad, y + h - pad, 3.2);
  }

  ctx.restore();
}

export function drawRibbonBanner(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  w: number,
  h: number,
  title: string,
  preset: 'red' | 'gold' | 'blue' = 'red'
): void {
  const x = cx - w / 2;
  ctx.save();

  const tailW = 24;
  const tailDrop = 8;
  let tailColor = '#92400E';
  if (preset === 'red') tailColor = '#7F1D1D';
  else if (preset === 'blue') tailColor = '#1E3A8A';

  ctx.fillStyle = tailColor;
  ctx.strokeStyle = '#2B180A';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x + 8, y + tailDrop);
  ctx.lineTo(x - tailW, y + tailDrop);
  ctx.lineTo(x - tailW + 10, y + tailDrop + h / 2 - 2);
  ctx.lineTo(x - tailW, y + tailDrop + h - 4);
  ctx.lineTo(x + 8, y + tailDrop + h - 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x + w - 8, y + tailDrop);
  ctx.lineTo(x + w + tailW, y + tailDrop);
  ctx.lineTo(x + w + tailW - 10, y + tailDrop + h / 2 - 2);
  ctx.lineTo(x + w + tailW, y + tailDrop + h - 4);
  ctx.lineTo(x + w - 8, y + tailDrop + h - 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2B180A';
  ctx.beginPath();
  ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 10);
  ctx.fill();

  const goldGrad = ctx.createLinearGradient(x, y, x, y + h);
  goldGrad.addColorStop(0, '#FEF08A');
  goldGrad.addColorStop(0.5, '#EAB308');
  goldGrad.addColorStop(1, '#92400E');
  ctx.fillStyle = goldGrad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();

  const ribGrad = ctx.createLinearGradient(x + 3, y + 3, x + 3, y + h - 3);
  if (preset === 'red') {
    ribGrad.addColorStop(0, '#F87171');
    ribGrad.addColorStop(0.35, '#DC2626');
    ribGrad.addColorStop(1, '#991B1B');
  } else if (preset === 'blue') {
    ribGrad.addColorStop(0, '#60A5FA');
    ribGrad.addColorStop(0.35, '#2563EB');
    ribGrad.addColorStop(1, '#1E3A8A');
  } else {
    ribGrad.addColorStop(0, '#FEF08A');
    ribGrad.addColorStop(0.35, '#F59E0B');
    ribGrad.addColorStop(1, '#B45309');
  }
  ctx.fillStyle = ribGrad;
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 6);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, w - 6, (h - 6) * 0.45, [6, 6, 0, 0]);
  ctx.fill();

  drawOutlinedText(ctx, title, cx, y + h / 2 + 1, {
    font: `800 ${Math.min(22, Math.floor(h * 0.54))}px ${GUNNY_FONT}`,
    fill: preset === 'gold' ? '#FFFFFF' : '#FEF08A',
    stroke: '#2B180A',
    lineWidth: 4,
    align: 'center',
    baseline: 'middle'
  });

  ctx.restore();
}

export function drawGlossyButton(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    theme?: ButtonTheme;
    label?: string;
    subLabel?: string;
    iconKey?: string;
    assetManager?: UIAssetManager;
    hovered?: boolean;
    pressed?: boolean;
    radius?: number;
    fontSize?: number;
    goldBorder?: boolean;
  }
): void {
  const theme = opts.theme ?? 'green';
  const r = opts.radius ?? 9;
  let dy = 0;
  if (opts.pressed) dy = 2;
  else if (opts.hovered) dy = -1;
  const by = y + dy;

  ctx.save();

  if (opts.hovered && theme !== 'disabled') {
    ctx.shadowColor = 'rgba(253, 224, 71, 0.75)';
    ctx.shadowBlur = 12;
  }

  if (!opts.pressed) {
    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(x - 2, by, w + 4, h + 5, r + 1);
    ctx.fill();
  }

  ctx.fillStyle = '#2B180A';
  ctx.beginPath();
  ctx.roundRect(x - 2, by - 2, w + 4, h + 4, r + 1);
  ctx.fill();

  ctx.shadowBlur = 0;

  if (opts.goldBorder !== false) {
    const goldGrad = ctx.createLinearGradient(x, by, x, by + h);
    goldGrad.addColorStop(0, '#FEF9C3');
    goldGrad.addColorStop(0.5, '#EAB308');
    goldGrad.addColorStop(1, '#92400E');
    ctx.fillStyle = goldGrad;
    ctx.beginPath();
    ctx.roundRect(x, by, w, h, r);
    ctx.fill();
  }

  const inset = opts.goldBorder !== false ? 2.5 : 0;
  const ix = x + inset;
  const iy = by + inset;
  const iw = w - inset * 2;
  const ih = h - inset * 2;
  const ir = Math.max(3, r - 2);

  const grad = ctx.createLinearGradient(ix, iy, ix, iy + ih);
  if (theme === 'green') {
    grad.addColorStop(0, opts.hovered ? '#BBF7D0' : '#86EFAC');
    grad.addColorStop(0.45, '#22C55E');
    grad.addColorStop(1, '#15803D');
  } else if (theme === 'blue') {
    grad.addColorStop(0, opts.hovered ? '#BAE6FD' : '#7DD3FC');
    grad.addColorStop(0.45, '#0284C7');
    grad.addColorStop(1, '#075985');
  } else if (theme === 'orange') {
    grad.addColorStop(0, opts.hovered ? '#FEF08A' : '#FCD34D');
    grad.addColorStop(0.45, '#F59E0B');
    grad.addColorStop(1, '#B45309');
  } else if (theme === 'red') {
    grad.addColorStop(0, opts.hovered ? '#FECACA' : '#FCA5A5');
    grad.addColorStop(0.45, '#EF4444');
    grad.addColorStop(1, '#991B1B');
  } else if (theme === 'gold') {
    grad.addColorStop(0, '#FEF9C3');
    grad.addColorStop(0.45, '#FACC15');
    grad.addColorStop(1, '#CA8A04');
  } else if (theme === 'slate') {
    grad.addColorStop(0, opts.hovered ? '#94A3B8' : '#64748B');
    grad.addColorStop(0.45, '#334155');
    grad.addColorStop(1, '#1E293B');
  } else {
    grad.addColorStop(0, '#475569');
    grad.addColorStop(1, '#1E293B');
  }

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(ix, iy, iw, ih, ir);
  ctx.fill();

  ctx.fillStyle = theme === 'disabled' ? 'rgba(255,255,255,0.12)' : 'rgba(255, 255, 255, 0.38)';
  ctx.beginPath();
  ctx.roundRect(ix, iy, iw, ih * 0.48, [ir, ir, 0, 0]);
  ctx.fill();

  const iconSize = Math.min(ih - 8, 30);
  const hasIcon = Boolean(opts.iconKey && opts.assetManager);

  if (hasIcon && opts.iconKey && opts.assetManager) {
    const iconX = opts.label ? ix + 10 : ix + (iw - iconSize) / 2;
    const iconY = iy + (ih - iconSize) / 2;
    opts.assetManager.drawIcon(ctx, opts.iconKey, iconX, iconY, iconSize, iconSize);
  }

  if (opts.label) {
    const fSize = opts.fontSize ?? Math.min(18, Math.floor(ih * 0.42));
    const textX = hasIcon ? ix + 14 + iconSize + (iw - iconSize - 20) / 2 : ix + iw / 2;
    const textY = opts.subLabel ? iy + ih * 0.4 : iy + ih / 2 + 1;
    let labelFill = '#FFFFFF';
    if (theme === 'disabled') labelFill = '#94A3B8';
    else if (theme === 'gold') labelFill = '#2B180A';

    drawOutlinedText(ctx, opts.label, textX, textY, {
      font: `800 ${fSize}px ${GUNNY_FONT}`,
      fill: labelFill,
      stroke: theme === 'gold' ? '#FEF9C3' : '#2B180A',
      lineWidth: theme === 'gold' ? 2 : 3.5,
      align: 'center',
      baseline: 'middle'
    });
    if (opts.subLabel) {
      drawOutlinedText(ctx, opts.subLabel, textX, iy + ih * 0.74, {
        font: `700 ${Math.max(10, fSize - 5)}px ${GUNNY_FONT}`,
        fill: '#FEF08A',
        stroke: '#2B180A',
        lineWidth: 2.5,
        align: 'center',
        baseline: 'middle'
      });
    }
  }

  ctx.restore();
}

export function drawTooltip(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  title: string,
  lines: string[],
  viewportW: number = 1200,
  viewportH: number = 700
): void {
  ctx.save();
  ctx.font = `700 12px ${GUNNY_FONT}`;
  const titleW = ctx.measureText(title).width;
  ctx.font = `600 11.5px ${GUNNY_FONT}`;
  const maxLineW = lines.reduce((acc, l) => Math.max(acc, ctx.measureText(l).width), titleW);
  const w = Math.min(310, Math.max(175, maxLineW + 24));
  const h = 34 + lines.length * 17;

  let tx = anchorX + 14;
  let ty = anchorY - h - 10;
  if (tx + w > viewportW - 10) tx = anchorX - w - 10;
  if (ty < 10) ty = anchorY + 18;
  if (ty + h > viewportH - 10) ty = viewportH - h - 10;

  ctx.fillStyle = 'rgba(20, 10, 4, 0.95)';
  ctx.beginPath();
  ctx.roundRect(tx, ty, w, h, 8);
  ctx.fill();

  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 2;
  ctx.stroke();

  drawOutlinedText(ctx, title, tx + 11, ty + 18, {
    font: `800 13px ${GUNNY_FONT}`,
    fill: '#FEF08A',
    stroke: '#2B180A',
    lineWidth: 2.5
  });

  ctx.font = `600 11.5px ${GUNNY_FONT}`;
  ctx.fillStyle = '#FDE68A';
  ctx.textAlign = 'left';
  lines.forEach((line, idx) => {
    ctx.fillText(line, tx + 11, ty + 37 + idx * 17);
  });
  ctx.restore();
}

/**
 * Vẽ chú Gà Vàng Gunny (Mascot đặc trưng Gunny VNG) đội mũ giáp đỏ/vàng
 */
export function drawGunnyChicken(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number = 1,
  facing: 1 | -1 = 1
): void {
  const now = Date.now();
  const hop = Math.abs(Math.sin(now / 360)) * 3;
  ctx.save();
  ctx.translate(x, y - hop);
  ctx.scale(scale * facing, scale);

  // Bóng dưới chân gà
  ctx.fillStyle = 'rgba(43, 24, 10, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 22 + hop, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  const mascot = getArt('mascot');
  if (mascot) {
    ctx.drawImage(mascot, -33, -36, 66, 66);
    ctx.restore();
    return;
  }

  // Chân gà cam
  ctx.strokeStyle = '#2B180A';
  ctx.lineWidth = 2;
  ctx.fillStyle = '#F97316';
  ctx.beginPath();
  ctx.roundRect(-9, 13, 6, 8, 2);
  ctx.roundRect(3, 13, 6, 8, 2);
  ctx.fill();
  ctx.stroke();

  // Cánh gà vỗ
  const flap = Math.sin(now / 150) * 0.25;
  ctx.save();
  ctx.translate(-14, 2);
  ctx.rotate(flap);
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.ellipse(-4, 2, 8, 5, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Thân gà tròn béo vàng rực
  const bodyGrad = ctx.createRadialGradient(-4, -4, 4, 0, 0, 20);
  bodyGrad.addColorStop(0, '#FEF9C3');
  bodyGrad.addColorStop(0.55, '#FACC15');
  bodyGrad.addColorStop(1, '#CA8A04');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 1, 18, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2B180A';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Mũ bảo hiểm hiệp sĩ đỏ trên đầu gà
  const helmGrad = ctx.createLinearGradient(0, -20, 0, -4);
  helmGrad.addColorStop(0, '#FCA5A5');
  helmGrad.addColorStop(0.4, '#EF4444');
  helmGrad.addColorStop(1, '#991B1B');
  ctx.fillStyle = helmGrad;
  ctx.beginPath();
  ctx.arc(0, -5, 17, Math.PI * 1.04, -0.04, false);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Chỏm mào vàng trên đỉnh mũ
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.moveTo(-3, -22);
  ctx.lineTo(0, -29);
  ctx.lineTo(5, -21);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Mắt gà to tròn + lông mày xếch tinh nghịch
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(7, -2, 4.2, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2B180A';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(8.2, -1.5, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(8.8, -2.5, 0.9, 0, Math.PI * 2);
  ctx.fill();

  // Mỏ gà cam nhọn
  ctx.fillStyle = '#F97316';
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(22, 3);
  ctx.lineTo(13, 7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2B180A';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.restore();
}

export interface ChibiDrawOptions {
  x: number;
  y: number;
  scale?: number;
  facing?: 1 | -1;
  team?: 1 | 2;
  weaponId?: WeaponId;
  weaponSkin?: WeaponSkin;
  reducedMotion?: boolean;
  enhanceLevel?: number;
  hasHat?: boolean;
  hasCloth?: boolean;
  hasWing?: boolean;
  hatStyle?: EquipmentCosmeticStyle;
  clothStyle?: EquipmentCosmeticStyle;
  wingStyle?: EquipmentCosmeticStyle;
  isBoss?: boolean;
  expression?: 'normal' | 'blink' | 'hurt' | 'happy' | 'charge';
  lowHp?: boolean;
  weaponAngleDeg?: number;
  isMoving?: boolean;
  pose?: HeroPose;
  assetManager?: UIAssetManager;
}

/**
 * Vẽ nhân vật Chibi chuẩn Gunny (Đầu to tròn, mắt anime long lanh, kính phi công/lông vũ, áo giáp cầu vai, cánh & vũ khí thật)
 */
export function drawChibiGunner(ctx: CanvasRenderingContext2D, opts: ChibiDrawOptions): void {
  const scale = opts.scale ?? 1;
  const facing = opts.facing ?? 1;
  const team = opts.team ?? 1;
  const enhanceLevel = opts.enhanceLevel ?? 0;
  const expr = opts.expression ?? 'normal';
  const hasHat = opts.hasHat !== false;
  const hasCloth = opts.hasCloth !== false;
  const hasWing = opts.hasWing !== false;
  const now = opts.reducedMotion ? 0 : Date.now();
  const teamMain = team === 1 ? '#EF4444' : '#3B82F6';
  const teamDark = team === 1 ? '#991B1B' : '#1E40AF';
  const teamLight = team === 1 ? '#FCA5A5' : '#93C5FD';

  ctx.save();
  ctx.translate(opts.x, opts.y);
  ctx.scale(scale, scale);

  // 1. Vòng hào quang cường hóa (+7 / +10 / +12) hoặc hào quang tụ lực
  if (expr === 'charge') {
    const p = (Math.sin(now / 90) + 1) / 2;
    ctx.beginPath();
    ctx.arc(0, 0, 32 + p * 6, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(253, 224, 71, ${0.45 + 0.4 * p})`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  if (enhanceLevel >= 12) {
    const t = now / 360;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 12, 42, 16, t * 0.4, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, 12, 36, 13, -t * 0.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.95)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    for (let i = 0; i < 6; i++) {
      const a = t + (i * Math.PI) / 3;
      ctx.fillStyle = i % 2 === 0 ? '#FEF08A' : '#FB7185';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 38, Math.sin(a) * 20, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (enhanceLevel >= 10) {
    const pulse = (Math.sin(now / 250) + 1) / 2;
    ctx.beginPath();
    ctx.arc(0, 0, 35, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(245, 158, 11, ${0.16 + 0.1 * pulse})`;
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (enhanceLevel >= 9) {
    const t = now / 450;
    ctx.beginPath();
    ctx.arc(0, 0, 33, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(168, 85, 247, 0.14)';
    ctx.fill();
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = t + (i * Math.PI) / 2;
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 33, Math.sin(a) * 33, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (enhanceLevel >= 7) {
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.fill();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  if (!opts.isBoss && drawHero(ctx, opts, now)) {
    ctx.restore();
    return;
  }

  // 2. Đôi cánh sau lưng (2 tầng lông vũ theo wingStyle)
  if (hasWing) {
    const flap = Math.sin(now / 210) * 0.22;
    const isAngelWing = opts.wingStyle === 'angel';
    ctx.save();
    ctx.translate(-facing * 10, 4);
    ctx.scale(facing, 1);
    ctx.rotate(flap);

    const wingGrad = ctx.createLinearGradient(-34, -18, 0, 14);
    if (isAngelWing) {
      wingGrad.addColorStop(0, '#FFFFFF');
      wingGrad.addColorStop(0.55, '#E0F2FE');
      wingGrad.addColorStop(1, '#7DD3FC');
    } else {
      wingGrad.addColorStop(0, team === 1 ? '#F97316' : '#60A5FA');
      wingGrad.addColorStop(0.55, teamMain);
      wingGrad.addColorStop(1, teamDark);
    }
    ctx.fillStyle = wingGrad;
    ctx.strokeStyle = isAngelWing ? '#0284C7' : '#2B180A';
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-14, -22, -34, -20, -36, -3);
    ctx.bezierCurveTo(-30, 3, -24, 2, -20, 5);
    ctx.bezierCurveTo(-26, 9, -20, 16, -12, 12);
    ctx.bezierCurveTo(-14, 17, -6, 17, 0, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = teamLight;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.quadraticCurveTo(-18, -12, -30, -5);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Chân & Giày Chibi
  const footBob = opts.isMoving ? Math.sin(now / 70) * 3 : 0;
  ctx.fillStyle = '#78350F';
  ctx.strokeStyle = '#2B180A';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(-7, 20 + footBob, 6.5, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(7, 20 - footBob, 6.5, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 4. Thân nhỏ mặc áo giáp Gunny + Cầu vai kim loại (hỗ trợ clothStyle)
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-11, 6, 22, 14, 6);
  if (hasCloth) {
    const isMage = opts.clothStyle === 'mage';
    const armorGrad = ctx.createLinearGradient(0, 6, 0, 20);
    if (isMage) {
      armorGrad.addColorStop(0, '#DDD6FE');
      armorGrad.addColorStop(0.45, '#7C3AED');
      armorGrad.addColorStop(1, '#4C1D95');
    } else {
      armorGrad.addColorStop(0, teamLight);
      armorGrad.addColorStop(0.4, teamMain);
      armorGrad.addColorStop(1, teamDark);
    }
    ctx.fillStyle = armorGrad;
  } else {
    ctx.fillStyle = '#CBD5E1';
  }
  ctx.fill();
  ctx.strokeStyle = '#2B180A';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Cầu vai vàng đồng nếu mặc áo giáp
  if (hasCloth) {
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.ellipse(-10, 8, 4.5, 3, -0.3, 0, Math.PI * 2);
    ctx.ellipse(10, 8, 4.5, 3, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Thắt lưng vàng đồng
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(-10, 14, 20, 3.5);
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(-2.5, 13.5, 5, 4.5);
  ctx.restore();

  // 5. Đầu tròn to Chibi Gunny
  const headY = -6;
  const headR = 17.5;
  const skinGrad = ctx.createRadialGradient(-4 * facing, headY - 4, 3, 0, headY, headR);
  if (expr === 'hurt') {
    skinGrad.addColorStop(0, '#FCA5A5');
    skinGrad.addColorStop(1, '#EF4444');
  } else {
    skinGrad.addColorStop(0, '#FFEDD5');
    skinGrad.addColorStop(0.7, '#FED7AA');
    skinGrad.addColorStop(1, '#FDBA74');
  }

  ctx.beginPath();
  ctx.arc(0, headY, headR, 0, Math.PI * 2);
  ctx.fillStyle = skinGrad;
  ctx.fill();
  ctx.strokeStyle = '#5C2808';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Tóc mái Chibi
  ctx.fillStyle = team === 1 ? '#7C2D12' : '#1E293B';
  ctx.beginPath();
  ctx.arc(0, headY - 3, headR, Math.PI * 1.05, -0.05, false);
  ctx.quadraticCurveTo(facing * 6, headY - 6, -facing * 12, headY - 4);
  ctx.closePath();
  ctx.fill();

  // 6. Mũ Giác Đấu / Mũ Kính Phi Công / Vương Miện Hoàng Kim (theo hatStyle / isBoss)
  if (hasHat) {
    if (opts.hatStyle === 'royal' || opts.isBoss) {
      // Vương miện vàng 3 chóp có ngọc đỏ
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, headY - 12);
      ctx.lineTo(-16, headY - 26);
      ctx.lineTo(-7, headY - 19);
      ctx.lineTo(0, headY - 30);
      ctx.lineTo(7, headY - 19);
      ctx.lineTo(16, headY - 26);
      ctx.lineTo(14, headY - 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, headY - 18, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const hatGrad = ctx.createLinearGradient(0, headY - headR - 4, 0, headY - 4);
      hatGrad.addColorStop(0, teamLight);
      hatGrad.addColorStop(0.35, teamMain);
      hatGrad.addColorStop(1, teamDark);

      ctx.beginPath();
      ctx.arc(0, headY - 5, headR + 1, Math.PI, 0, false);
      ctx.quadraticCurveTo(0, headY - 2, -headR - 1, headY - 5);
      ctx.closePath();
      ctx.fillStyle = hatGrad;
      ctx.fill();
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Vành vàng kim loại + Kính bảo hộ Gunny trên trán
      ctx.beginPath();
      ctx.roundRect(-headR, headY - 9, headR * 2, 4.5, 2);
      ctx.fillStyle = '#FACC15';
      ctx.fill();
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.roundRect(facing * 2 - 4, headY - 12, 9, 6.5, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(facing * 2 - 2, headY - 11, 4, 2);

      // Lông vũ / chỏm huy hiệu đỉnh mũ
      ctx.beginPath();
      ctx.moveTo(0, headY - headR - 11);
      ctx.quadraticCurveTo(facing * 9, headY - headR - 9, facing * 4, headY - headR - 2);
      ctx.lineTo(-facing * 4, headY - headR - 2);
      ctx.closePath();
      ctx.fillStyle = '#FEF08A';
      ctx.fill();
      ctx.stroke();
    }
  }

  // 7. Má hồng & Mắt to anime Gunny + Miệng biểu cảm
  const eyeFrontX = facing * 6.5;
  const eyeBackX = -facing * 2.5;
  const eyeY = headY + 1;

  ctx.fillStyle = 'rgba(244, 63, 94, 0.48)';
  ctx.beginPath();
  ctx.ellipse(facing * 10, headY + 6.5, 3.8, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  if (expr === 'hurt') {
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2.2;
    [eyeBackX, eyeFrontX].forEach((ex) => {
      ctx.beginPath();
      ctx.moveTo(ex - 2.8, eyeY - 2.8);
      ctx.lineTo(ex + 2.8, eyeY + 2.8);
      ctx.moveTo(ex + 2.8, eyeY - 2.8);
      ctx.lineTo(ex - 2.8, eyeY + 2.8);
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.arc(facing * 3, headY + 10, 3, Math.PI, 0, false);
    ctx.stroke();
  } else if (expr === 'blink') {
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    [eyeBackX, eyeFrontX].forEach((ex) => {
      ctx.beginPath();
      ctx.moveTo(ex - 3.5, eyeY);
      ctx.lineTo(ex + 3.5, eyeY);
      ctx.stroke();
    });
  } else {
    const drawEye = (ex: number, rX: number, rY: number) => {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, rX, rY, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.ellipse(ex + facing * 0.8, eyeY + 0.3, rX * 0.68, rY * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex + facing * 1.4, eyeY - 1.3, 1.4, 0, Math.PI * 2);
      ctx.fill();
    };

    drawEye(eyeBackX, 3.2, 4.0);
    drawEye(eyeFrontX, 4.0, 4.6);

    // Lông mày
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    if (expr === 'charge') {
      ctx.moveTo(eyeFrontX - 4, eyeY - 7);
      ctx.lineTo(eyeFrontX + 3, eyeY - 4);
    } else {
      ctx.moveTo(eyeFrontX - 3.5, eyeY - 6);
      ctx.lineTo(eyeFrontX + 3.5, eyeY - 5);
    }
    ctx.stroke();

    ctx.beginPath();
    if (expr === 'happy') {
      ctx.arc(facing * 3, headY + 7.5, 4, 0.1 * Math.PI, 0.9 * Math.PI, false);
      ctx.fillStyle = '#FB7185';
      ctx.fill();
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else if (expr === 'charge') {
      ctx.ellipse(facing * 3, headY + 8, 2.8, 2.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#991B1B';
      ctx.fill();
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else {
      ctx.arc(facing * 3, headY + 7.5, 3, 0.15 * Math.PI, 0.85 * Math.PI, false);
      ctx.strokeStyle = '#7C2D12';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  // Giọt mồ hôi lo lắng khi máu thấp < 25%
  if (opts.lowHp) {
    ctx.fillStyle = '#38BDF8';
    ctx.strokeStyle = '#0369A1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-facing * 13, headY - 5);
    ctx.quadraticCurveTo(-facing * 16, headY + 1, -facing * 13, headY + 3);
    ctx.quadraticCurveTo(-facing * 10, headY + 1, -facing * 13, headY - 5);
    ctx.fill();
    ctx.stroke();
  }

  // 8. Vũ khí cầm tay
  if (opts.weaponId && opts.assetManager) {
    const angleDeg = opts.weaponAngleDeg ?? 20;
    ctx.save();
    ctx.translate(facing * 8, 8);
    if (facing === -1) ctx.scale(-1, 1);
    ctx.rotate((-angleDeg * Math.PI) / 180 + 0.35);
    opts.assetManager.drawIcon(ctx, `weapon_${opts.weaponId}`, -10, -18, 34, 34);
    ctx.restore();
  }

  ctx.restore();
}
