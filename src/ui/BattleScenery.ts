import { MAP_HEIGHT, MAP_WIDTH } from '../physics/constants';
import type { MapId, WindState } from '../types/game';
import { drawScene } from './SceneArt';

export class BattleScenery {
  renderAmbientWind(ctx: CanvasRenderingContext2D, wind: WindState): void {
    if (wind.speed <= 0.1) return;

    ctx.save();
    const now = Date.now();
    const speedPx = (45 + wind.speed * 55) * wind.direction;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';

    for (let i = 0; i < 14; i++) {
      const seedX = (i * 157) % MAP_WIDTH;
      const y = 70 + ((i * 53) % 440);
      const rawX = (seedX + (now / 1000) * speedPx) % MAP_WIDTH;
      const x = rawX < 0 ? rawX + MAP_WIDTH : rawX;
      const len = (18 + wind.speed * 6) * wind.direction;

      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len * 0.5, y - 3, x + len, y + 1);
      ctx.stroke();
    }
    ctx.restore();
  }

  renderMapBackground(ctx: CanvasRenderingContext2D, mapId: MapId): void {
    if (drawScene(ctx, mapId, MAP_WIDTH, MAP_HEIGHT)) return;
    const now = Date.now();
    if (mapId === 'chicken_island') {
      // 1. ĐẢO GÀ: Trời xanh trong vắt, mặt trời tỏa nắng, mây bồng bềnh & đảo lơ lửng phía xa
      const skyGrad = ctx.createLinearGradient(0, 0, 0, MAP_HEIGHT);
      skyGrad.addColorStop(0, '#0284c7');
      skyGrad.addColorStop(0.55, '#38bdf8');
      skyGrad.addColorStop(1, '#bae6fd');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

      // Mặt trời & tia nắng Đảo Gà
      const sunGrad = ctx.createRadialGradient(300, 120, 20, 300, 120, 140);
      sunGrad.addColorStop(0, 'rgba(254, 249, 195, 0.9)');
      sunGrad.addColorStop(0.35, 'rgba(253, 224, 71, 0.4)');
      sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(300, 120, 140, 0, Math.PI * 2);
      ctx.fill();

      // Đảo đá lơ lửng phía xa có đỉnh cỏ xanh
      const drawFloatingIsland = (ix: number, iy: number, rx: number, ry: number) => {
        ctx.fillStyle = 'rgba(14, 116, 144, 0.32)';
        ctx.beginPath();
        ctx.ellipse(ix, iy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(34, 197, 94, 0.38)';
        ctx.beginPath();
        ctx.ellipse(ix, iy - ry * 0.45, rx * 0.88, ry * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
      };
      drawFloatingIsland(550, 320, 180, 48);
      drawFloatingIsland(1450, 280, 160, 44);

      // Mây trôi nhẹ theo gió
      const drift = (now / 45) % MAP_WIDTH;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      this.drawCloud(ctx, (320 + drift) % (MAP_WIDTH + 180) - 90, 150, 60);
      this.drawCloud(ctx, (1150 + drift * 0.7) % (MAP_WIDTH + 180) - 90, 180, 75);
      this.drawCloud(ctx, (1750 + drift * 0.5) % (MAP_WIDTH + 180) - 90, 140, 55);
    } else if (mapId === 'ancient_castle') {
      // 2. LÂU ĐÀI CỔ: Trời đêm Gothic tím thẫm, sao lấp lánh, Trăng tròn & tháp lâu đài
      const nightGrad = ctx.createLinearGradient(0, 0, 0, MAP_HEIGHT);
      nightGrad.addColorStop(0, '#090d16');
      nightGrad.addColorStop(0.5, '#1e1b4b');
      nightGrad.addColorStop(1, '#312e81');
      ctx.fillStyle = nightGrad;
      ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

      // Sao đêm lấp lánh
      for (let s = 0; s < 35; s++) {
        const sx = (s * 197) % MAP_WIDTH;
        const sy = 35 + ((s * 89) % 340);
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(now / 600 + s));
        ctx.fillStyle = `rgba(254, 249, 195, ${tw})`;
        ctx.beginPath();
        ctx.arc(sx, sy, (s % 2) + 1, 0, Math.PI * 2);
        ctx.fill();
      }

      const moonX = 1450;
      const moonY = 160;
      const moonHalo = ctx.createRadialGradient(moonX, moonY, 30, moonX, moonY, 120);
      moonHalo.addColorStop(0, 'rgba(254, 240, 138, 0.5)');
      moonHalo.addColorStop(0.6, 'rgba(250, 204, 21, 0.16)');
      moonHalo.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = moonHalo;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 120, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(moonX, moonY, 65, 0, Math.PI * 2);
      ctx.fillStyle = '#FEF08A';
      ctx.fill();

      // Bóng tháp lâu đài Gothic phía xa có cửa sổ sáng vàng
      const drawSpire = (sx: number, topY: number, tipY: number) => {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.68)';
        ctx.beginPath();
        ctx.moveTo(sx, MAP_HEIGHT);
        ctx.lineTo(sx, topY);
        ctx.lineTo(sx + 30, tipY);
        ctx.lineTo(sx + 60, topY);
        ctx.lineTo(sx + 60, MAP_HEIGHT);
        ctx.fill();

        ctx.fillStyle = 'rgba(250, 204, 21, 0.45)';
        ctx.fillRect(sx + 23, topY + 25, 14, 22);
      };
      drawSpire(350, 360, 285);
      drawSpire(750, 380, 305);
      drawSpire(1180, 350, 270);
    } else {
      // 3. HẺM NÚI GIÓ: Hoàng hôn sa mạc đỏ rực, Mặt trời lặn & núi Canyon nhiều tầng
      const sunsetGrad = ctx.createLinearGradient(0, 0, 0, MAP_HEIGHT);
      sunsetGrad.addColorStop(0, '#9a3412');
      sunsetGrad.addColorStop(0.4, '#ea580c');
      sunsetGrad.addColorStop(0.75, '#f59e0b');
      sunsetGrad.addColorStop(1, '#fef08a');
      ctx.fillStyle = sunsetGrad;
      ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

      const sunX = 850;
      const sunY = 360;
      const sunHalo = ctx.createRadialGradient(sunX, sunY, 30, sunX, sunY, 150);
      sunHalo.addColorStop(0, 'rgba(254, 240, 138, 0.65)');
      sunHalo.addColorStop(0.5, 'rgba(249, 115, 22, 0.3)');
      sunHalo.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = sunHalo;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 150, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(sunX, sunY, 80, 0, Math.PI * 2);
      ctx.fillStyle = '#FEF08A';
      ctx.fill();

      ctx.fillStyle = 'rgba(120, 53, 15, 0.28)';
      ctx.beginPath();
      ctx.moveTo(0, MAP_HEIGHT);
      ctx.lineTo(0, 440);
      ctx.quadraticCurveTo(500, 340, 1000, 430);
      ctx.quadraticCurveTo(1500, 360, MAP_WIDTH, 430);
      ctx.lineTo(MAP_WIDTH, MAP_HEIGHT);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(120, 53, 15, 0.42)';
      ctx.beginPath();
      ctx.moveTo(0, MAP_HEIGHT);
      ctx.lineTo(0, 500);
      ctx.quadraticCurveTo(450, 400, 900, 470);
      ctx.quadraticCurveTo(1450, 410, MAP_WIDTH, 480);
      ctx.lineTo(MAP_WIDTH, MAP_HEIGHT);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    ctx.beginPath();
    ctx.arc(x - r * 0.7, y + r * 0.1, r * 0.6, 0, Math.PI * 2);
    ctx.arc(x, y, r * 0.85, 0, Math.PI * 2);
    ctx.arc(x + r * 0.8, y + r * 0.1, r * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * Biển nước / Vực sâu tử thần ở đáy bản đồ (Water Hazard Zone)
   */
  renderBottomHazard(ctx: CanvasRenderingContext2D, mapId: string): void {
    const hazardY = MAP_HEIGHT - 55;
    const waveOffset = Math.sin(Date.now() / 250) * 8;

    if (mapId === 'chicken_island') {
      // Biển xanh sóng bọt trắng
      const oceanGrad = ctx.createLinearGradient(0, hazardY, 0, MAP_HEIGHT);
      oceanGrad.addColorStop(0, 'rgba(56, 189, 248, 0.75)');
      oceanGrad.addColorStop(0.3, '#0284c7');
      oceanGrad.addColorStop(1, '#0c4a6e');
      ctx.fillStyle = oceanGrad;

      ctx.beginPath();
      ctx.moveTo(0, MAP_HEIGHT);
      ctx.lineTo(0, hazardY + waveOffset);
      for (let x = 0; x <= MAP_WIDTH; x += 80) {
        ctx.quadraticCurveTo(x + 40, hazardY + waveOffset - 12, x + 80, hazardY + waveOffset);
      }
      ctx.lineTo(MAP_WIDTH, MAP_HEIGHT);
      ctx.closePath();
      ctx.fill();

      // Bọt sóng trắng
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else {
      // Khói sương vực sâu đen huyền bí
      const abyssGrad = ctx.createLinearGradient(0, hazardY, 0, MAP_HEIGHT);
      abyssGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
      abyssGrad.addColorStop(0.5, 'rgba(15, 23, 42, 0.85)');
      abyssGrad.addColorStop(1, '#020617');
      ctx.fillStyle = abyssGrad;
      ctx.fillRect(0, hazardY, MAP_WIDTH, 55);
    }
  }
}
