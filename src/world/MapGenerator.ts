import { getArt } from '../ui/SceneArt';
import { Terrain } from './Terrain';
import { MapId } from '../types/game';

/**
 * Trình khởi tạo 3 Bản đồ kinh điển chuẩn Gunny:
 * 1. Đảo Gà (Chicken Island): 2 vách đảo 2 bên, cầu đá mỏng ở giữa trên vực sâu.
 * 2. Lâu Đài Cổ (Ancient Castle): Các bậc thềm và tháp đá nhiều tầng.
 * 3. Hẻm Núi Gió (Windy Canyon): Địa hình đồi núi lượn sóng liên tục.
 */
export class MapGenerator {
  private static textureSoil(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const earth = getArt('earth');
    if (!earth) return;
    const pattern = ctx.createPattern(earth, 'repeat');
    if (!pattern) return;
    ctx.save();
    // Preserve the alpha mask used by collision detection and destructible terrain.
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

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

    MapGenerator.textureSoil(ctx, w, h);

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

    // Viền rêu trên cầu đá & Dây thừng treo dưới gầm cầu Đảo Gà
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#84cc16';
    ctx.beginPath();
    ctx.moveTo(w * 0.35, h * 0.65);
    ctx.quadraticCurveTo(w * 0.5, h * 0.69, w * 0.65, h * 0.65);
    ctx.stroke();

    // Thanh trụ gỗ cầu treo
    ctx.fillStyle = '#78350F';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 1.5;
    for (let bx = w * 0.37; bx <= w * 0.63; bx += 48) {
      const t = (bx - w * 0.35) / (w * 0.3);
      const by = (1 - t) * (1 - t) * h * 0.65 + 2 * (1 - t) * t * h * 0.69 + t * t * h * 0.65;
      ctx.fillRect(bx - 3, by - 4, 6, 18);
      ctx.strokeRect(bx - 3, by - 4, 6, 18);
    }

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

    // Viền đá hoa cương trên đỉnh bệ bắn + Lỗ châu mai & Cờ phướn Lâu Đài
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#d6d3d1';
    ctx.stroke();

    // Lỗ châu mai trên 2 tháp pháo (trái: 0.2..0.35, phải: 0.65..0.8)
    ctx.fillStyle = '#78716c';
    ctx.strokeStyle = '#292524';
    ctx.lineWidth = 2;
    for (const [startR, endR] of [[0.21, 0.34], [0.66, 0.79]]) {
      for (let mx = w * startR; mx < w * endR; mx += 36) {
        ctx.fillRect(mx, h * 0.46 - 14, 20, 14);
        ctx.strokeRect(mx, h * 0.46 - 14, 20, 14);
      }
    }

    // Đuốc lửa vàng ấm trên mặt thành trung tâm
    for (const tx of [w * 0.42, w * 0.58]) {
      ctx.fillStyle = '#78350F';
      ctx.fillRect(tx - 3, h * 0.62 - 22, 6, 22);
      ctx.beginPath();
      ctx.arc(tx, h * 0.62 - 26, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#F97316';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(tx, h * 0.62 - 27, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#FEF08A';
      ctx.fill();
    }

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

    MapGenerator.textureSoil(ctx, w, h);

    // Các dải tầng địa chất chỉ nằm trong phần đất.
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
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

    ctx.restore();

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

    // Đá cuội & xương rồng sa mạc trang trí trên bề mặt đồi
    for (let i = 4; i < points.length - 4; i += 14) {
      const pt = points[i];
      ctx.fillStyle = '#15803d';
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(pt.x - 4, pt.y - 24, 8, 22, 4);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(pt.x - 10, pt.y - 18, 6, 9, 3);
      ctx.roundRect(pt.x + 4, pt.y - 16, 6, 8, 3);
      ctx.fill();
    }

    ctx.restore();
  }
}
