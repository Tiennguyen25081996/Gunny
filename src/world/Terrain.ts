import { MAP_WIDTH, MAP_HEIGHT } from '../physics/constants';

/**
 * Quản lý địa hình phá hủy từng pixel (Pixel-perfect Destructible Terrain).
 * Sử dụng OffscreenCanvas và Canvas 2D để khoét hố elip kèm viền cháy xém chuẩn Gunny.
 */
export class Terrain {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private solidMask: Uint8Array;
  private hasSyncedMask: boolean = false;
  public version: number = 0;
  public width: number;
  public height: number;

  constructor(width: number = MAP_WIDTH, height: number = MAP_HEIGHT) {
    this.width = width;
    this.height = height;
    this.solidMask = new Uint8Array(width * height);

    if (typeof document !== 'undefined') {
      this.canvas = document.createElement('canvas');
      this.canvas.width = width;
      this.canvas.height = height;

      const ctx = this.canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        throw new Error('Failed to get 2D context for Terrain');
      }
      this.ctx = ctx;
    } else {
      // Môi trường Node.js / Headless Vitest
      this.canvas = { width, height } as HTMLCanvasElement;
      this.ctx = {
        clearRect: () => {},
        save: () => {},
        restore: () => {},
        beginPath: () => {},
        moveTo: () => {},
        lineTo: () => {},
        closePath: () => {},
        fill: () => {},
        stroke: () => {},
        arc: () => {},
        ellipse: () => {},
        createLinearGradient: () => ({ addColorStop: () => {} }),
        getImageData: () => ({ data: new Uint8ClampedArray(4) })
      } as unknown as CanvasRenderingContext2D;
    }
  }

  public getContext(): CanvasRenderingContext2D {
    return this.ctx;
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  public clear(): void {
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.solidMask.fill(0);
    this.hasSyncedMask = true;
    this.version++;
  }

  /**
   * Đồng bộ bitmap solidMask từ Canvas để isSolid() tra cứu O(1) không gọi getImageData mỗi frame.
   */
  public syncSolidMask(x: number = 0, y: number = 0, w: number = this.width, h: number = this.height): void {
    const sx = Math.max(0, Math.floor(x));
    const sy = Math.max(0, Math.floor(y));
    const ex = Math.min(this.width, Math.ceil(x + w));
    const ey = Math.min(this.height, Math.ceil(y + h));
    const sw = ex - sx;
    const sh = ey - sy;
    if (sw <= 0 || sh <= 0) return;

    this.hasSyncedMask = true;
    this.version++;
    try {
      const data = this.ctx.getImageData(sx, sy, sw, sh).data;
      if (data.length < sw * sh * 4) return;
      for (let row = 0; row < sh; row++) {
        const maskRow = (sy + row) * this.width + sx;
        const dataRow = row * sw * 4;
        for (let col = 0; col < sw; col++) {
          this.solidMask[maskRow + col] = data[dataRow + col * 4 + 3] > 128 ? 1 : 0;
        }
      }
    } catch {
      // Bỏ qua trong môi trường không có pixel buffer thật
    }
  }

  /**
   * Đào hố elip tại (cx, cy) với bán kính Rx, Ry (Ry ≈ 0.85 * Rx)
   * Kèm viền cháy xém màu than nâu sẫm dày 5px.
   */
  public crater(cx: number, cy: number, radiusX: number, radiusY?: number): void {
    const ry = radiusY ?? radiusX * 0.85;
    const ctx = this.ctx;

    ctx.save();

    // 1. Khoét lỗ rỗng trên đất bằng destination-out
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.ellipse(cx, cy, radiusX, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Vẽ viền ám khói & cháy xém 2 lớp chuẩn Gunny
    ctx.globalCompositeOperation = 'source-atop';

    // Lớp ngoài: vùng đất bị nung sẫm rộng hơn
    ctx.lineWidth = 11;
    ctx.strokeStyle = 'rgba(54, 30, 16, 0.55)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, radiusX + 2, ry + 2, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Lớp trong: viền than đen cháy xém sắc nét
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#1E1008';
    ctx.beginPath();
    ctx.ellipse(cx, cy, radiusX + 1, ry + 1, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
    this.syncSolidMask(cx - radiusX - 4, cy - ry - 4, (radiusX + 4) * 2, (ry + 4) * 2);
  }

  /**
   * Kiểm tra va chạm với pixel đất (alpha > 128) qua bitmap O(1).
   */
  public isSolid(x: number, y: number): boolean {
    const px = Math.floor(x);
    const py = Math.floor(y);

    if (px < 0 || px >= this.width || py >= this.height) {
      return false;
    }
    if (py < 0) {
      return false;
    }

    if (!this.hasSyncedMask) {
      this.syncSolidMask();
    }
    return this.solidMask[py * this.width + px] === 1;
  }

  /**
   * Tìm cao độ mặt đất tại hoành độ x.
   */
  public getSurfaceY(x: number, startY: number = 0): number {
    const px = Math.max(0, Math.min(this.width - 1, Math.floor(x)));
    const scanStart = Math.max(0, Math.floor(startY));

    for (let y = scanStart; y < this.height; y += 2) {
      if (this.isSolid(px, y)) {
        let preciseY = y;
        while (preciseY > scanStart && this.isSolid(px, preciseY - 1)) {
          preciseY--;
        }
        return preciseY;
      }
    }

    return this.height; // Vực sâu không có đất
  }

  /**
   * Tính độ nghiêng địa hình theo công thức Mục 3.1:
   * Lấy điểm chạm đất bên trái (x - 6) và bên phải (x + 6):
   * theta_terrain = atan2(y_right - y_left, 12)
   */
  public getTerrainAngle(x: number, currentY: number): number {
    const yLeft = this.getSurfaceY(x - 6, Math.max(0, currentY - 20));
    const yRight = this.getSurfaceY(x + 6, Math.max(0, currentY - 20));

    // Nếu một trong 2 bên không có đất (rơi mép), góc nghiêng là 0
    if (yLeft >= this.height || yRight >= this.height) {
      return 0;
    }

    return Math.atan2(yRight - yLeft, 12);
  }
}
