import { Player } from '../entities/Player';
import { Wind, GamePhase } from '../types/game';
import { Terrain } from '../terrain/Terrain';

/**
 * Hiển thị toàn bộ giao diện HUD (Heads-Up Display) đặc trưng Gunny:
 * - La bàn gió (Wind compass)
 * - Thước đo góc (Protractor)
 * - Thanh chia lực 0 - 100 (Power meter)
 * - Đồng hồ đếm ngược lượt (Timer)
 * - Bảng Minimap góc chiến trường
 */
export class HUD {
  public render(
    ctx: CanvasRenderingContext2D,
    activePlayer: Player,
    players: Player[],
    wind: Wind,
    turnTimer: number,
    phase: GamePhase,
    chargingPower: number,
    terrain: Terrain,
    winner: Player | null
  ): void {
    this.renderWind(ctx, wind);
    this.renderTurnTimer(ctx, turnTimer, activePlayer);
    this.renderProtractor(ctx, activePlayer);
    this.renderPowerBar(ctx, chargingPower, activePlayer);
    this.renderMinimap(ctx, terrain, players);

    if (phase === 'game_over' && winner) {
      this.renderGameOver(ctx, winner);
    }
  }

  /**
   * 1. La bàn gió tại vị trí trên cùng chính giữa màn hình.
   */
  private renderWind(ctx: CanvasRenderingContext2D, wind: Wind): void {
    ctx.save();
    const cx = 600;
    const cy = 38;

    // Khung nền gió
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - 100, cy - 24, 200, 48, 8);
    ctx.fill();
    ctx.stroke();

    // Tiêu đề & Cường độ gió
    ctx.font = 'bold 12px sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'center';
    ctx.fillText('GIÓ CHIẾN TRƯỜNG', cx, cy - 8);

    // Mũi tên hướng gió & Số đo
    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = '#38bdf8';
    const arrow = wind.direction === 1 ? '→' : '←';
    ctx.fillText(`${arrow} ${wind.speed.toFixed(1)} ${arrow}`, cx, cy + 14);

