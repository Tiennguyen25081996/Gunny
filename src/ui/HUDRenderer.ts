import { Character } from '../entities/Character';
import { WindState, GamePhase } from '../types/game';
import { Terrain } from '../world/Terrain';
import { Camera } from '../core/Camera';
import { WEAPONS_DATA } from '../data/weapons';
import { ITEMS_DATA } from '../data/items';
import { TurnComboState } from '../systems/ItemSystem';
import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT, MAP_WIDTH, MAP_HEIGHT } from '../physics/constants';

/**
 * Hiển thị giao diện HUD cổ điển chi tiết chuẩn Gunny (Section 5.1):
 * - Bottom HUD: Đồng hồ góc xoay theo địa hình, thanh lực 0-100 có Last Power Marker, thanh Stamina 240, thanh Nộ 100, lưới đạo cụ.
 * - Top Bar: Đồng hồ gió, đếm ngược 20s, danh sách đội và hàng đợi Delay.
 * - Minimap: Kích thước 220x110 px có khung Camera Viewport soi map.
 */
export class HUDRenderer {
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
    camera: Camera
  ): void {
    ctx.save();

    // 1. Top Bar
    this.renderTopBar(ctx, wind, turnTimer, turnOrder, characters);

    // 2. Minimap (220 x 110 px)
    this.renderMinimap(ctx, terrain, characters, camera);

    // 3. Bottom Control HUD
    if (phase !== 'lobby' && phase !== 'game_over') {
      this.renderBottomHUD(ctx, activeChar, chargingPower, combo);
    }

    ctx.restore();
  }

  /**
   * 1. Top Bar: Đồng hồ gió, đồng hồ thời gian và thẻ máu 2 đội.
   */
  private renderTopBar(
    ctx: CanvasRenderingContext2D,
    wind: WindState,
    turnTimer: number,
    turnOrder: Character[],
    characters: Character[]
  ): void {
    // A. Đồng hồ gió chính giữa
    const cx = VIEWPORT_WIDTH / 2;
    const cy = 34;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - 90, cy - 20, 180, 42, 8);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'center';
    ctx.fillText('GIÓ CHIẾN TRƯỜNG', cx, cy - 6);

    ctx.font = 'bold 17px monospace';
    ctx.fillStyle = '#38bdf8';
    const arrow = wind.direction === 1 ? '→' : '←';
    ctx.fillText(`${arrow} ${wind.speed.toFixed(1)} ${arrow}`, cx, cy + 14);

    // B. Đồng hồ đếm ngược lượt (20s)
    const timerY = cy + 44;
    const isWarning = turnTimer <= 5;
    ctx.beginPath();
    ctx.arc(cx, timerY, 20, 0, Math.PI * 2);
    ctx.fillStyle = isWarning ? 'rgba(239, 68, 68, 0.95)' : 'rgba(15, 23, 42, 0.9)';
    ctx.fill();
    ctx.strokeStyle = isWarning ? '#fee2e2' : '#facc15';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.ceil(turnTimer)}`, cx, timerY);

    // C. Thẻ đội Đỏ (Trái) & Đội Xanh (Phải)
    const team1Chars = characters.filter((c) => c.team === 1);
    const team2Chars = characters.filter((c) => c.team === 2);

    this.renderTeamCard(ctx, 16, 16, 'ĐỘI ĐỎ', '#ef4444', team1Chars);
    this.renderTeamCard(ctx, VIEWPORT_WIDTH - 220 - 240, 16, 'ĐỘI XANH', '#3b82f6', team2Chars);

    // D. Hàng đợi Delay Queue (Turn Order)
    this.renderTurnQueue(ctx, cx, timerY + 28, turnOrder);
  }

  private renderTeamCard(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    title: string,
    color: string,
    teamChars: Character[]
  ): void {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, 160, 48, 6);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 8, y + 16);

    for (let i = 0; i < teamChars.length; i++) {
      const c = teamChars[i];
      const hpRatio = Math.max(0, c.hp / c.maxHp);
      const barY = y + 24 + i * 14;

      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(x + 8, barY, 144, 8);

      ctx.fillStyle = hpRatio > 0.5 ? '#22c55e' : hpRatio > 0.25 ? '#eab308' : '#ef4444';
      ctx.fillRect(x + 8, barY, 144 * hpRatio, 8);
    }
  }

  private renderTurnQueue(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    turnOrder: Character[]
  ): void {
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.textAlign = 'center';
    const queueStr = turnOrder
      .slice(0, 3)
      .map((c, idx) => `${idx + 1}. ${c.name} (${c.delay})`)
      .join('   |   ');
    ctx.fillText(queueStr, cx, cy);
  }

  /**
   * 2. Minimap (220 x 110 px) góc trên cùng bên phải.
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

    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(mmX, mmY, mmW, mmH, 6);
    ctx.fill();
    ctx.stroke();

    // Vẽ thu nhỏ địa hình thực tế
    ctx.drawImage(terrain.getCanvas(), mmX, mmY, mmW, mmH);

    // Chấm người chơi
    for (const c of characters) {
      if (!c.isAlive) continue;
      const dotX = mmX + (c.x / MAP_WIDTH) * mmW;
      const dotY = mmY + (c.y / MAP_HEIGHT) * mmH;

      ctx.beginPath();
      ctx.arc(dotX, dotY, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = c.color;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Khung chữ nhật Camera Viewport hiển thị vùng nhìn
    const viewX = mmX + (camera.x / MAP_WIDTH) * mmW;
    const viewY = mmY + (camera.y / MAP_HEIGHT) * mmH;
    const viewW = (VIEWPORT_WIDTH / MAP_WIDTH) * mmW;
    const viewH = (VIEWPORT_HEIGHT / MAP_HEIGHT) * mmH;

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(viewX, viewY, viewW, viewH);
  }

  /**
   * 3. Bottom Control HUD: Đồng hồ góc, thanh lực 0-100, thanh Stamina & Rage, Lưới đạo cụ.
   */
  private renderBottomHUD(
    ctx: CanvasRenderingContext2D,
    char: Character,
    chargingPower: number,
    combo: TurnComboState
  ): void {
    const bottomH = 92;
    const by = VIEWPORT_HEIGHT - bottomH;

    // Nền thanh điều khiển
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.fillRect(0, by, VIEWPORT_WIDTH, bottomH);
    ctx.beginPath();
    ctx.moveTo(0, by);
    ctx.lineTo(VIEWPORT_WIDTH, by);
    ctx.stroke();

    // A. Đồng hồ góc bên trái
    this.renderAngleDial(ctx, 75, by + 46, char);

    // B. Thanh lực & Thể lực chính giữa
    this.renderCenterPowerBar(ctx, VIEWPORT_WIDTH / 2, by + 40, char, chargingPower);

    // C. Lưới Đạo cụ chiến thuật bên phải
    this.renderItemGrid(ctx, VIEWPORT_WIDTH - 440, by + 12, char, combo);
  }

  /**
   * Đồng hồ góc (Angle Dial): Vòng tròn có dải xanh thể hiện góc vũ khí xoay theo độ dốc địa hình.
   */
  private renderAngleDial(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    char: Character
  ): void {
    const weaponDef = WEAPONS_DATA[char.weaponId];
    const r = 36;

    // Vòng tròn nền
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Dải góc hợp lệ của vũ khí (xoay theo góc nghiêng địa hình)
    const startRad = (-weaponDef.maxAngle * Math.PI) / 180;
    const endRad = (-weaponDef.minAngle * Math.PI) / 180;

    ctx.save();
    ctx.translate(cx, cy);
    if (char.facing === -1) {
      ctx.scale(-1, 1);
    }

    ctx.beginPath();
    ctx.arc(0, 0, r - 5, startRad, endRad, false);
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Kim chỉ góc hiện tại
    const curRad = (-char.weaponAngle * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(curRad) * (r - 4), Math.sin(curRad) * (r - 4));
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.restore();

    // Số đo góc hiển thị chính giữa
    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(char.weaponAngle)}°`, cx, cy);

    ctx.font = '9px sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`Thật: ${Math.round(char.trueAngle)}°`, cx, cy + r + 10);
  }

  /**
   * Thanh lực chia 10 vạch lớn, thanh Stamina 240, thanh Nộ 100 và Last Power Marker.
   */
  private renderCenterPowerBar(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    char: Character,
    chargingPower: number
  ): void {
    const barW = 380;
    const barH = 22;
    const x = cx - barW / 2;
    const y = cy;

    // 1. Thanh Thể lực (Stamina: 240) phía trên
    const staminaRatio = Math.max(0, char.stamina / char.maxStamina);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x, y - 16, barW, 8);
    ctx.fillStyle = '#84cc16';
    ctx.fillRect(x, y - 16, barW * staminaRatio, 8);

    ctx.font = 'bold 10px sans-serif';
    ctx.fillStyle = '#84cc16';
    ctx.textAlign = 'left';
    ctx.fillText(`Thể lực: ${Math.round(char.stamina)} / ${char.maxStamina}`, x, y - 20);

    // 2. Thanh Nộ khí (Rage: 100)
    const rageRatio = Math.max(0, char.rage / 100);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x, y + barH + 6, barW, 6);
    ctx.fillStyle = char.rage >= 100 ? '#facc15' : '#ef4444';
    ctx.fillRect(x, y + barH + 6, barW * rageRatio, 6);

    ctx.font = 'bold 10px sans-serif';
    ctx.fillStyle = char.rage >= 100 ? '#facc15' : '#ef4444';
    ctx.textAlign = 'left';
    ctx.fillText(`Nộ khí: ${Math.round(char.rage)}% ${char.rage >= 100 ? '(ĐẦY POW - B)' : ''}`, x, y + barH + 24);

    // 3. Khung thanh lực
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - 3, y - 3, barW + 6, barH + 6, 6);
    ctx.fill();
    ctx.stroke();

    // Dải năng lượng nạp
    const powerToShow = chargingPower > 0 ? chargingPower : char.power;
    if (powerToShow > 0) {
      const fillW = (powerToShow / 100) * barW;
      const grad = ctx.createLinearGradient(x, y, x + barW, y);
      grad.addColorStop(0, '#38bdf8');
      grad.addColorStop(0.5, '#eab308');
      grad.addColorStop(1, '#ef4444');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, fillW, barH);
    }

    // Các vạch chia lực (Mỗi 10 lực có vạch to, mỗi 5 lực có vạch nhỏ)
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';

    for (let p = 0; p <= 100; p += 5) {
      const vx = x + (p / 100) * barW;
      const isMajor = p % 10 === 0;

      ctx.beginPath();
      ctx.moveTo(vx, y + barH);
      ctx.lineTo(vx, y + barH - (isMajor ? 8 : 4));
      ctx.strokeStyle = isMajor ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();

      if (isMajor && p % 20 === 0) {
        ctx.fillText(`${p}`, vx, y - 5);
      }
    }

    // Vạch đánh dấu lực phát bắn trước (Last Power Marker)
    if (char.lastPower !== null && char.lastPower > 0) {
      const markerX = x + (char.lastPower / 100) * barW;
      ctx.beginPath();
      ctx.moveTo(markerX, y - 4);
      ctx.lineTo(markerX - 4, y - 10);
      ctx.lineTo(markerX + 4, y - 10);
      ctx.closePath();
      ctx.fillStyle = '#ef4444';
      ctx.fill();

      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(markerX, y);
      ctx.lineTo(markerX, y + barH);
      ctx.stroke();
    }

    ctx.textAlign = 'right';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`Lực: ${Math.round(powerToShow)}`, x + barW, y + barH + 24);
  }

  /**
   * Lưới nút Đạo cụ chiến đấu (1-6, F, Z, X, C, B, P)
   */
  private renderItemGrid(
    ctx: CanvasRenderingContext2D,
    startX: number,
    startY: number,
    char: Character,
    combo: TurnComboState
  ): void {
    const items = Object.values(ITEMS_DATA);
    const btnW = 34;
    const btnH = 34;
    const gap = 6;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const col = i % 6;
      const row = Math.floor(i / 6);
      const bx = startX + col * (btnW + gap);
      const by = startY + row * (btnH + gap);

      const isUsed = combo.usedItems.includes(it.id);
      const canAfford = char.stamina >= it.staminaCost;
      const isPOW = it.id === 'pow';
      const canPOW = isPOW && char.rage >= 100;

      // Nền nút
      ctx.fillStyle = isUsed
        ? '#15803d'
        : isPOW
        ? canPOW
          ? '#dc2626'
          : '#451a03'
        : canAfford
        ? '#1e293b'
        : '#0f172a';
      ctx.strokeStyle = isUsed ? '#4ade80' : isPOW && canPOW ? '#facc15' : '#475569';
      ctx.lineWidth = 1.5;

      ctx.beginPath();
      ctx.roundRect(bx, by, btnW, btnH, 4);
      ctx.fill();
      ctx.stroke();

      // Phím tắt góc trên
      ctx.font = 'bold 9px monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'left';
      ctx.fillText(it.key, bx + 3, by + 10);

      // Icon Text giữa nút
      ctx.font = 'bold 11px sans-serif';
      ctx.fillStyle = isPOW && canPOW ? '#fef08a' : canAfford || isUsed ? '#ffffff' : '#64748b';
      ctx.textAlign = 'center';
      ctx.fillText(it.iconText, bx + btnW / 2, by + 22);
    }

    // Nút Bỏ lượt (Pass - Phím P)
    const passX = startX + 6 * (btnW + gap) + 4;
    const passY = startY;
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(passX, passY, 44, 72, 6);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 12px sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText('PASS', passX + 22, passY + 36);
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('(P)', passX + 22, passY + 52);
  }
}
