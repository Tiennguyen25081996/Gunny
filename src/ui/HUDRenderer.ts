import { Character } from '../entities/Character';
import { WindState, GamePhase, ItemId } from '../types/game';
import { Terrain } from '../world/Terrain';
import { Camera } from '../core/Camera';
import { WEAPONS_DATA } from '../data/weapons';
import { ITEMS_DATA } from '../data/items';
import { TurnComboState } from '../systems/ItemSystem';
import { UIAssetManager } from './uiAssets';
import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT, MAP_WIDTH, MAP_HEIGHT } from '../physics/constants';

export interface BattleLogEntry {
  tag: string;
  text: string;
  color: string;
  time: number;
}

/**
 * HUDRenderer.ts - Toàn bộ hệ thống giao diện HUD phong cách Flash Game Gunny / DDTank (2009-2012):
 * - Glossy Cartoon Skeuomorphism: Gradient 3 điểm dừng, viền kim loại nổi 3D, bóng kính nửa trên.
 * - CẤM DÙNG EMOJI: 100% Icon đạo cụ và nút bấm dùng bộ SVG thủ công từ UIAssetManager.
 * - Chữ số in đậm bo tròn với viền đen sắc nét chuẩn Flash (-webkit-text-stroke / strokeText).
 * - Vòng tròn góc bắn hiển thị dải cung xanh lá xoay theo độ nghiêng địa hình theo thời gian thực.
 */
export class HUDRenderer {
  private assetManager: UIAssetManager;

  constructor() {
    this.assetManager = UIAssetManager.getInstance();
  }

  public render(
    ctx: CanvasRenderingContext2D,
    activeChar: Character,
    characters: Character[],
    turnOrder: Character[],
    wind: WindState,
    turnTimer: number,
    phase: GamePhase,
    chargingPower: number,
    combo: TurnComboState,
    terrain: Terrain,
    camera: Camera,
    turnBannerTimer?: number,
    battleLogs?: BattleLogEntry[]
  ): void {
    ctx.save();

    // 1. Top Bar: Khung Gió, Đồng hồ Lượt & Thẻ Đội
    this.renderTopBar(ctx, wind, turnTimer, turnOrder, characters);

    // 2. Minimap (220 x 110 px) Khung kim loại đồng cổ
    this.renderMinimap(ctx, terrain, characters, camera);

    // 3. Bảng Nhật Ký Chiến Trường (Combat Log)
    if (phase !== 'lobby' && phase !== 'game_over' && battleLogs && battleLogs.length > 0) {
      this.renderCombatLog(ctx, battleLogs);
    }

    // 4. Bottom Control HUD: Góc bắn, Thanh Lực 10 vạch có Last Power Marker, Lưới đạo cụ
    if (phase !== 'lobby' && phase !== 'game_over') {
      this.renderBottomHUD(ctx, activeChar, chargingPower, combo);
    }

    // 5. Banner Thông báo Lượt Flash trượt ngang màn hình
    if (turnBannerTimer && turnBannerTimer > 0 && phase !== 'lobby' && phase !== 'game_over') {
      this.renderTurnBanner(ctx, activeChar, turnBannerTimer);
    }

    ctx.restore();
  }

