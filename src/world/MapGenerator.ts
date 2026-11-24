import { Terrain } from './Terrain';
import { MapId } from '../types/game';

/**
 * Trình khởi tạo 3 Bản đồ kinh điển chuẩn Gunny:
 * 1. Đảo Gà (Chicken Island): 2 vách đảo 2 bên, cầu đá mỏng ở giữa trên vực sâu.
 * 2. Lâu Đài Cổ (Ancient Castle): Các bậc thềm và tháp đá nhiều tầng.
 * 3. Hẻm Núi Gió (Windy Canyon): Địa hình đồi núi lượn sóng liên tục.
 */
export class MapGenerator {
  public static generate(terrain: Terrain, mapId: MapId): void {
    terrain.clear();
    const ctx = terrain.getContext();
    const w = terrain.width;
    const h = terrain.height;

    switch (mapId) {
      case 'chicken_island':
        MapGenerator.generateChickenIsland(ctx, w, h);
        break;
      case 'ancient_castle':
        MapGenerator.generateAncientCastle(ctx, w, h);
        break;
      case 'windy_canyon':
      default:
        MapGenerator.generateWindyCanyon(ctx, w, h);
        break;
    }
  }

  /**
   * 1. Đảo Gà (Chicken Island):
   * Hai vách đảo lớn 2 bên, ở giữa có một cây cầu đất mỏng bắc ngang vực sâu tử thần.
   */
  private static generateChickenIsland(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.save();

    // Vách đảo trái
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.52);
    ctx.bezierCurveTo(w * 0.15, h * 0.48, w * 0.28, h * 0.56, w * 0.36, h * 0.65);
    ctx.lineTo(w * 0.36, h);
    ctx.closePath();

    const dirtGradLeft = ctx.createLinearGradient(0, h * 0.45, 0, h);
    dirtGradLeft.addColorStop(0, '#854d0e');
    dirtGradLeft.addColorStop(1, '#3f2008');
    ctx.fillStyle = dirtGradLeft;
    ctx.fill();

    // Vách đảo phải
    ctx.beginPath();
    ctx.moveTo(w * 0.64, h);
    ctx.lineTo(w * 0.64, h * 0.65);
    ctx.bezierCurveTo(w * 0.72, h * 0.56, w * 0.85, h * 0.48, w, h * 0.52);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = dirtGradLeft;
    ctx.fill();

    // Cây cầu đá mỏng bắc qua vực sâu (rộng 20px)
    ctx.beginPath();
    ctx.moveTo(w * 0.35, h * 0.65);
    ctx.quadraticCurveTo(w * 0.5, h * 0.69, w * 0.65, h * 0.65);
    ctx.lineTo(w * 0.65, h * 0.675);
    ctx.quadraticCurveTo(w * 0.5, h * 0.715, w * 0.35, h * 0.675);
    ctx.closePath();

    ctx.fillStyle = '#78716c';
    ctx.fill();

    // Viền cỏ xanh trên các vách đảo
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#22c55e';

    ctx.beginPath();
    ctx.moveTo(0, h * 0.52);
    ctx.bezierCurveTo(w * 0.15, h * 0.48, w * 0.28, h * 0.56, w * 0.36, h * 0.65);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(w * 0.64, h * 0.65);
    ctx.bezierCurveTo(w * 0.72, h * 0.56, w * 0.85, h * 0.48, w, h * 0.52);
    ctx.stroke();

