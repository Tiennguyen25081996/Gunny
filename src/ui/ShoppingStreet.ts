import type { ShopDepartment } from '../../shared/shopCatalog.mjs';
import { GUNNY_FONT } from './GunnyTheme';

export interface Storefront {
  id: ShopDepartment;
  name: string;
  x: number;
  color: string;
  dark: string;
}

export const STORES: readonly Storefront[] = [
  { id: 'cloth', name: 'Áo giáp', x: 108, color: '#ff89be', dark: '#982455' },
  { id: 'hat', name: 'Mũ', x: 305, color: '#ffc650', dark: '#9c4919' },
  { id: 'weapon', name: 'Vũ khí', x: 503, color: '#ff8656', dark: '#ae2b1d' },
  { id: 'wing', name: 'Cánh', x: 701, color: '#6affff', dark: '#006387' },
  { id: 'jewelry', name: 'Trang sức', x: 898, color: '#d799ff', dark: '#682eb5' },
  { id: 'supplies', name: 'Vật phẩm', x: 1095, color: '#89ffad', dark: '#137451' }
];

export const PORTAL_Y = 390;

export function portalAt(x: number, y: number): Storefront | undefined {
  return STORES.find(s => ((x - s.x) / 61) ** 2 + ((y - PORTAL_Y) / 25) ** 2 <= 1);
}

// Selecting a door sets a walking destination. Entry is always checked at the avatar's feet.
export function doorAt(x: number, y: number) {
  if (y < 87 || y > PORTAL_Y + 26) return;
  return STORES.find(s => Math.abs(s.x - x) < 88);
}

const tau = Math.PI * 2;

export function drawPortals(ctx: CanvasRenderingContext2D, reducedMotion: boolean, active?: Storefront, charge = 0) {
  const time = reducedMotion ? 0 : performance.now() / 1000;
  for (const store of STORES) {
    const { x, name, color, dark } = store;
    const power = active === store ? charge : 0;
    ctx.save();
    ctx.translate(x, PORTAL_Y);
    ctx.save();
    ctx.translate(0, -133);
    ctx.beginPath();
    ctx.roundRect(-75, -19, 150, 38, 16);
    ctx.fillStyle = '#201735ea';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff6dc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 20px ' + GUNNY_FONT;
    ctx.fillText(name, 0, 1);
    ctx.restore();

    // A column of light rises from each circle and brightens during travel.
    const height = 93 + 55 * power;
    const beam = ctx.createLinearGradient(0, 0, 0, -height);
    beam.addColorStop(0, color + 'e0');
    beam.addColorStop(0.45, color + '66');
    beam.addColorStop(1, color + '00');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-64, 0);
    ctx.lineTo(-39, -height);
    ctx.lineTo(39, -height);
    ctx.lineTo(64, 0);
    ctx.fill();
    ctx.save();
    ctx.scale(1 + power * 0.18, 0.39 + power * 0.09);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 83);
    glow.addColorStop(0, '#fffbd6');
    glow.addColorStop(0.55, color);
    glow.addColorStop(0.84, dark + 'ee');
    glow.addColorStop(1, dark + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(-85, -85, 170, 170);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fff9d9';
    for (const r of [46, 67, 73]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, tau);
      ctx.stroke();
    }
    ctx.rotate(time * 0.64 + x);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i * tau / 6;
      ctx.lineTo(Math.cos(a) * 46, Math.sin(a) * 46);
      ctx.lineTo(Math.cos(a + tau / 12) * 21, Math.sin(a + tau / 12) * 21);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#fffcd5';
    for (let i = 0; i < 16; i++) {
      ctx.rotate(tau / 16);
      ctx.beginPath();
      ctx.moveTo(49, 0);
      ctx.lineTo(57, -5);
      ctx.lineTo(65, 0);
      ctx.lineTo(57, 5);
      ctx.fill();
    }
    ctx.restore();

    for (let i = 0; i < 16; i++) {
      const f = (time * (0.41 + 0.1 * (i % 3)) + i * 0.618 + x / 100) % 1;
      const dx = Math.sin(i * 41 + x + f * 0.84) * 54;
      const dy = -10 - f * height;
      const size = (3 + (i % 4) + power * 5) * Math.sin(f * Math.PI);
      ctx.fillStyle = i % 2 ? '#fffce6' : color;
      ctx.beginPath();
      ctx.moveTo(dx, dy - size);
      ctx.lineTo(dx + size * 0.46, dy);
      ctx.lineTo(dx, dy + size);
      ctx.lineTo(dx - size * 0.46, dy);
      ctx.fill();
    }
    ctx.restore();
  }
}
