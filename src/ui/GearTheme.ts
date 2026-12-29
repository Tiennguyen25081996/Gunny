import { GUNNY_FONT, type ButtonTheme } from './GunnyTheme';
import { getArt } from './SceneArt';

type Context = CanvasRenderingContext2D;

function gradient(ctx: Context, top: number, height: number, start: string, end: string) {
  const g = ctx.createLinearGradient(0, top, 0, top + height);
  g.addColorStop(0, start);
  g.addColorStop(1, end);
  return g;
}

export function drawGearPanel(ctx: Context, x: number, y: number, w: number, h: number, accent = false): void {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 11);
  ctx.fillStyle = gradient(ctx, y, h, accent ? '#1b365c' : '#162844', '#0b162b');
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = accent ? '#caa96e' : '#39587a';
  ctx.stroke();
  ctx.restore();
}

export function drawStage(ctx: Context, x: number, y: number, w: number, h: number): void {
  drawGearPanel(ctx, x, y, w, h, true);
  const image = getArt('gear/armory');
  if (!image) return;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 1, w - 2, h - 2, 10);
  ctx.clip();
  const width = h * image.naturalWidth / image.naturalHeight;
  ctx.drawImage(image, x + (w - width) / 2, y, width, h);
  const shade = gradient(ctx, y, h, '#07142ded', '#08142ebf');
  shade.addColorStop(0.42, '#0b1a330d');
  shade.addColorStop(0.74, '#07133219');
  ctx.fillStyle = shade;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

export function drawGearWindow(ctx: Context, x: number, y: number, w: number, h: number, title: string, closeHovered: boolean): void {
  ctx.save();
  const scene = getArt('gear/armory');
  if (scene) ctx.drawImage(scene, 0, 0, w + 2 * x, h + 2 * y);
  ctx.fillStyle = scene ? '#040d2077' : '#071527';
  ctx.fillRect(0, 0, w + 2 * x, h + 2 * y);
  ctx.shadowColor = '#03071acc';
  ctx.shadowBlur = 25;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fillStyle = gradient(ctx, y, h, '#1b3358f7', '#071122fc');
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = gradient(ctx, y, h, '#ffeac2', '#b4894b');
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x + 5, y + 5, w - 10, h - 10, 14);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#aec6e644';
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.font = `800 22px ${GUNNY_FONT}`;
  ctx.fillStyle = '#ffe5ab';
  ctx.fillText(title, x + w / 2, y + 28);
  const pad = ctx.measureText(title).width / 2 + 26;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(x + w / 2 + pad * side, y + 27);
    ctx.scale(side, 1);
    const line = ctx.createLinearGradient(0, 0, 180, 0);
    line.addColorStop(0, '#f9d996');
    line.addColorStop(1, '#f9d99600');
    ctx.fillStyle = line;
    ctx.fillRect(0, -0.6, 180, 1.2);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  }
  ctx.strokeStyle = closeHovered ? '#ffb486' : '#e6c891';
  ctx.beginPath();
  ctx.arc(x + w - 27, y + 27, 14, 0, Math.PI * 2);
  ctx.fillStyle = closeHovered ? '#963c51' : '#0b1a30';
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const s of [-1, 1]) {
    ctx.moveTo(x + w - 32, y + 27 + 5 * s);
    ctx.lineTo(x + w - 22, y + 27 - 5 * s);
  }
  ctx.stroke();
  ctx.restore();
}

const colors: Record<ButtonTheme, [string, string, string, string]> = {
  green: ['#48efc5', '#17aa94', '#98ffe5', '#042535'],
  blue: ['#3c7dd0', '#244680', '#85b6fb', '#f3f9ff'],
  slate: ['#293e62', '#182b49', '#4c6b92', '#c1d6f2'],
  red: ['#8b354d', '#56253f', '#c86578', '#ffe8dd'],
  orange: ['#ffe6aa', '#edb860', '#fff0c0', '#332214'],
  gold: ['#ffe6aa', '#edb860', '#fff0c0', '#332214'],
  disabled: ['#182741', '#101e33', '#36496a', '#7890b2']
};

export function drawGearButton(ctx: Context, x: number, y: number, w: number, h: number, opts: {
  theme: ButtonTheme; label: string; hovered: boolean; fontSize: number; radius: number; goldBorder?: boolean;
}): void {
  const [top, bottom, border, text] = colors[opts.theme];
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, opts.radius);
  ctx.fillStyle = gradient(ctx, y, h, top, bottom);
  ctx.fill();
  const hovered = opts.hovered && opts.theme !== 'disabled';
  ctx.strokeStyle = hovered ? '#fff' : border;
  ctx.lineWidth = hovered ? 2 : 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${opts.fontSize}px ${GUNNY_FONT}`;
  ctx.fillStyle = text;
  ctx.fillText(opts.label, x + w / 2, y + h / 2 + 1, w - 5);
  ctx.restore();
}
