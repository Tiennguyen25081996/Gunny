import { GUNNY_FONT } from './GunnyTheme';

type Context = CanvasRenderingContext2D;

export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function plate(ctx: Context, x: number, y: number, w: number, h: number,
  fill: string | CanvasGradient, border: string, radius = 16) {
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = border;
  ctx.stroke();
}

export function label(ctx: Context, text: string, x: number, y: number, size: number, color = '#fff8dc', max = 380) {
  ctx.font = `800 ${size}px ${GUNNY_FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + 1, max);
}

export function button(ctx: Context, x: number, y: number, w: number, title: string, hover: boolean, primary = false) {
  const gradient = ctx.createLinearGradient(0, y - 24, 0, y + 24);
  gradient.addColorStop(0, primary ? '#ffd86c' : '#434078');
  gradient.addColorStop(1, primary ? '#ff9825' : '#161b40');
  ctx.save();
  ctx.shadowColor = '#10112990';
  ctx.shadowOffsetY = 4;
  ctx.shadowBlur = 5;
  plate(ctx, x, y, w, 48, gradient, hover ? '#fff' : '#ffda86');
  ctx.restore();
  label(ctx, title, x, y, 20, primary ? '#57270c' : hover ? '#ffe176' : '#fff9e8', w - 18);
}
