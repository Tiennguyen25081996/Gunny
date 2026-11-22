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

    // Viền gạch đá trang trí
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#a8a29e';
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
