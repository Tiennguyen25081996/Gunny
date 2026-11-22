import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../physics/constants';

/**
 * Quản lý địa hình phá hủy (Destructible Terrain) của game Gunny.
 * Sử dụng Canvas 2D với globalCompositeOperation = 'destination-out' để khoét hố.
 */
export class Terrain {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width: number;
  private height: number;

  constructor(width: number = CANVAS_WIDTH, height: number = CANVAS_HEIGHT) {
    this.width = width;
    this.height = height;
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;

    const context = this.canvas.getContext('2d', { willReadFrequently: true });
    if (!context) {
      throw new Error('Failed to create 2D context for Terrain');
    }
    this.ctx = context;

    this.generateMap();
  }

  /**
   * Tạo bản đồ địa hình đồi núi uốn lượn đặc trưng phong cách Gunny.
   */
  public generateMap(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Tính toán độ cao địa hình theo dạng sóng
    const baseHeight = this.height * 0.62;
    const points: { x: number; y: number }[] = [];

    for (let x = 0; x <= this.width; x += 15) {
      // Kết hợp nhiều hàm sin để tạo đồi nhấp nhô tự nhiên
      const wave1 = Math.sin(x * 0.005) * 85;
      const wave2 = Math.sin(x * 0.015 + 1.2) * 45;
      const wave3 = Math.cos(x * 0.03 + 0.5) * 20;
      const y = baseHeight + wave1 + wave2 + wave3;
      points.push({ x, y });
    }

    // Vẽ khối đất chính
    ctx.beginPath();
    ctx.moveTo(0, this.height);
    ctx.lineTo(points[0].x, points[0].y);

    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }

    ctx.lineTo(this.width, this.height);
    ctx.closePath();

    // Gradient màu đất Gunny (nâu vàng sang nâu đậm)
    const dirtGradient = ctx.createLinearGradient(0, baseHeight - 120, 0, this.height);
    dirtGradient.addColorStop(0, '#854d0e'); // Lớp đất trên
    dirtGradient.addColorStop(0.3, '#713f12');
    dirtGradient.addColorStop(1, '#451a03'); // Lớp đá sâu bên dưới
    ctx.fillStyle = dirtGradient;
    ctx.fill();

    // Vẽ lớp cỏ xanh mướt trên bề mặt
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#22c55e'; // Màu cỏ tươi
    ctx.stroke();

    // Viền sáng cỏ đỉnh đồi
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#86efac';
    ctx.stroke();
  }

  /**
   * Đào hố nổ trên địa hình khi đạn va chạm (Destructible Terrain).
   */
  public carveCrater(centerX: number, centerY: number, radius: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Kiểm tra tọa độ (x, y) có va chạm với đất hay không.
   */
  public isSolid(x: number, y: number): boolean {
    const px = Math.floor(x);
    const py = Math.floor(y);

    if (px < 0 || px >= this.width || py >= this.height) {
      return false;
    }
    if (py < 0) {
      return false; // Không gian phía trên trời
    }

    try {
      const pixel = this.ctx.getImageData(px, py, 1, 1).data;
      return pixel[3] > 60; // Alpha > 60 xem như là vật cản
    } catch {
      return false;
    }
  }

  /**
   * Tìm tọa độ bề mặt đất tại hoành độ x.
   * Dùng để đặt nhân vật đứng vững trên dốc và rơi xuống đất khi bị đào hố.
   */
  public getSurfaceY(x: number, startY: number = 0): number {
    const px = Math.max(0, Math.min(this.width - 1, Math.floor(x)));
    const scanStart = Math.max(0, Math.floor(startY));

    for (let y = scanStart; y < this.height; y += 2) {
      if (this.isSolid(px, y)) {
        // Tinh chỉnh chính xác từng pixel
        let preciseY = y;
        while (preciseY > scanStart && this.isSolid(px, preciseY - 1)) {
          preciseY--;
        }
        return preciseY;
      }
    }

    return this.height; // Không còn đất (rơi xuống vực chết)
  }

  /**
   * Vẽ địa hình lên Canvas hiển thị chính.
   */
  public render(targetCtx: CanvasRenderingContext2D): void {
    targetCtx.drawImage(this.canvas, 0, 0);
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }
}