  /**
   * 1. Top Bar: Bảng gió hoàng kim Gunny, đồng hồ lượt quả lắc và thẻ máu 2 đội.
   */
  private renderTopBar(
    ctx: CanvasRenderingContext2D,
    wind: WindState,
    turnTimer: number,
    turnOrder: Character[],
    characters: Character[]
  ): void {
    const cx = VIEWPORT_WIDTH / 2;
    const cy = 34;

    // A. Khung Bảng Gió Hoàng Kim Gunny (Glossy Metallic Plaque)
    const plaqueW = 220;
    const plaqueH = 48;
    const px = cx - plaqueW / 2;
    const py = cy - plaqueH / 2;

    // Viền kim loại 3D ngoài cùng #2B180A
    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(px - 3, py - 3, plaqueW + 6, plaqueH + 6, 12);
    ctx.fill();

    // Khung kim loại vàng đồng beveled 3-stop gradient
    const goldGrad = ctx.createLinearGradient(px, py, px, py + plaqueH);
    goldGrad.addColorStop(0, '#FEF08A');
    goldGrad.addColorStop(0.3, '#EAB308');
    goldGrad.addColorStop(0.7, '#B45309');
    goldGrad.addColorStop(1, '#78350F');
    ctx.fillStyle = goldGrad;
    ctx.beginPath();
    ctx.roundRect(px, py, plaqueW, plaqueH, 10);
    ctx.fill();

    // Lòng bảng màu xanh ngọc đậm (Flash Classic Inlay)
    const innerW = plaqueW - 10;
    const innerH = plaqueH - 10;
    const innerGrad = ctx.createLinearGradient(px + 5, py + 5, px + 5, py + 5 + innerH);
    innerGrad.addColorStop(0, '#0F172A');
    innerGrad.addColorStop(0.5, '#1E293B');
    innerGrad.addColorStop(1, '#090D16');
    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.roundRect(px + 5, py + 5, innerW, innerH, 8);
    ctx.fill();

    // Lớp bóng kính nửa trên (Glossy Top Highlight)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.roundRect(px + 5, py + 5, innerW, innerH / 2, [8, 8, 0, 0]);
    ctx.fill();

    // Hiệu ứng dòng gió động (Animated Wind Breeze Streams)
    if (wind.speed > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(px + 5, py + 5, innerW, innerH, 8);
      ctx.clip();

      const flowSpeed = wind.direction * (0.04 * wind.speed + 0.02);
      const flowOffset = (Date.now() * flowSpeed) % 40;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 1.4;

      for (let sx = -40; sx < innerW + 40; sx += 24) {
        const streamX = px + 5 + ((sx + flowOffset + 600) % (innerW + 40));
        ctx.beginPath();
        ctx.moveTo(streamX, py + 28);
        ctx.quadraticCurveTo(streamX + 8 * wind.direction, py + 24, streamX + 16 * wind.direction, py + 29);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Tiêu đề HƯỚNG GIÓ rõ ràng
    ctx.font = 'bold 11px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 3;
    const isWindRight = wind.direction === 1;
    const windDirectionLabel = isWindRight ? 'GIÓ PHẢI (THUẬN) ▶' : '◀ GIÓ TRÁI (NGƯỢC)';
    ctx.strokeText(windDirectionLabel, cx, py + 14);
    ctx.fillStyle = isWindRight ? '#38BDF8' : '#F59E0B';
    ctx.fillText(windDirectionLabel, cx, py + 14);

    // Mũi tên Gió 3D & Số đo gió (Được vẽ bằng SVG thủ công, CẤM EMOJI)
    const arrowW = 34;
    const arrowH = 22;

    if (isWindRight) {
      this.assetManager.drawIcon(ctx, 'wind_arrow', cx - 65, py + 18, arrowW, arrowH, false);
      this.assetManager.drawIcon(ctx, 'wind_arrow', cx + 32, py + 18, arrowW, arrowH, false);
    } else {
      this.assetManager.drawIcon(ctx, 'wind_arrow', cx - 65, py + 18, arrowW, arrowH, true);
      this.assetManager.drawIcon(ctx, 'wind_arrow', cx + 32, py + 18, arrowW, arrowH, true);
    }

    // Số đo gió cực lớn nổi bật chính giữa
    ctx.font = 'bold 24px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 4.5;
    ctx.strokeText(`${wind.speed.toFixed(1)} m/s`, cx, py + 37);
    ctx.fillStyle = '#FEF08A';
    ctx.fillText(`${wind.speed.toFixed(1)} m/s`, cx, py + 37);

    // B. Đồng hồ đếm ngược lượt (Turn Timer Pocket Watch)
    const timerY = cy + 50;
    const isWarning = turnTimer <= 5;
    const r = 26;

    // Khi cảnh báo <= 5s: hiệu ứng hào quang đỏ rực nhịp tim nhấp nháy
    if (isWarning) {
      const pulse = 1 + 0.12 * Math.sin(Date.now() / 90);
      ctx.beginPath();
      ctx.arc(cx, timerY, (r + 8) * pulse, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.4)';
      ctx.fill();
    }

    // Viền kim loại đồng ngoài
    ctx.beginPath();
    ctx.arc(cx, timerY, r + 4, 0, Math.PI * 2);
    ctx.fillStyle = '#2B180A';
    ctx.fill();

    // Khung vàng đồng
    ctx.beginPath();
    ctx.arc(cx, timerY, r, 0, Math.PI * 2);
    ctx.fillStyle = goldGrad;
    ctx.fill();

    // Lòng đồng hồ (Đỏ rực nhấp nháy khi <= 5s)
    ctx.beginPath();
    ctx.arc(cx, timerY, r - 3, 0, Math.PI * 2);
    ctx.fillStyle = isWarning ? (Math.sin(Date.now() / 120) > 0 ? '#DC2626' : '#991B1B') : '#0F172A';
    ctx.fill();

    // Vành tiến trình đếm ngược hình cung (Circular Timer Arc)
    const progressRatio = Math.max(0, Math.min(1, turnTimer / 20));
    ctx.beginPath();
    ctx.arc(cx, timerY, r - 3, -Math.PI / 2, -Math.PI / 2 + progressRatio * Math.PI * 2, false);
    ctx.strokeStyle = isWarning ? '#FEF08A' : '#38BDF8';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Bóng kính đồng hồ
    ctx.beginPath();
    ctx.ellipse(cx, timerY - 7, r - 6, 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fill();

    // Số giây đếm ngược cực rõ ràng
    ctx.font = 'bold 22px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 4.5;
    ctx.strokeText(`${Math.ceil(turnTimer)}`, cx, timerY + 1);
    ctx.fillStyle = isWarning ? '#FEF08A' : '#FFFFFF';
    ctx.fillText(`${Math.ceil(turnTimer)}`, cx, timerY + 1);
    ctx.textBaseline = 'alphabetic';

    // C. Thẻ Đội Đỏ (Trái) & Đội Xanh (Phải)
    const team1Chars = characters.filter((c) => c.team === 1);
    const team2Chars = characters.filter((c) => c.team === 2);
    const cardW = 200;
    this.renderGlossyTeamCard(ctx, 16, 14, cardW, 'ĐỘI ĐỎ', '#EF4444', team1Chars);
    const team2X = VIEWPORT_WIDTH - 214 - cardW - 12;
    this.renderGlossyTeamCard(ctx, team2X, 14, cardW, 'ĐỘI XANH', '#3B82F6', team2Chars);

    // D. Hàng đợi Delay Queue (Turn Order)
    this.renderTurnQueue(ctx, cx, timerY + 34, turnOrder);

    // E. Nút Về Sảnh (Exit to Lobby) & Nút Âm Thanh (Sound Toggle) - DÙNG SVG THỦ CÔNG
    const exitGrad = ctx.createLinearGradient(16, 72, 16, 98);
    exitGrad.addColorStop(0, '#475569');
    exitGrad.addColorStop(0.5, '#334155');
    exitGrad.addColorStop(1, '#1E293B');
    ctx.fillStyle = exitGrad;
    ctx.beginPath();
    ctx.roundRect(16, 72, 96, 26, 6);
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    this.assetManager.drawIcon(ctx, 'icon_exit', 22, 75, 20, 20);
    ctx.font = 'bold 11px Impact, sans-serif';
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'left';
    ctx.fillText('VỀ SẢNH', 48, 89);

    const muteX = VIEWPORT_WIDTH - 220 - 110;
    const muteGrad = ctx.createLinearGradient(muteX, 72, muteX, 98);
    muteGrad.addColorStop(0, '#0284C7');
    muteGrad.addColorStop(0.5, '#0369A1');
    muteGrad.addColorStop(1, '#0C4A6E');
    ctx.fillStyle = muteGrad;
    ctx.beginPath();
    ctx.roundRect(muteX, 72, 96, 26, 6);
    ctx.fill();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    this.assetManager.drawIcon(ctx, 'sound_on', muteX + 8, 75, 20, 20);
    ctx.font = 'bold 11px Impact, sans-serif';
    ctx.fillStyle = '#38BDF8';
    ctx.textAlign = 'left';
    ctx.fillText('ÂM THANH', muteX + 34, 89);
  }

  private renderGlossyTeamCard(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    cardW: number,
    title: string,
    teamColor: string,
    teamChars: Character[]
  ): void {
    const isMulti = teamChars.length > 1;
    const cardH = isMulti ? 68 : 54;

    // Viền đậm #2B180A
    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(x - 2, y - 2, cardW + 4, cardH + 4, 8);
    ctx.fill();

    // Khung kim loại vát
    const cardGrad = ctx.createLinearGradient(x, y, x, y + cardH);
    cardGrad.addColorStop(0, '#475569');
    cardGrad.addColorStop(0.5, '#1E293B');
    cardGrad.addColorStop(1, '#0F172A');
    ctx.fillStyle = cardGrad;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 6);
    ctx.fill();

    // Viền sáng màu đội
    ctx.strokeStyle = teamColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Bóng kính
    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH / 2, [6, 6, 0, 0]);
    ctx.fill();

    // Tên đội + Đốm màu đội
    ctx.beginPath();
    ctx.arc(x + 14, y + 14, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = teamColor;
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = 'bold 12px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 3;
    ctx.strokeText(title, x + 24, y + 18);
    ctx.fillStyle = teamColor;
    ctx.fillText(title, x + 24, y + 18);

    // Thanh máu các nhân vật kèm số HP cụ thể
    for (let i = 0; i < teamChars.length; i++) {
      const c = teamChars[i];
      const barY = isMulti ? y + 26 + i * 19 : y + 26;
      const barH = isMulti ? 13 : 16;
      const barW = cardW - 16;
      const hpRatio = Math.max(0, Math.min(1, c.hp / c.maxHp));
      const bx = x + 8;

      // Khung rãnh máu
      ctx.fillStyle = '#090D16';
      ctx.beginPath();
      ctx.roundRect(bx - 1, barY - 1, barW + 2, barH + 2, 3);
      ctx.fill();
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Dải máu bóng kính
      const hpGrad = ctx.createLinearGradient(bx, barY, bx, barY + barH);
      if (hpRatio > 0.5) {
        hpGrad.addColorStop(0, '#86EFAC');
        hpGrad.addColorStop(0.4, '#22C55E');
        hpGrad.addColorStop(1, '#15803D');
      } else if (hpRatio > 0.25) {
        hpGrad.addColorStop(0, '#FEF08A');
        hpGrad.addColorStop(0.4, '#EAB308');
        hpGrad.addColorStop(1, '#A16207');
      } else {
        hpGrad.addColorStop(0, '#FCA5A5');
        hpGrad.addColorStop(0.4, '#EF4444');
        hpGrad.addColorStop(1, '#991B1B');
      }

      ctx.fillStyle = hpGrad;
      ctx.beginPath();
      ctx.roundRect(bx, barY, barW * hpRatio, barH, 2);
      ctx.fill();

      // Vạch bóng kính trên máu
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.fillRect(bx, barY, barW * hpRatio, barH / 2);

      // Tên nhân vật & Chỉ số HP hiển thị trực tiếp cực kỳ rõ nét
      ctx.font = 'bold 10px Impact, "Arial Black", sans-serif';
      ctx.textAlign = 'left';
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 2.5;
      const nameWithEnhance = c.enhanceLevel > 0 ? `${c.name} (+${c.enhanceLevel})` : c.name;
      ctx.strokeText(nameWithEnhance, bx + 4, barY + barH - 3);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(nameWithEnhance, bx + 4, barY + barH - 3);

      ctx.textAlign = 'right';
      const hpText = `${Math.ceil(c.hp)}/${c.maxHp} HP`;
      ctx.strokeText(hpText, bx + barW - 4, barY + barH - 3);
      ctx.fillStyle = hpRatio <= 0.25 ? '#FEF08A' : '#FFFFFF';
      ctx.fillText(hpText, bx + barW - 4, barY + barH - 3);
    }
  }

  private renderTurnQueue(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    turnOrder: Character[]
  ): void {
    ctx.font = 'bold 11px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    const queueStr = turnOrder
      .slice(0, 3)
      .map((c, idx) => `${idx + 1}. ${c.name} (${c.delay})`)
      .join('   |   ');

    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 3;
    ctx.strokeText(queueStr, cx, cy);
    ctx.fillStyle = '#FEF08A';
    ctx.fillText(queueStr, cx, cy);
  }

  /**
   * 2. Minimap (220 x 110 px) Khung kim loại viền đồng cổ điển Gunny.
   */
  private renderMinimap(
    ctx: CanvasRenderingContext2D,
    terrain: Terrain,
    characters: Character[],
    camera: Camera
  ): void {
    const mmW = 220;
    const mmH = 110;
    const mmX = VIEWPORT_WIDTH - mmW - 14;
    const mmY = 14;

    // Viền đậm ngoài cùng
    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(mmX - 4, mmY - 4, mmW + 8, mmH + 8, 8);
    ctx.fill();

    // Khung kim loại vàng đồng
    const goldGrad = ctx.createLinearGradient(mmX, mmY, mmX, mmY + mmH);
    goldGrad.addColorStop(0, '#FDE047');
    goldGrad.addColorStop(0.4, '#B45309');
    goldGrad.addColorStop(1, '#78350F');
    ctx.fillStyle = goldGrad;
    ctx.beginPath();
    ctx.roundRect(mmX - 2, mmY - 2, mmW + 4, mmH + 4, 6);
    ctx.fill();

    // 4 Đinh tán kim loại 4 góc (Rivets)
    this.drawRivet(ctx, mmX + 3, mmY + 3);
    this.drawRivet(ctx, mmX + mmW - 3, mmY + 3);
    this.drawRivet(ctx, mmX + 3, mmY + mmH - 3);
    this.drawRivet(ctx, mmX + mmW - 3, mmY + mmH - 3);

    // Lòng bản đồ nền tối
    ctx.fillStyle = '#090D16';
    ctx.fillRect(mmX, mmY, mmW, mmH);

    // Lưới radar Gunny mờ
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 1;
    for (let x = mmX + 22; x < mmX + mmW; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, mmY);
      ctx.lineTo(x, mmY + mmH);
      ctx.stroke();
    }
    for (let y = mmY + 22; y < mmY + mmH; y += 22) {
      ctx.beginPath();
      ctx.moveTo(mmX, y);
      ctx.lineTo(mmX + mmW, y);
      ctx.stroke();
    }

    // Vẽ thu nhỏ địa hình thực tế
    ctx.drawImage(terrain.getCanvas(), mmX, mmY, mmW, mmH);

    // Quét Radar 360 độ (Radar Sweep Line)
    const sweepAngle = (Date.now() / 1400) % (Math.PI * 2);
    const radarCenterX = mmX + mmW / 2;
    const radarCenterY = mmY + mmH / 2;
    const radarRadius = Math.max(mmW, mmH);

    ctx.save();
    ctx.beginPath();
    ctx.rect(mmX, mmY, mmW, mmH);
    ctx.clip();

    ctx.beginPath();
    ctx.moveTo(radarCenterX, radarCenterY);
    ctx.lineTo(
      radarCenterX + Math.cos(sweepAngle) * radarRadius,
      radarCenterY + Math.sin(sweepAngle) * radarRadius
    );
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Chấm người chơi dạng đốm sáng Radar có vòng tròn tỏa
    const pingRatio = (Date.now() % 1200) / 1200;
    for (const c of characters) {
      if (!c.isAlive) continue;
      const dotX = mmX + (c.x / MAP_WIDTH) * mmW;
      const dotY = mmY + (c.y / MAP_HEIGHT) * mmH;

      // Vòng sóng radar lan tỏa từ người chơi
      ctx.beginPath();
      ctx.arc(dotX, dotY, 4 + pingRatio * 6, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.7 * (1 - pingRatio)})`;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(dotX, dotY, 4, 0, Math.PI * 2);
      ctx.fillStyle = c.color;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Khung Camera Viewport vàng phát sáng
    const viewX = mmX + (camera.x / MAP_WIDTH) * mmW;
    const viewY = mmY + (camera.y / MAP_HEIGHT) * mmH;
    const viewW = (VIEWPORT_WIDTH / MAP_WIDTH) * mmW;
    const viewH = (VIEWPORT_HEIGHT / MAP_HEIGHT) * mmH;

    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2;
    ctx.strokeRect(viewX, viewY, viewW, viewH);

    // THƯỚC ĐO KHOẢNG CÁCH 10 KHÚC TRÊN VIEWPORT CAMERA CHUẨN GUNNY
    ctx.save();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.5;
    for (let s = 0; s <= 10; s++) {
      const rx = viewX + (s / 10) * viewW;
      const tickH = (s === 0 || s === 5 || s === 10) ? 6 : 3;
      ctx.beginPath();
      ctx.moveTo(rx, viewY);
      ctx.lineTo(rx, viewY + tickH);
      ctx.stroke();
    }
    // Nhãn 10 KHÚC / MÀN HÌNH góc dưới minimap
    ctx.font = 'bold 10.5px Impact, sans-serif';
    ctx.textAlign = 'right';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 2.5;
    ctx.strokeText('10 KHÚC / MÀN HÌNH', mmX + mmW - 6, mmY + mmH - 5);
    ctx.fillStyle = '#FEF08A';
    ctx.fillText('10 KHÚC / MÀN HÌNH', mmX + mmW - 6, mmY + mmH - 5);
    ctx.restore();
  }

  private drawRivet(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#FEF08A';
    ctx.fill();
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  /**
   * 3. Bottom Control HUD: Toàn bộ thanh điều khiển chuẩn Flash Gunny 2009-2012.
   */
  private renderBottomHUD(
    ctx: CanvasRenderingContext2D,
    char: Character,
    chargingPower: number,
    combo: TurnComboState
  ): void {
    const bottomH = 96;
    const by = VIEWPORT_HEIGHT - bottomH;

    // A. Khung đế điều khiển toàn màn hình (Metallic Bronze Base Frame)
    ctx.fillStyle = '#2B180A';
    ctx.fillRect(0, by - 4, VIEWPORT_WIDTH, bottomH + 4);

    // Nẹp vàng đồng phân cách
    const goldGrad = ctx.createLinearGradient(0, by, 0, by + 6);
    goldGrad.addColorStop(0, '#FDE047');
    goldGrad.addColorStop(0.5, '#D97706');
    goldGrad.addColorStop(1, '#78350F');
    ctx.fillStyle = goldGrad;
    ctx.fillRect(0, by - 2, VIEWPORT_WIDTH, 4);

    // Nền kim loại xám than có hoa văn vát
    const baseGrad = ctx.createLinearGradient(0, by + 2, 0, VIEWPORT_HEIGHT);
    baseGrad.addColorStop(0, '#1E293B');
    baseGrad.addColorStop(0.5, '#0F172A');
    baseGrad.addColorStop(1, '#050811');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, by + 2, VIEWPORT_WIDTH, bottomH);

    // Vạch bóng kính trên thanh đế
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(0, by + 2, VIEWPORT_WIDTH, 14);

    // B. VÒNG TRÒN GÓC BẮN FLASH (Bottom Left, cx = 62, cy = by + 36)
    this.renderFlashAngleDial(ctx, 62, by + 36, char);

    // B1. Các nút điều khiển trên màn hình (Di chuyển & Đổi góc, x: 110..208)
    const ctrlX = 110;
    this.renderOnScreenButton(ctx, ctrlX, by + 14, 46, 32, '◀', 'Trái');
    this.renderOnScreenButton(ctx, ctrlX + 52, by + 14, 46, 32, '▶', 'Phải');
    this.renderOnScreenButton(ctx, ctrlX, by + 50, 46, 32, '▲', 'Góc');
    this.renderOnScreenButton(ctx, ctrlX + 52, by + 50, 46, 32, '▼', 'Góc');

    // C. CỤM TRUNG TÂM: Thanh Thể Lực (240) + Thanh Lực 10 vạch + Thanh Nộ (100) (x: 226..636)
    this.renderCenterPowerSystem(ctx, 431, by + 34, char, chargingPower, combo);

    // Nút BẮN lớn cạnh thanh lực (x: 648..730, Chế độ bấm chuột hoặc nhấn SPACE)
    const shootBtnX = 648;
    const shootBtnY = by + 14;
    const shootBtnW = 82;
    const shootBtnH = 66;
    const isCharging = chargingPower > 0;
    const sPressY = isCharging ? shootBtnY + 2 : shootBtnY;

    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(shootBtnX - 2, sPressY - 2, shootBtnW + 4, shootBtnH + 4, 10);
    ctx.fill();

    const shootGrad = ctx.createLinearGradient(shootBtnX, sPressY, shootBtnX, sPressY + shootBtnH);
    if (isCharging) {
      shootGrad.addColorStop(0, '#FEF08A');
      shootGrad.addColorStop(0.3, '#F59E0B');
      shootGrad.addColorStop(1, '#DC2626');
    } else {
      shootGrad.addColorStop(0, '#F87171');
      shootGrad.addColorStop(0.4, '#EF4444');
      shootGrad.addColorStop(1, '#991B1B');
    }
    ctx.fillStyle = shootGrad;
    ctx.beginPath();
    ctx.roundRect(shootBtnX, sPressY, shootBtnW, shootBtnH, 8);
    ctx.fill();
    ctx.strokeStyle = isCharging ? '#FEF08A' : '#FECA57';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.roundRect(shootBtnX, sPressY, shootBtnW, shootBtnH / 2, [8, 8, 0, 0]);
    ctx.fill();

    ctx.font = 'bold 20px Impact, "Arial Black", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 4;
    ctx.strokeText('BẮN', shootBtnX + shootBtnW / 2, sPressY + 32);
    ctx.fillText('BẮN', shootBtnX + shootBtnW / 2, sPressY + 32);

    ctx.font = 'bold 12px Impact, sans-serif';
    ctx.fillStyle = '#FEF08A';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 2.5;
    ctx.strokeText('[SPACE]', shootBtnX + shootBtnW / 2, sPressY + 52);
    ctx.fillText('[SPACE]', shootBtnX + shootBtnW / 2, sPressY + 52);

    // D. CỤM BÊN PHẢI: Lưới Đạo Cụ Chiến Thuật (x: 746..980) + Nút POW (992..1084) + Nút PASS
    this.renderTacticalItemGrid(ctx, 746, by + 12, char, combo);
  }

  /**
   * VÒNG TRÒN GÓC BẮN (Flash Angle Dial):
   * - Viền vàng đồng dập nổi 3D.
   * - Dải cung xanh lá biểu thị góc hợp lệ của vũ khí, XOAY THEO ĐỘ NGHIÊNG ĐỊA HÌNH THEO THỜI GIAN THỰC!
   * - Kim chỉ góc vàng/đỏ và số góc đo lớn có viền đen sắc nét.
   */
  private renderFlashAngleDial(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    char: Character
  ): void {
    const weaponDef = WEAPONS_DATA[char.weaponId];
    const r = 34;

    // 1. Viền ngoài dày đậm #2B180A
    ctx.beginPath();
    ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
    ctx.fillStyle = '#2B180A';
    ctx.fill();

    // 2. Vành kim loại vàng đồng beveled
    const goldGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    goldGrad.addColorStop(0, '#FEF08A');
    goldGrad.addColorStop(0.3, '#EAB308');
    goldGrad.addColorStop(0.7, '#CA8A04');
    goldGrad.addColorStop(1, '#78350F');

    ctx.beginPath();
    ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
    ctx.fillStyle = goldGrad;
    ctx.fill();

    // 3. Đinh tán trang trí trên vành góc
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      const rx = cx + Math.cos(angle) * (r - 1);
      const ry = cy + Math.sin(angle) * (r - 1);
      this.drawRivet(ctx, rx, ry);
    }

    // 4. Lòng đồng hồ màu đen sâu thẳm
    ctx.beginPath();
    ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
    ctx.fillStyle = '#090D16';
    ctx.fill();

    // 5. Đường chân trời địa hình (Ground Horizon Indicator Line)
    const terrainRad = char.terrainAngle;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(char.facing * terrainRad);
    ctx.beginPath();
    ctx.moveTo(-r + 6, 0);
    ctx.lineTo(r - 6, 0);
    ctx.strokeStyle = '#84CC16';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    // 6. Vạch chia độ nhỏ (mỗi 10 độ)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1;
    for (let deg = 0; deg <= 90; deg += 10) {
      const rad = (-deg * Math.PI) / 180;
      const x1 = cx + Math.cos(rad) * (r - 6) * char.facing;
      const y1 = cy + Math.sin(rad) * (r - 6);
      const x2 = cx + Math.cos(rad) * (r - 11) * char.facing;
      const y2 = cy + Math.sin(rad) * (r - 11);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // 7. DẢI CUNG XANH LÁ (Vũ khí cho phép) XOAY THEO ĐỘ NGHIÊNG ĐỊA HÌNH
    const minRad = (-weaponDef.minAngle * Math.PI) / 180;
    const maxRad = (-weaponDef.maxAngle * Math.PI) / 180;

    ctx.save();
    ctx.translate(cx, cy);
    if (char.facing === -1) {
      ctx.scale(-1, 1);
    }
    ctx.rotate(char.facing * terrainRad);

    // Cung xanh lá phát sáng (Valid Arc)
    ctx.beginPath();
    ctx.arc(0, 0, r - 8, maxRad, minRad, false);
    ctx.strokeStyle = '#22C55E';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Vệt sáng tâm dải xanh
    ctx.beginPath();
    ctx.arc(0, 0, r - 8, maxRad, minRad, false);
    ctx.strokeStyle = '#86EFAC';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Kim chỉ góc đỏ rực có mũi nhọn
    const needleRad = (-char.weaponAngle * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(needleRad) * (r - 6), Math.sin(needleRad) * (r - 6));
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(Math.cos(needleRad) * (r - 6), Math.sin(needleRad) * (r - 6), 3, 0, Math.PI * 2);
    ctx.fillStyle = '#FEF08A';
    ctx.fill();

    ctx.restore();

    // 8. Núm kim loại trung tâm (Center Jewel Rivet)
    ctx.beginPath();
    ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#DC2626';
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 9. Khung chữ nhật hiển thị số đo góc bên dưới đồng hồ
    const badgeW = 86;
    const badgeH = 28;
    const badgeX = cx - badgeW / 2;
    const badgeY = cy + r - 3;

    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(badgeX - 1, badgeY - 1, badgeW + 2, badgeH + 2, 5);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 4);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Số góc lớn
    ctx.font = 'bold 20px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 3.5;
    ctx.strokeText(`${Math.round(char.weaponAngle)}°`, cx, badgeY + 17);
    ctx.fillStyle = '#FACC15';
    ctx.fillText(`${Math.round(char.weaponAngle)}°`, cx, badgeY + 17);

    // Dòng phụ hiển thị độ dốc & góc thật
    const slopeDeg = Math.round((char.terrainAngle * 180) / Math.PI);
    const trueDeg = Math.round(char.trueAngle);
    ctx.font = 'bold 9.5px sans-serif';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 2;
    const subAngleText = `DỐC ${slopeDeg >= 0 ? '+' : ''}${slopeDeg}° • THỰC ${trueDeg}°`;
    ctx.strokeText(subAngleText, cx, badgeY + 26);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillText(subAngleText, cx, badgeY + 26);
  }

  /**
   * CỤM TRUNG TÂM:
   * - Thanh Thể Lực (Stamina: 240)
   * - Thanh Lực 10 vạch có Last Power Marker
   * - Thanh Nộ (Rage: 100%)
   */
  private renderCenterPowerSystem(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    char: Character,
    chargingPower: number,
    combo?: TurnComboState
  ): void {
    const barW = 410;
    const barH = 26;
    const x = cx - barW / 2;
    const y = cy;

    // 0. HIỂN THỊ CÁC HUY HIỆU ĐẠO CỤ ĐÃ KÍCH HOẠT (COMBO PILLS) PHÍA TRÊN
    if (combo && (combo.usedItems.length > 0 || combo.isPOW)) {
      const pillBadges: { label: string; icon: string; bg1: string; bg2: string }[] = [];

      if (combo.isPOW) {
        pillBadges.push({
          label: 'POW!',
          icon: 'pow',
          bg1: '#EF4444',
          bg2: '#7F1D1D'
        });
      }

      for (const itId of combo.usedItems) {
        if (itId === 'plus_two') {
          pillBadges.push({ label: '+2 (x3)', icon: 'plus_two', bg1: '#F59E0B', bg2: '#B45309' });
        } else if (itId === 'plus_one') {
          pillBadges.push({ label: '+1 (x2)', icon: 'plus_one', bg1: '#3B82F6', bg2: '#1D4ED8' });
        } else if (itId === 'three_way') {
          pillBadges.push({ label: '3 Tia', icon: 'three_way', bg1: '#06B6D4', bg2: '#0E7490' });
        } else if (itId === 'dmg_50') {
          pillBadges.push({ label: '+50%', icon: 'dmg_50', bg1: '#EF4444', bg2: '#991B1B' });
        } else if (itId === 'dmg_30') {
          pillBadges.push({ label: '+30%', icon: 'dmg_30', bg1: '#F59E0B', bg2: '#92400E' });
        } else if (itId === 'dmg_10') {
          pillBadges.push({ label: '+10%', icon: 'dmg_10', bg1: '#10B981', bg2: '#065F46' });
        } else if (itId === 'airplane') {
          pillBadges.push({ label: 'Bay', icon: 'airplane', bg1: '#3B82F6', bg2: '#1E3A8A' });
        } else if (itId === 'freeze') {
          pillBadges.push({ label: 'Băng', icon: 'ice_bullet', bg1: '#06B6D4', bg2: '#155E75' });
        } else if (itId === 'invis') {
          pillBadges.push({ label: 'Tàng Hình', icon: 'stealth', bg1: '#8B5CF6', bg2: '#5B21B6' });
        } else if (itId === 'heal') {
          pillBadges.push({ label: 'Hồi Máu', icon: 'heal', bg1: '#22C55E', bg2: '#166534' });
        }
      }

      const pillW = 68;
      const pillH = 20;
      const pillGap = 6;
      const totalPillsW = pillBadges.length * pillW + (pillBadges.length - 1) * pillGap;
      let startPillX = cx - totalPillsW / 2;
      const pillY = y - 38;

      pillBadges.forEach((pb) => {
        // Viền bóng
        ctx.fillStyle = '#2B180A';
        ctx.beginPath();
        ctx.roundRect(startPillX - 1, pillY - 1, pillW + 2, pillH + 2, 5);
        ctx.fill();

        const pGrad = ctx.createLinearGradient(startPillX, pillY, startPillX, pillY + pillH);
        pGrad.addColorStop(0, pb.bg1);
        pGrad.addColorStop(1, pb.bg2);
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.roundRect(startPillX, pillY, pillW, pillH, 4);
        ctx.fill();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Icon SVG nhỏ
        this.assetManager.drawIcon(ctx, pb.icon, startPillX + 3, pillY + 2, 16, 16);

        // Chữ
        ctx.font = 'bold 10px Impact, sans-serif';
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#2B180A';
        ctx.lineWidth = 2;
        ctx.strokeText(pb.label, startPillX + 44, pillY + 14);
        ctx.fillText(pb.label, startPillX + 44, pillY + 14);

        startPillX += pillW + pillGap;
      });
    }

    // 1. THANH THỂ LỰC (STAMINA 240) PHÍA TRÊN
    const staminaH = 12;
    const staminaY = y - 20;
    const staminaRatio = Math.max(0, char.stamina / char.maxStamina);

    // Khung thể lực
    ctx.fillStyle = '#2B180A';
    ctx.fillRect(x - 2, staminaY - 2, barW + 4, staminaH + 4);

    ctx.fillStyle = '#090D16';
    ctx.fillRect(x, staminaY, barW, staminaH);

    // Dải xanh lá cây bóng kính
    const stamGrad = ctx.createLinearGradient(x, staminaY, x, staminaY + staminaH);
    stamGrad.addColorStop(0, '#86EFAC');
    stamGrad.addColorStop(0.4, '#22C55E');
    stamGrad.addColorStop(1, '#15803D');
    ctx.fillStyle = stamGrad;
    ctx.fillRect(x, staminaY, barW * staminaRatio, staminaH);

    // Highlight bóng kính nửa trên
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillRect(x, staminaY, barW * staminaRatio, staminaH / 2);

    // Các vạch mốc thể lực (50, 100, 150, 200)
    for (let s = 50; s < char.maxStamina; s += 50) {
      const sx = x + (s / char.maxStamina) * barW;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx, staminaY);
      ctx.lineTo(sx, staminaY + staminaH);
      ctx.stroke();
    }

    // Nhãn thể lực
    ctx.font = 'bold 12px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 3;
    ctx.strokeText(`THỂ LỰC: ${Math.round(char.stamina)} / ${char.maxStamina}`, x, staminaY - 4);
    ctx.fillStyle = '#86EFAC';
    ctx.fillText(`THỂ LỰC: ${Math.round(char.stamina)} / ${char.maxStamina}`, x, staminaY - 4);

    // 2. THANH LỰC BẮN (0 - 100) CHIA 10 VẠCH LỚN CỔ ĐIỂN
    // Viền đậm ngoài cùng
    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(x - 4, y - 4, barW + 8, barH + 8, 8);
    ctx.fill();

    // Khung kim loại vàng đồng dày dặn
    const goldGrad = ctx.createLinearGradient(x, y, x, y + barH);
    goldGrad.addColorStop(0, '#FEF08A');
    goldGrad.addColorStop(0.3, '#EAB308');
    goldGrad.addColorStop(0.7, '#B45309');
    goldGrad.addColorStop(1, '#78350F');
    ctx.fillStyle = goldGrad;
    ctx.beginPath();
    ctx.roundRect(x - 2, y - 2, barW + 4, barH + 4, 6);
    ctx.fill();

    // Lòng thanh rỗng màu đen
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x, y, barW, barH);

    // Năng lượng lực nạp (Rainbow Glossy Flash Gradient)
    const powerToShow = chargingPower > 0 ? chargingPower : char.power;
    if (powerToShow > 0) {
      const fillW = (powerToShow / 100) * barW;
      const powerGrad = ctx.createLinearGradient(x, y, x + barW, y);
      powerGrad.addColorStop(0, '#38BDF8');
      powerGrad.addColorStop(0.35, '#22C55E');
      powerGrad.addColorStop(0.65, '#FACC15');
      powerGrad.addColorStop(0.85, '#F97316');
      powerGrad.addColorStop(1, '#DC2626');
      ctx.fillStyle = powerGrad;
      ctx.fillRect(x, y, fillW, barH);

      // Vạch bóng kính nửa trên thanh lực
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.fillRect(x, y, fillW, barH / 2);

      // Con trỏ laser sáng ở mép lực đang nạp
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x + fillW, y);
      ctx.lineTo(x + fillW, y + barH);
      ctx.stroke();

      // Thông báo đang nạp lực nếu đang giữ Space
      if (chargingPower > 0) {
        ctx.font = 'bold 12px Impact, "Arial Black", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#2B180A';
        ctx.lineWidth = 3;
        ctx.strokeText('[SPACE] ĐANG NẠP LỰC...', cx, y - 5);
        ctx.fillStyle = '#FEF08A';
        ctx.fillText('[SPACE] ĐANG NẠP LỰC...', cx, y - 5);
      }
    }

    // 10 VẠCH CHIA LỰC LỚN & VẠCH CON
    ctx.font = 'bold 11px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';

    for (let p = 0; p <= 100; p += 5) {
      const vx = x + (p / 100) * barW;
      const isMajor = p % 10 === 0;

      // Vạch kẻ đứng chia mốc xuyên suốt toàn bộ chiều cao thanh lực
      ctx.beginPath();
      ctx.moveTo(vx, y);
      ctx.lineTo(vx, y + barH);
      ctx.strokeStyle = isMajor ? 'rgba(255, 255, 255, 0.6)' : 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = isMajor ? 1.8 : 1;
      ctx.stroke();

      if (isMajor) {
        ctx.strokeStyle = '#2B180A';
        ctx.lineWidth = 2.5;
        const numText = p === 50 ? '◆50◆' : `${p}`;
        ctx.strokeText(numText, vx, y - 6);
        ctx.fillStyle = p === 50 ? '#EF4444' : (p % 20 === 0 ? '#FEF08A' : '#E2E8F0');
        ctx.fillText(numText, vx, y - 6);
      }
    }

    // 3. VẠCH ĐÁNH DẤU LỰC PHÁT BẮN TRƯỚC (LAST POWER MARKER)
    if (char.lastPower !== null && char.lastPower > 0) {
      const markerX = x + (char.lastPower / 100) * barW;

      // Mũi tên đỏ chỉ xuống có viền vàng và nhãn CŨ
      ctx.beginPath();
      ctx.moveTo(markerX, y - 2);
      ctx.lineTo(markerX - 6, y - 11);
      ctx.lineTo(markerX + 6, y - 11);
      ctx.closePath();
      ctx.fillStyle = '#DC2626';
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Nhãn lực phát bắn cũ
      ctx.font = 'bold 10.5px Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 2.5;
      ctx.strokeText(`CŨ:${char.lastPower}`, markerX, y - 13);
      ctx.fillStyle = '#FEF08A';
      ctx.fillText(`CŨ:${char.lastPower}`, markerX, y - 13);

      // Đường gióng kim loại xuyên suốt thanh lực
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(markerX, y);
      ctx.lineTo(markerX, y + barH);
      ctx.stroke();
    }

    // Số lực hiện tại góc phải
    ctx.font = 'bold 17px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'right';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 4;
    ctx.strokeText(`LỰC: ${Math.round(powerToShow)} / 100`, x + barW, y + barH + 20);
    ctx.fillStyle = '#FEF08A';
    ctx.fillText(`LỰC: ${Math.round(powerToShow)} / 100`, x + barW, y + barH + 20);

    // 4. THANH NỘ KHÍ (RAGE 100%) PHÍA DƯỚI
    const rageH = 9;
    const rageY = y + barH + 8;
    const rageRatio = Math.max(0, char.rage / 100);
    const isPOWReady = char.rage >= 100;

    ctx.fillStyle = '#2B180A';
    ctx.fillRect(x - 2, rageY - 2, barW + 4, rageH + 4);

    ctx.fillStyle = '#090D16';
    ctx.fillRect(x, rageY, barW, rageH);

    const rageGrad = ctx.createLinearGradient(x, rageY, x, rageY + rageH);
    if (isPOWReady) {
      rageGrad.addColorStop(0, '#FEF08A');
      rageGrad.addColorStop(0.5, '#F59E0B');
      rageGrad.addColorStop(1, '#DC2626');
    } else {
      rageGrad.addColorStop(0, '#F87171');
      rageGrad.addColorStop(0.5, '#EF4444');
      rageGrad.addColorStop(1, '#991B1B');
    }

    ctx.fillStyle = rageGrad;
    ctx.fillRect(x, rageY, barW * rageRatio, rageH);

    // Chữ Nộ khí
    ctx.font = 'bold 12px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 3;
    const rageText = isPOWReady ? 'NỘ KHÍ ĐẦY! BẬT POW [B]' : `NỘ KHÍ: ${Math.round(char.rage)}%`;
    ctx.strokeText(rageText, x, rageY + rageH + 12);
    ctx.fillStyle = isPOWReady ? '#FDE047' : '#EF4444';
    ctx.fillText(rageText, x, rageY + rageH + 12);
  }

  /**
   * CỤM BÊN PHẢI:
   * Lưới Đạo cụ chiến thuật vẽ bằng bộ SVG Thủ công (CẤM EMOJI)
   * Nút POW cực đại và Nút PASS
   */
  private renderTacticalItemGrid(
    ctx: CanvasRenderingContext2D,
    startX: number,
    startY: number,
    char: Character,
    combo: TurnComboState
  ): void {
    const items = Object.values(ITEMS_DATA);
    const btnW = 42;
    const btnH = 38;
    const gap = 6;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.id === 'pow') continue; // Nút POW vẽ riêng to lớn

      const col = i % 5;
      const row = Math.floor(i / 5);
      const bx = startX + col * (btnW + gap);
      const by = startY + row * (btnH + gap);

      const isUsed = combo.usedItems.includes(it.id);
      const canAfford = char.stamina >= it.staminaCost;

      // Nền nút nổi khối 3D (3-stop gradient)
      ctx.fillStyle = '#2B180A';
      ctx.beginPath();
      ctx.roundRect(bx - 2, by - 2, btnW + 4, btnH + 4, 6);
      ctx.fill();

      const btnGrad = ctx.createLinearGradient(bx, by, bx, by + btnH);
      if (isUsed) {
        btnGrad.addColorStop(0, '#86EFAC');
        btnGrad.addColorStop(0.5, '#22C55E');
        btnGrad.addColorStop(1, '#15803D');
      } else if (canAfford) {
        btnGrad.addColorStop(0, '#64748B');
        btnGrad.addColorStop(0.5, '#334155');
        btnGrad.addColorStop(1, '#1E293B');
      } else {
        btnGrad.addColorStop(0, '#1E293B');
        btnGrad.addColorStop(1, '#0F172A');
      }
      ctx.fillStyle = btnGrad;
      ctx.beginPath();
      ctx.roundRect(bx, by, btnW, btnH, 5);
      ctx.fill();

      // Viền nổi
      ctx.strokeStyle = isUsed ? '#FACC15' : canAfford ? '#94A3B8' : '#334155';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Bóng kính nửa trên nút
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.beginPath();
      ctx.roundRect(bx, by, btnW, btnH / 2, [5, 5, 0, 0]);
      ctx.fill();

      // VẼ ICON BẰNG BỘ SVG THỦ CÔNG (CẤM EMOJI)
      ctx.save();
      if (!canAfford && !isUsed) {
        ctx.globalAlpha = 0.45;
      }
      this.assetManager.drawIcon(ctx, it.id, bx + 4, by + 4, btnW - 8, btnH - 8);
      ctx.restore();

      // Phím tắt góc trên bên trái [1], [2], [F]
      ctx.fillStyle = '#2B180A';
      ctx.beginPath();
      ctx.roundRect(bx + 1, by + 1, 15, 14, 3);
      ctx.fill();
      ctx.font = 'bold 11px Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FEF08A';
      ctx.fillText(it.key, bx + 8, by + 11);

      // Điểm thể lực góc dưới bên phải
      ctx.font = 'bold 10.5px Impact, "Arial Black", sans-serif';
      ctx.textAlign = 'right';
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 2.5;
      ctx.strokeText(`${it.staminaCost}`, bx + btnW - 2, by + btnH - 3);
      ctx.fillStyle = canAfford ? '#4ADE80' : '#EF4444';
      ctx.fillText(`${it.staminaCost}`, bx + btnW - 2, by + btnH - 3);

      // Nếu không đủ thể lực: hiển thị nhãn HẾT TL
      if (!canAfford && !isUsed) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
        ctx.beginPath();
        ctx.roundRect(bx, by, btnW, btnH, 5);
        ctx.fill();

        ctx.font = 'bold 10px Impact, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#2B180A';
        ctx.lineWidth = 2.5;
        ctx.strokeText('HẾT TL', bx + btnW / 2, by + btnH / 2 + 3);
        ctx.fillStyle = '#F87171';
        ctx.fillText('HẾT TL', bx + btnW / 2, by + btnH / 2 + 3);
      }
    }

    // NÚT POW SIÊU ĐẲNG (FLASH POW BUTTON)
    const powX = startX + 5 * (btnW + gap) + 6;
    const powY = startY;
    const powW = 92;
    const powH = 40;
    const isPOWActive = combo.isPOW;
    const isPOWReady = char.rage >= 100;

    // Hào quang rực lửa khi POW sẵn sàng hoặc đang kích hoạt
    if (isPOWReady || isPOWActive) {
      const pulse = Math.sin(Date.now() / 150) * 0.3 + 0.7;
      ctx.save();
      ctx.shadowColor = '#EF4444';
      ctx.shadowBlur = 10 * pulse;
    }

    // Viền nút POW
    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(powX - 3, powY - 3, powW + 6, powH + 6, 8);
    ctx.fill();

    // Nền nút POW đỏ rực / vàng
    const powGrad = ctx.createLinearGradient(powX, powY, powX, powY + powH);
    if (isPOWReady || isPOWActive) {
      powGrad.addColorStop(0, '#FEF08A');
      powGrad.addColorStop(0.4, '#F97316');
      powGrad.addColorStop(1, '#DC2626');
    } else {
      powGrad.addColorStop(0, '#334155');
      powGrad.addColorStop(1, '#0F172A');
    }
    ctx.fillStyle = powGrad;
    ctx.beginPath();
    ctx.roundRect(powX, powY, powW, powH, 6);
    ctx.fill();

    ctx.strokeStyle = isPOWReady ? '#FEF08A' : '#475569';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (isPOWReady || isPOWActive) {
      ctx.restore();
    }

    // Vẽ Icon POW bốc lửa bằng SVG
    this.assetManager.drawIcon(ctx, 'pow', powX + 6, powY + 4, 32, 32);

    // Chữ POW! [B] lớn rõ nét
    ctx.font = 'bold 16px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 3.5;
    ctx.strokeText('POW! [B]', powX + 40, powY + 26);
    ctx.fillStyle = isPOWReady || isPOWActive ? '#FEF08A' : '#94A3B8';
    ctx.fillText('POW! [B]', powX + 40, powY + 26);

    // NÚT BỎ LƯỢT PASS (P)
    const passX = powX;
    const passY = powY + powH + 4;
    const passH = 34;
    const passW = powW;

    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(passX - 2, passY - 2, passW + 4, passH + 4, 6);
    ctx.fill();

    const passGrad = ctx.createLinearGradient(passX, passY, passX, passY + passH);
    passGrad.addColorStop(0, '#64748B');
    passGrad.addColorStop(0.5, '#334155');
    passGrad.addColorStop(1, '#1E293B');
    ctx.fillStyle = passGrad;
    ctx.beginPath();
    ctx.roundRect(passX, passY, passW, passH, 5);
    ctx.fill();

    ctx.font = 'bold 13px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 3;
    ctx.strokeText('BỎ LƯỢT [P]', passX + passW / 2, passY + 22);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText('BỎ LƯỢT [P]', passX + passW / 2, passY + 22);
  }

  private renderTurnBanner(
    ctx: CanvasRenderingContext2D,
    activeChar: Character,
    timer: number
  ): void {
    ctx.save();

    let alpha = 1.0;
    if (timer > 1.7) {
      alpha = (2.0 - timer) / 0.3;
    } else if (timer < 0.4) {
      alpha = timer / 0.4;
    }
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    const bw = 380;
    const bh = 60;
    const bx = VIEWPORT_WIDTH / 2 - bw / 2;
    const by = 160;

    // Viền đen ngoài
    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(bx - 3, by - 3, bw + 6, bh + 6, 12);
    ctx.fill();

    // Khung vàng đồng nổi 3D
    const goldGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
    goldGrad.addColorStop(0, '#FEF08A');
    goldGrad.addColorStop(0.3, '#EAB308');
    goldGrad.addColorStop(0.7, '#CA8A04');
    goldGrad.addColorStop(1, '#78350F');
    ctx.fillStyle = goldGrad;
    ctx.beginPath();
    ctx.roundRect(bx - 1, by - 1, bw + 2, bh + 2, 10);
    ctx.fill();

    // Lòng banner: Đỏ cho phe mình, Xanh cho đối thủ
    const isHuman = activeChar.team === 1;
    const innerGrad = ctx.createLinearGradient(bx + 4, by + 4, bx + 4, by + bh - 4);
    if (isHuman) {
      innerGrad.addColorStop(0, '#DC2626');
      innerGrad.addColorStop(0.5, '#991B1B');
      innerGrad.addColorStop(1, '#450A0A');
    } else {
      innerGrad.addColorStop(0, '#0284C7');
      innerGrad.addColorStop(0.5, '#1E3A8A');
      innerGrad.addColorStop(1, '#0F172A');
    }
    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.roundRect(bx + 4, by + 4, bw - 8, bh - 8, 8);
    ctx.fill();

    // Bóng kính nửa trên
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.beginPath();
    ctx.roundRect(bx + 4, by + 4, bw - 8, (bh - 8) / 2, [8, 8, 0, 0]);
    ctx.fill();

    // Chữ thông báo lượt chuẩn Flash
    ctx.font = 'bold 24px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 4;

    const mainText = isHuman ? 'LƯỢT CỦA BẠN!' : `LƯỢT: ${activeChar.name.toUpperCase()}...`;
    ctx.strokeText(mainText, VIEWPORT_WIDTH / 2, by + 30);
    ctx.fillStyle = isHuman ? '#FEF08A' : '#93C5FD';
    ctx.fillText(mainText, VIEWPORT_WIDTH / 2, by + 30);

    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#CBD5E1';
    const subText = isHuman ? 'Căn góc, chọn lực bắn hoặc dùng đạo cụ chiến thuật' : 'Đối thủ đang ngắm bắn, hãy cẩn thận!';
    ctx.fillText(subText, VIEWPORT_WIDTH / 2, by + 48);

    ctx.restore();
  }

  private renderOnScreenButton(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    icon: string,
    subText: string
  ): void {
    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(x - 1, y - 1, w + 2, h + 2, 5);
    ctx.fill();

    const btnGrad = ctx.createLinearGradient(x, y, x, y + h);
    btnGrad.addColorStop(0, '#475569');
    btnGrad.addColorStop(0.5, '#1E293B');
    btnGrad.addColorStop(1, '#0F172A');
    ctx.fillStyle = btnGrad;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = 'bold 18px sans-serif';
    ctx.fillStyle = '#FEF08A';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 3;
    ctx.strokeText(icon, x + w / 2, y + 16);
    ctx.fillText(icon, x + w / 2, y + 16);

    ctx.font = 'bold 10.5px Impact, sans-serif';
    ctx.fillStyle = '#FEF08A';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 2;
    ctx.strokeText(subText, x + w / 2, y + 27);
    ctx.fillText(subText, x + w / 2, y + 27);
  }

  /**
   * Bảng Nhật Ký Chiến Trường (Combat Event Log):
   * Hiển thị các hành động vừa diễn ra trên chiến trường với huy hiệu phân loại màu sắc.
   */
  private renderCombatLog(ctx: CanvasRenderingContext2D, logs?: BattleLogEntry[]): void {
    if (!logs || logs.length === 0) return;

    const logX = 16;
    const logY = 108;
    const logW = 260;
    const logH = 110;

    // Viền kim loại 3D ngoài
    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(logX - 2, logY - 2, logW + 4, logH + 4, 8);
    ctx.fill();

    // Nền tối bóng kính
    const bgGrad = ctx.createLinearGradient(logX, logY, logX, logY + logH);
    bgGrad.addColorStop(0, 'rgba(30, 41, 59, 0.88)');
    bgGrad.addColorStop(0.5, 'rgba(15, 23, 42, 0.92)');
    bgGrad.addColorStop(1, 'rgba(9, 13, 22, 0.96)');
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.roundRect(logX, logY, logW, logH, 6);
    ctx.fill();

    // Viền vàng đồng
    ctx.strokeStyle = 'rgba(234, 179, 8, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Thanh tiêu đề
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(logX + 2, logY + 2, logW - 4, 20, [5, 5, 0, 0]);
    ctx.fill();

    ctx.font = 'bold 11px Impact, sans-serif';
    ctx.fillStyle = '#FEF08A';
    ctx.textAlign = 'left';
    ctx.fillText('NHẬT KÝ CHIẾN TRƯỜNG', logX + 8, logY + 15);

    // Hiển thị tối đa 4 dòng mới nhất
    const recent = logs.slice(-4);
    recent.forEach((item, idx) => {
      const lineY = logY + 38 + idx * 18;

      // Tag badge
      ctx.fillStyle = item.color || '#FACC15';
      ctx.beginPath();
      ctx.roundRect(logX + 8, lineY - 10, 42, 13, 3);
      ctx.fill();

      ctx.font = 'bold 10px Impact, sans-serif';
      ctx.fillStyle = '#2B180A';
      ctx.textAlign = 'center';
      ctx.fillText(item.tag, logX + 29, lineY);

      // Text nội dung
      ctx.font = '11px sans-serif';
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'left';
      const truncated = item.text.length > 32 ? item.text.slice(0, 31) + '...' : item.text;
      ctx.fillText(truncated, logX + 56, lineY);
    });
  }

  public handleClickHUD(
    screenX: number,
    screenY: number,
    _char: Character
  ): {
    action:
      | 'item'
      | 'pow'
      | 'pass'
      | 'move_left'
      | 'move_right'
      | 'angle_up'
      | 'angle_down'
      | 'shoot'
      | 'power_set'
      | 'mute'
      | 'exit_lobby';
    itemId?: ItemId;
    powerValue?: number;
  } | null {
    const bottomH = 96;
    const by = VIEWPORT_HEIGHT - bottomH;

    // 1. Nút Về sảnh (16, 72, 96, 26)
    if (screenX >= 16 && screenX <= 112 && screenY >= 72 && screenY <= 98) {
      return { action: 'exit_lobby' };
    }

    // 2. Nút Âm thanh (muteX, 72, 96, 26)
    const muteX = VIEWPORT_WIDTH - 220 - 110;
    if (screenX >= muteX && screenX <= muteX + 96 && screenY >= 72 && screenY <= 98) {
      return { action: 'mute' };
    }

    // Nếu click ngoài Bottom HUD thì bỏ qua
    if (screenY < by) return null;

    // 3. Nút Di chuyển Trái / Phải
    const ctrlX = 110;
    if (screenX >= ctrlX && screenX <= ctrlX + 46 && screenY >= by + 14 && screenY <= by + 46) {
      return { action: 'move_left' };
    }
    if (screenX >= ctrlX + 52 && screenX <= ctrlX + 98 && screenY >= by + 14 && screenY <= by + 46) {
      return { action: 'move_right' };
    }

    // 4. Nút Tăng / Giảm góc
    if (screenX >= ctrlX && screenX <= ctrlX + 46 && screenY >= by + 50 && screenY <= by + 82) {
      return { action: 'angle_up' };
    }
    if (screenX >= ctrlX + 52 && screenX <= ctrlX + 98 && screenY >= by + 50 && screenY <= by + 82) {
      return { action: 'angle_down' };
    }

    // 5. Nút Bắn lớn (x: 648..730, y: by + 14..by + 80)
    const shootBtnX = 648;
    const shootBtnY = by + 14;
    const shootBtnW = 82;
    const shootBtnH = 66;
    if (screenX >= shootBtnX && screenX <= shootBtnX + shootBtnW && screenY >= shootBtnY && screenY <= shootBtnY + shootBtnH) {
      return { action: 'shoot' };
    }

    // 6. Click trực tiếp lên Thanh Lực (Power Bar) để chọn lực và bắn ngay (x: 226..636, y: by + 34..by + 60)
    const barW = 410;
    const barH = 26;
    const barX = 226;
    const barY = by + 34;
    if (screenX >= barX && screenX <= barX + barW && screenY >= barY && screenY <= barY + barH) {
      const p = Math.max(5, Math.min(100, Math.round(((screenX - barX) / barW) * 100)));
      return { action: 'power_set', powerValue: p };
    }

    // 7. Lưới Đạo Cụ Chiến Thuật (5x2 grid) (startX = 746, startY = by + 12)
    const items = Object.values(ITEMS_DATA);
    const startX = 746;
    const startY = by + 12;
    const btnW = 42;
    const btnH = 38;
    const gap = 6;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.id === 'pow') continue;

      const col = i % 5;
      const row = Math.floor(i / 5);
      const bx = startX + col * (btnW + gap);
      const iy = startY + row * (btnH + gap);

      if (screenX >= bx && screenX <= bx + btnW && screenY >= iy && screenY <= iy + btnH) {
        return { action: 'item', itemId: it.id };
      }
    }

    // 8. Nút POW (x: 992..1084, y: by + 12..by + 52)
    const powX = startX + 5 * (btnW + gap) + 6;
    const powY = startY;
    const powW = 92;
    const powH = 40;
    if (screenX >= powX && screenX <= powX + powW && screenY >= powY && screenY <= powY + powH) {
      return { action: 'pow' };
    }

    // 9. Nút PASS (x: 992..1084, y: by + 56..by + 90)
    const passX = powX;
    const passY = powY + powH + 4;
    const passH = 34;
    const passW = powW;
    if (screenX >= passX && screenX <= passX + passW && screenY >= passY && screenY <= passY + passH) {
      return { action: 'pass' };
    }

    return null;
  }
}