    ctx.restore();
  }

  /**
   * 2. Đồng hồ đếm ngược thời gian lượt chơi.
   */
  private renderTurnTimer(ctx: CanvasRenderingContext2D, timer: number, activePlayer: Player): void {
    ctx.save();
    const cx = 600;
    const cy = 96;

    // Vòng tròn thời gian
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fillStyle = timer <= 5 ? 'rgba(239, 68, 68, 0.9)' : 'rgba(15, 23, 42, 0.85)';
    ctx.fill();
    ctx.strokeStyle = timer <= 5 ? '#fca5a5' : '#facc15';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.font = 'bold 16px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.ceil(timer)}`, cx, cy);

    // Banner hiển thị người chơi hiện tại
    ctx.font = 'bold 13px sans-serif';
    ctx.fillStyle = activePlayer.color;
    ctx.fillText(`Lượt: ${activePlayer.name}`, cx, cy + 34);

    ctx.restore();
  }

  /**
   * 3. Thước đo góc (Protractor) đặt ngay tại nhân vật đang bắn.
   */
  private renderProtractor(ctx: CanvasRenderingContext2D, player: Player): void {
    if (!player.isAlive) return;

    ctx.save();
    const px = player.x;
    const py = player.y;
    const radius = 60;
    const dir = player.facing === 'right' ? 1 : -1;

    // Cung tròn thước đo góc
    ctx.beginPath();
    if (player.facing === 'right') {
      ctx.arc(px, py, radius, -Math.PI / 2, 0, false);
    } else {
      ctx.arc(px, py, radius, -Math.PI, -Math.PI / 2, false);
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Vạch chia độ chuẩn: 30, 45, 60, 75
    const marks = [20, 30, 45, 60, 75];
    ctx.font = '9px sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.textAlign = 'center';

    for (const deg of marks) {
      const rad = (deg * Math.PI) / 180;
      const mx = px + Math.cos(rad) * radius * dir;
      const my = py - Math.sin(rad) * radius;
      ctx.beginPath();
      ctx.arc(mx, my, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hiển thị số đo góc ngắm lớn
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = '#facc15';
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 4;
    ctx.fillText(`${Math.round(player.angle)}°`, px + dir * 42, py - 38);

    ctx.restore();
  }

  /**
   * 4. Thanh nạp lực chia 100 vạch chuẩn Gunny (Power Bar).
   */
  private renderPowerBar(
    ctx: CanvasRenderingContext2D,
    chargingPower: number,
    activePlayer: Player
  ): void {
    ctx.save();
    const barWidth = 460;
    const barHeight = 22;
    const x = 600 - barWidth / 2;
    const y = 650;

    // Khung nền
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - 4, y - 4, barWidth + 8, barHeight + 8, 6);
    ctx.fill();
    ctx.stroke();

    // Vạch năng lượng đang nạp
    const powerToShow = chargingPower > 0 ? chargingPower : activePlayer.power;
    if (powerToShow > 0) {
      const fillWidth = (powerToShow / 100) * barWidth;
      const gradient = ctx.createLinearGradient(x, y, x + barWidth, y);
      gradient.addColorStop(0, '#38bdf8');
      gradient.addColorStop(0.5, '#eab308');
      gradient.addColorStop(1, '#ef4444');

      ctx.fillStyle = gradient;
      ctx.fillRect(x, y, fillWidth, barHeight);
    }

    // Các vạch chia lực (Mỗi 10 lực có vạch dài, mỗi 5 lực có vạch ngắn)
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';

    for (let p = 0; p <= 100; p += 5) {
      const vx = x + (p / 100) * barWidth;
      const isMajor = p % 10 === 0;

      ctx.beginPath();
      ctx.moveTo(vx, y + barHeight);
      ctx.lineTo(vx, y + barHeight - (isMajor ? 8 : 4));
      ctx.strokeStyle = isMajor ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();

      if (isMajor && p % 20 === 0) {
        ctx.fillText(`${p}`, vx, y - 6);
      }
    }

    // Nhãn hiển thị lực hiện tại
    ctx.font = 'bold 12px sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'right';
    ctx.fillText(`LỰC: ${Math.round(powerToShow)} / 100`, x + barWidth, y + barHeight + 16);

    // Thể lực di chuyển (Stamina)
    ctx.textAlign = 'left';
    ctx.fillStyle = '#4ade80';
    ctx.fillText(`Thể lực: ${Math.round(activePlayer.stamina)} / 100`, x, y + barHeight + 16);

    ctx.restore();
  }

  /**
   * 5. Minimap thu nhỏ toàn cảnh chiến trường.
   */
  private renderMinimap(
    ctx: CanvasRenderingContext2D,
    terrain: Terrain,
    players: Player[]
  ): void {
    ctx.save();
    const mmWidth = 140;
    const mmHeight = 75;
    const mmX = 1200 - mmWidth - 14;
    const mmY = 14;

    // Khung nền Minimap
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(mmX, mmY, mmWidth, mmHeight, 6);
    ctx.fill();
    ctx.stroke();

    // Vẽ thu nhỏ địa hình lên minimap
    ctx.drawImage(terrain.getCanvas(), mmX, mmY, mmWidth, mmHeight);

    // Vẽ vị trí các người chơi dạng chấm sáng
    for (const p of players) {
      if (!p.isAlive) continue;
      const dotX = mmX + (p.x / 1200) * mmWidth;
      const dotY = mmY + (p.y / 700) * mmHeight;

      ctx.beginPath();
      ctx.arc(dotX, dotY, 3, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * 6. Thông báo kết thúc trận đấu.
   */
  private renderGameOver(ctx: CanvasRenderingContext2D, winner: Player): void {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.fillRect(0, 0, 1200, 700);

    ctx.textAlign = 'center';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillStyle = '#facc15';
    ctx.shadowColor = '#b45309';
    ctx.shadowBlur = 15;
    ctx.fillText('CHIẾN THẮNG HUYỀN THOẠI!', 600, 320);

    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = winner.color;
    ctx.shadowBlur = 5;
    ctx.fillText(`Chúc mừng ${winner.name} đã đánh bại đối thủ!`, 600, 375);

    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('Nhấn phím [ R ] để bắt đầu trận đấu mới', 600, 425);
    ctx.restore();
  }
}