    // Hoa cúc trắng nhỏ trên thảm cỏ Đảo Gà (Daisy Flowers)
    const flowerXs = [60, 140, 220, 310, w * 0.69, w * 0.78, w * 0.87, w * 0.95];
    flowerXs.forEach((fx) => {
      const fy = fx < w * 0.5 ? h * 0.51 + Math.sin(fx * 0.02) * 20 : h * 0.54 + Math.sin(fx * 0.02) * 20;
      // 4 cánh trắng
      ctx.fillStyle = '#FFFFFF';
      for (let a = 0; a < 4; a++) {
        const rad = (a * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(rad) * 3, fy + Math.sin(rad) * 3, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Nhụy vàng
      ctx.beginPath();
      ctx.arc(fx, fy, 2, 0, Math.PI * 2);
      ctx.fillStyle = '#FACC15';
      ctx.fill();
    });

    // Viền rêu trên cầu đá
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#84cc16';
    ctx.beginPath();
    ctx.moveTo(w * 0.35, h * 0.65);
    ctx.quadraticCurveTo(w * 0.5, h * 0.69, w * 0.65, h * 0.65);
    ctx.stroke();

    ctx.restore();
  }

  /**
   * 2. Lâu Đài Cổ (Ancient Castle):
   * Tường thành nhiều tầng, tháp pháo và các bệ bắn bậc thang.
   */
  private static generateAncientCastle(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.save();

    // Khối đất nền gạch đá
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.58);
    // Bậc tháp trái
    ctx.lineTo(w * 0.2, h * 0.58);
    ctx.lineTo(w * 0.2, h * 0.46);
    ctx.lineTo(w * 0.35, h * 0.46);
    // Bãi trung tâm
    ctx.lineTo(w * 0.35, h * 0.62);
    ctx.lineTo(w * 0.65, h * 0.62);
    // Bậc tháp phải
    ctx.lineTo(w * 0.65, h * 0.46);
    ctx.lineTo(w * 0.8, h * 0.46);
    ctx.lineTo(w * 0.8, h * 0.58);
    ctx.lineTo(w, h * 0.58);
    ctx.lineTo(w, h);
    ctx.closePath();

    const castleGrad = ctx.createLinearGradient(0, h * 0.4, 0, h);
    castleGrad.addColorStop(0, '#57534e');
    castleGrad.addColorStop(1, '#1c1917');
    ctx.fillStyle = castleGrad;
    ctx.fill();

    // Hoa văn gạch đá lâu đài (Masonry Stone Lines)
    ctx.strokeStyle = 'rgba(28, 25, 23, 0.45)';
    ctx.lineWidth = 2;
    for (let gy = h * 0.48; gy < h; gy += 32) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();

      const offset = (Math.floor(gy / 32) % 2) * 30;
      for (let gx = offset; gx < w; gx += 60) {
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx, gy + 32);
        ctx.stroke();
      }
    }

    // Viền đá hoa cương trên đỉnh bệ bắn
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#d6d3d1';
    ctx.stroke();

    ctx.restore();
  }

  /**
   * 3. Hẻm Núi Gió (Windy Canyon):
   * Các ngọn đồi uốn lượn liên tục nhiều thung lũng.
   */
  private static generateWindyCanyon(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.save();
    const baseHeight = h * 0.62;
    const points: { x: number; y: number }[] = [];

    for (let x = 0; x <= w; x += 15) {
      const wave1 = Math.sin(x * 0.0035) * 110;
      const wave2 = Math.sin(x * 0.009 + 1.2) * 60;
      const wave3 = Math.cos(x * 0.02 + 0.5) * 30;
      points.push({ x, y: baseHeight + wave1 + wave2 + wave3 });
    }

    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();

    const dirtGrad = ctx.createLinearGradient(0, baseHeight - 150, 0, h);
    dirtGrad.addColorStop(0, '#92400e');
    dirtGrad.addColorStop(0.4, '#78350f');
    dirtGrad.addColorStop(1, '#451a03');
    ctx.fillStyle = dirtGrad;
    ctx.fill();

    // Các dải tầng địa chất hẻm núi (Geological Strata Layers)
    ctx.strokeStyle = 'rgba(180, 83, 9, 0.4)';
    ctx.lineWidth = 4;
    for (let sy = baseHeight; sy < h; sy += 45) {
      ctx.beginPath();
      ctx.moveTo(0, sy);
      for (let x = 0; x <= w; x += 60) {
        ctx.lineTo(x, sy + Math.sin(x * 0.008) * 15);
      }
      ctx.stroke();
    }

    // Viền cỏ
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.lineWidth = 16;
    ctx.strokeStyle = '#16a34a';
    ctx.stroke();

    ctx.lineWidth = 4;
    ctx.strokeStyle = '#4ade80';
    ctx.stroke();

    ctx.restore();
  }
}
