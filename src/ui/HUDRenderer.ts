import { Character } from '../entities/Character';
import { WindState, GamePhase, ItemId } from '../types/game';
import { Terrain } from '../world/Terrain';
import { Camera } from '../core/Camera';
import { WEAPONS_DATA } from '../data/weapons';
import { ITEMS_DATA } from '../data/items';
import { TurnComboState } from '../systems/ItemSystem';
import { UIAssetManager } from './uiAssets';
import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT, MAP_WIDTH, MAP_HEIGHT } from '../physics/constants';
import {
  GUNNY_FONT,
  GUNNY_NUM_FONT,
  isPointInRect,
  drawRivet,
  drawOutlinedText,
  drawBeveledPanel,
  drawGlossyButton,
  drawChibiGunner,
  drawTooltip
} from './GunnyTheme';

export interface BattleLogEntry {
  tag: string;
  text: string;
  color: string;
  time: number;
}

export interface HUDActionResult {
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
    | 'focus_active'
    | 'exit_lobby';
  itemId?: ItemId;
  powerValue?: number;
}

/**
 * HUDRenderer.ts - Hệ thống HUD Chiến Đấu chuẩn Gunny PC / DDTank Classic (2009-2012):
 * - Khung đế gỗ nâu ấm & vàng đồng chạm khắc (Bronze & Mahogany Console), có đinh tán 3D.
 * - Vòng tròn góc bắn có cung rẻ quạt xanh lá xoay theo độ nghiêng địa hình thực tế.
 * - Thanh lực 10 vạch (0-100) + Last Power Marker + Thanh Thể Lực + Thanh Nộ.
 * - Lưới Đạo cụ 5x2 dùng SVG thủ công + Nút POW bốc lửa + Tooltip khi hover.
 */
export class HUDRenderer {
  private assetManager: UIAssetManager;
  public hoverX: number = -1;
  public hoverY: number = -1;
  private toastText: string = '';
  private toastColor: string = '#FEF08A';
  private toastUntil: number = 0;
  private windChangedAt: number = 0;
  private fallBannerText: string = '';
  private fallBannerUntil: number = 0;
  private nearPitEdge: boolean = false;
  private highContrast: boolean = false;

  constructor() {
    this.assetManager = UIAssetManager.getInstance();
  }

  public showFallBanner(charName: string): void {
    this.fallBannerText = `RƠI HỐ! ${charName.toUpperCase()} ĐÃ BỊ ĐÀO RƠI VỰC!`;
    this.fallBannerUntil = Date.now() + 2000;
  }

  public setHighContrast(enabled: boolean): void {
    this.highContrast = enabled;
  }

  public notifyWindChanged(): void {
    this.windChangedAt = Date.now();
  }

  public showToast(text: string, color: string = '#FCA5A5', durationMs: number = 1600): void {
    this.toastText = text;
    this.toastColor = color;
    this.toastUntil = Date.now() + durationMs;
  }

  public setHover(x: number, y: number): void {
    this.hoverX = x;
    this.hoverY = y;
  }

  private isHover(x: number, y: number, w: number, h: number): boolean {
    return isPointInRect(this.hoverX, this.hoverY, x, y, w, h);
  }

  public isPointInteractive(x: number, y: number): boolean {
    const by = VIEWPORT_HEIGHT - 96;
    if (x >= 16 && x <= 112 && y >= 72 && y <= 98) return true;
    const muteX = VIEWPORT_WIDTH - 220 - 110;
    if (x >= muteX && x <= muteX + 96 && y >= 72 && y <= 98) return true;

    // Minimap
    const mmX = VIEWPORT_WIDTH - 220 - 14;
    if (x >= mmX && x <= mmX + 220 && y >= 14 && y <= 124) return true;
    // Nút Focus về nhân vật hiện tại
    if (isPointInRect(x, y, VIEWPORT_WIDTH - 116, 130, 102, 22)) return true;

    if (y < by) return false;
    const ctrlX = 110;
    if (x >= ctrlX && x <= ctrlX + 98 && y >= by + 14 && y <= by + 82) return true;
    if (x >= 226 && x <= 636 && y >= by + 34 && y <= by + 60) return true;
    if (x >= 648 && x <= 730 && y >= by + 14 && y <= by + 80) return true;
    if (x >= 746 && x <= 986 && y >= by + 12 && y <= by + 94) return true;
    if (x >= 992 && x <= 1084 && y >= by + 12 && y <= by + 90) return true;
    return false;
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
    battleLogs?: BattleLogEntry[],
    isMuted: boolean = false,
    viewerTeam: 1 | 2 = 1
  ): void {
    ctx.save();

    // 1. Top Bar: Khiên Gió Hoàng Kim, Đồng hồ quả lắc, Turn Order & Thẻ Phe Ta / Phe Địch
    this.renderTopBar(ctx, wind, turnTimer, turnOrder, characters, isMuted, viewerTeam);

    // 2. Minimap (220 x 110 px) Khung gỗ vàng đồng có đinh tán
    this.renderMinimap(ctx, terrain, characters, camera, viewerTeam);

    // 3. Bảng Nhật Ký Chiến Trường (Combat Log)
    if (phase !== 'lobby' && phase !== 'game_over' && battleLogs && battleLogs.length > 0) {
      this.renderCombatLog(ctx, battleLogs);
    }

    // 4. Bottom Control HUD
    if (phase !== 'lobby' && phase !== 'game_over') {
      this.nearPitEdge = activeChar.isNearPitEdge(terrain);
      this.renderOffscreenTurnIndicator(ctx, activeChar, camera);
      this.renderBottomHUD(ctx, activeChar, chargingPower, combo);
      this.renderToast(ctx);
      this.renderFallBanner(ctx);
      this.renderHUDTooltip(ctx, activeChar, combo);
    }

    // 5. Banner Thông báo Lượt Flash
    if (turnBannerTimer && turnBannerTimer > 0 && phase !== 'lobby' && phase !== 'game_over') {
      this.renderTurnBanner(ctx, activeChar, turnBannerTimer);
    }

    ctx.restore();
  }

  private renderTopBar(
    ctx: CanvasRenderingContext2D,
    wind: WindState,
    turnTimer: number,
    turnOrder: Character[],
    characters: Character[],
    isMuted: boolean,
    viewerTeam: 1 | 2 = 1
  ): void {
    const cx = VIEWPORT_WIDTH / 2;
    const cy = 34;

    // A. Khiên Bảng Gió Hoàng Kim Gunny
    const plaqueW = 232;
    const plaqueH = 50;
    const px = cx - plaqueW / 2;
    const py = cy - plaqueH / 2;

    // Cánh trang trí 2 bên khiên gió (Golden Wings)
    ctx.save();
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 2;
    // Cánh trái
    ctx.beginPath();
    ctx.moveTo(px + 2, py + 12);
    ctx.lineTo(px - 18, py + 6);
    ctx.lineTo(px - 12, py + 24);
    ctx.lineTo(px - 18, py + 38);
    ctx.lineTo(px + 2, py + 36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cánh phải
    ctx.beginPath();
    ctx.moveTo(px + plaqueW - 2, py + 12);
    ctx.lineTo(px + plaqueW + 18, py + 6);
    ctx.lineTo(px + plaqueW + 12, py + 24);
    ctx.lineTo(px + plaqueW + 18, py + 38);
    ctx.lineTo(px + plaqueW - 2, py + 36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const windFlashAge = Date.now() - this.windChangedAt;
    if (this.windChangedAt > 0 && windFlashAge < 850) {
      const pulse = Math.sin((windFlashAge / 850) * Math.PI * 3) * 0.5 + 0.5;
      ctx.save();
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.25 + 0.45 * pulse})`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(px - 2, py - 2, plaqueW + 4, plaqueH + 4, 14);
      ctx.stroke();
      ctx.restore();
    }
    drawBeveledPanel(ctx, px, py, plaqueW, plaqueH, {
      theme: 'royal',
      radius: 12,
      rivets: true,
      borderWidth: 4
    });

    // Dòng gió động (Wind Stream)
    if (wind.speed > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(px + 5, py + 5, plaqueW - 10, plaqueH - 10, 8);
      ctx.clip();

      const flowSpeed = wind.direction * (0.04 * wind.speed + 0.02);
      const flowOffset = (Date.now() * flowSpeed) % 40;
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
      ctx.lineWidth = 1.4;
      for (let sx = -40; sx < plaqueW + 40; sx += 24) {
        const streamX = px + 5 + ((sx + flowOffset + 600) % (plaqueW + 40));
        ctx.beginPath();
        ctx.moveTo(streamX, py + 31);
        ctx.quadraticCurveTo(streamX + 8 * wind.direction, py + 27, streamX + 16 * wind.direction, py + 32);
        ctx.stroke();
      }
      ctx.restore();
    }

    const isWindRight = wind.direction === 1;
    const windDirectionLabel = isWindRight ? 'GIÓ PHẢI ▶' : '◀ GIÓ TRÁI';
    drawOutlinedText(ctx, windDirectionLabel, cx, py + 15, {
      font: `800 11px ${GUNNY_FONT}`,
      fill: isWindRight ? '#7DD3FC' : '#FCD34D',
      stroke: '#2B180A',
      lineWidth: 2.5,
      align: 'center'
    });

    const arrowW = 32;
    const arrowH = 20;
    this.assetManager.drawIcon(ctx, 'wind_arrow', cx - 72, py + 20, arrowW, arrowH, !isWindRight);
    this.assetManager.drawIcon(ctx, 'wind_arrow', cx + 40, py + 20, arrowW, arrowH, !isWindRight);

    drawOutlinedText(ctx, `${wind.speed.toFixed(1)}`, cx, py + 39, {
      font: `800 24px ${GUNNY_NUM_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 4,
      align: 'center'
    });

    // B. Đồng hồ quả lắc đếm ngược lượt
    const timerY = cy + 49;
    const isWarning = turnTimer <= 5;
    const r = 25;

    // Dây nối từ khiên gió xuống đồng hồ
    ctx.fillStyle = '#B45309';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 2;
    ctx.fillRect(cx - 4, py + plaqueH - 2, 8, 8);
    ctx.strokeRect(cx - 4, py + plaqueH - 2, 8, 8);

    if (isWarning) {
      const pulse = 1 + 0.14 * Math.sin(Date.now() / 85);
      ctx.beginPath();
      ctx.arc(cx, timerY, (r + 8) * pulse, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
      ctx.fill();
    }

    ctx.beginPath();
    ctx.arc(cx, timerY, r + 4, 0, Math.PI * 2);
    ctx.fillStyle = '#2B180A';
    ctx.fill();

    const goldGrad = ctx.createLinearGradient(cx, timerY - r, cx, timerY + r);
    goldGrad.addColorStop(0, '#FEF08A');
    goldGrad.addColorStop(0.4, '#EAB308');
    goldGrad.addColorStop(1, '#78350F');
    ctx.beginPath();
    ctx.arc(cx, timerY, r, 0, Math.PI * 2);
    ctx.fillStyle = goldGrad;
    ctx.fill();

    let timerBg = '#1E1008';
    if (isWarning) {
      timerBg = Math.sin(Date.now() / 110) > 0 ? '#DC2626' : '#7F1D1D';
    }
    ctx.beginPath();
    ctx.arc(cx, timerY, r - 3.5, 0, Math.PI * 2);
    ctx.fillStyle = timerBg;
    ctx.fill();

    const progressRatio = Math.max(0, Math.min(1, turnTimer / 20));
    ctx.beginPath();
    ctx.arc(cx, timerY, r - 3.5, -Math.PI / 2, -Math.PI / 2 + progressRatio * Math.PI * 2, false);
    ctx.strokeStyle = isWarning ? '#FEF08A' : '#38BDF8';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(cx, timerY - 7, r - 7, 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fill();

    drawOutlinedText(ctx, `${Math.ceil(turnTimer)}`, cx, timerY + 1, {
      font: `800 21px ${GUNNY_NUM_FONT}`,
      fill: isWarning ? '#FEF08A' : '#FFFFFF',
      stroke: '#2B180A',
      lineWidth: 4,
      align: 'center',
      baseline: 'middle'
    });

    // C. Thẻ Phe Ta (Trái - Xanh Lá) & Phe Địch (Phải - Đỏ) theo góc nhìn từng Client
    const myTeamChars = characters.filter((c) => c.team === viewerTeam);
    const enemyTeamChars = characters.filter((c) => c.team !== viewerTeam);
    const cardW = 216;
    this.renderGlossyTeamCard(ctx, 16, 12, cardW, 'PHE TA (BẠN)', '#22C55E', myTeamChars);
    const team2X = VIEWPORT_WIDTH - 234 - cardW;
    this.renderGlossyTeamCard(ctx, team2X, 12, cardW, 'PHE ĐỊCH', '#EF4444', enemyTeamChars);

    // D. Hàng đợi Delay Queue dạng thẻ Avatar mini
    this.renderTurnQueue(ctx, cx, timerY + 34, turnOrder);

    // E. Nút Về Sảnh (16, 72, 96, 26) & Nút Âm Thanh (muteX, 72, 96, 26)
    drawGlossyButton(ctx, 16, 72, 96, 26, {
      theme: 'slate',
      label: 'VỀ SẢNH',
      iconKey: 'icon_exit',
      assetManager: this.assetManager,
      hovered: this.isHover(16, 72, 96, 26),
      fontSize: 11,
      radius: 6
    });

    const muteX = VIEWPORT_WIDTH - 220 - 110;
    drawGlossyButton(ctx, muteX, 72, 96, 26, {
      theme: isMuted ? 'slate' : 'blue',
      label: isMuted ? 'TẮT TIẾNG' : 'ÂM THANH',
      iconKey: isMuted ? 'sound_off' : 'sound_on',
      assetManager: this.assetManager,
      hovered: this.isHover(muteX, 72, 96, 26),
      fontSize: 10.5,
      radius: 6
    });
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
    const cardH = isMulti ? 72 : 56;

    drawBeveledPanel(ctx, x, y, cardW, cardH, { theme: 'dark_wood', radius: 9, borderWidth: 4 });

    // Avatar Chibi mini đầu thẻ (ưu tiên Boss nếu là đội Phó Bản)
    const lead = teamChars.find((c) => c.isBoss) ?? teamChars[0];
    if (lead) {
      const avX = x + 22;
      const avY = y + cardH / 2;
      ctx.fillStyle = teamColor === '#EF4444' ? '#7F1D1D' : '#1E3A8A';
      ctx.beginPath();
      ctx.arc(avX, avY, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      drawChibiGunner(ctx, {
        x: avX,
        y: avY + 2,
        scale: 0.44,
        facing: 1,
        team: lead.team,
        isBoss: lead.isBoss,
        hasWing: false,
        hasHat: true,
        hasCloth: true
      });
    }

    const contentX = x + 42;
    const contentW = cardW - 50;

    drawOutlinedText(ctx, title, contentX, y + 18, {
      font: `800 12px ${GUNNY_FONT}`,
      fill: teamColor === '#EF4444' ? '#FCA5A5' : '#93C5FD',
      stroke: '#2B180A',
      lineWidth: 2.5
    });

    for (let i = 0; i < teamChars.length; i++) {
      const c = teamChars[i];
      const barY = isMulti ? y + 24 + i * 20 : y + 25;
      const barH = isMulti ? 15 : 18;
      const barW = contentW;
      const hpRatio = Math.max(0, Math.min(1, c.hp / c.maxHp));
      const bx = contentX;

      ctx.fillStyle = '#090D16';
      ctx.beginPath();
      ctx.roundRect(bx - 1, barY - 1, barW + 2, barH + 2, 4);
      ctx.fill();
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const hpGrad = ctx.createLinearGradient(bx, barY, bx, barY + barH);
      if (hpRatio > 0.5) {
        hpGrad.addColorStop(0, '#86EFAC');
        hpGrad.addColorStop(0.45, '#22C55E');
        hpGrad.addColorStop(1, '#15803D');
      } else if (hpRatio > 0.25) {
        hpGrad.addColorStop(0, '#FEF08A');
        hpGrad.addColorStop(0.45, '#EAB308');
        hpGrad.addColorStop(1, '#A16207');
      } else {
        hpGrad.addColorStop(0, '#FCA5A5');
        hpGrad.addColorStop(0.45, '#EF4444');
        hpGrad.addColorStop(1, '#991B1B');
      }

      ctx.fillStyle = hpGrad;
      ctx.beginPath();
      ctx.roundRect(bx, barY, barW * hpRatio, barH, 3);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
      ctx.fillRect(bx, barY, barW * hpRatio, barH / 2);

      const nameWithEnhance = c.enhanceLevel > 0 ? `${c.name} +${c.enhanceLevel}` : c.name;
      drawOutlinedText(ctx, nameWithEnhance, bx + 4, barY + barH - 4, {
        font: `800 10px ${GUNNY_FONT}`,
        fill: '#FFFFFF',
        stroke: '#2B180A',
        lineWidth: 2.5
      });

      // Buff badge nhỏ trên thanh máu (Băng / Ẩn)
      if (c.isFrozen()) {
        drawOutlinedText(ctx, 'BĂNG', bx + barW * 0.56, barY + barH - 4, {
          font: `800 9px ${GUNNY_FONT}`,
          fill: '#7DD3FC',
          stroke: '#0C4A6E',
          lineWidth: 2,
          align: 'center'
        });
      } else if (c.isInvisible()) {
        drawOutlinedText(ctx, 'ẨN', bx + barW * 0.56, barY + barH - 4, {
          font: `800 9px ${GUNNY_FONT}`,
          fill: '#E9D5FF',
          stroke: '#581C87',
          lineWidth: 2,
          align: 'center'
        });
      }

      const hpText = `${Math.ceil(c.hp)}/${c.maxHp}`;
      drawOutlinedText(ctx, hpText, bx + barW - 4, barY + barH - 4, {
        font: `800 10px ${GUNNY_NUM_FONT}`,
        fill: hpRatio <= 0.25 ? '#FEF08A' : '#FFFFFF',
        stroke: '#2B180A',
        lineWidth: 2.5,
        align: 'right'
      });
    }
  }

  private renderTurnQueue(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    turnOrder: Character[]
  ): void {
    const items = turnOrder.slice(0, 3);
    const chipW = 92;
    const gap = 6;
    const totalW = items.length * chipW + Math.max(0, items.length - 1) * gap;
    let sx = cx - totalW / 2;

    items.forEach((c, idx) => {
      const isFirst = idx === 0;
      const teamBg = c.team === 1 ? '#991B1B' : '#1E3A8A';
      const dotColor = c.team === 1 ? '#F87171' : '#60A5FA';
      ctx.fillStyle = '#2B180A';
      ctx.beginPath();
      ctx.roundRect(sx - 1, cy - 11, chipW + 2, 20, 6);
      ctx.fill();

      ctx.fillStyle = teamBg;
      ctx.beginPath();
      ctx.roundRect(sx, cy - 10, chipW, 18, 5);
      ctx.fill();
      ctx.strokeStyle = isFirst ? '#FACC15' : '#78350F';
      ctx.lineWidth = isFirst ? 1.5 : 1;
      ctx.stroke();

      // Đốm màu đội bên trái
      ctx.beginPath();
      ctx.arc(sx + 8, cy - 1, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = dotColor;
      ctx.fill();

      const shortName = c.name.length > 7 ? c.name.slice(0, 6) + '…' : c.name;
      drawOutlinedText(ctx, `${idx + 1}.${shortName}(${c.delay})`, sx + 14 + (chipW - 16) / 2, cy - 1, {
        font: `700 9.5px ${GUNNY_FONT}`,
        fill: isFirst ? '#FEF08A' : '#E2E8F0',
        stroke: '#2B180A',
        lineWidth: 2,
        align: 'center',
        baseline: 'middle'
      });
      sx += chipW + gap;
    });
  }

  private renderMinimap(
    ctx: CanvasRenderingContext2D,
    terrain: Terrain,
    characters: Character[],
    camera: Camera,
    viewerTeam: 1 | 2 = 1
  ): void {
    const mmW = 220;
    const mmH = 110;
    const mmX = VIEWPORT_WIDTH - mmW - 14;
    const mmY = 14;

    drawBeveledPanel(ctx, mmX - 4, mmY - 4, mmW + 8, mmH + 8, {
      theme: 'dark_wood',
      radius: 8,
      rivets: true,
      borderWidth: 4,
      gloss: false
    });

    ctx.fillStyle = '#090D16';
    ctx.fillRect(mmX, mmY, mmW, mmH);

    // Lưới radar
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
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

    ctx.drawImage(terrain.getCanvas(), mmX, mmY, mmW, mmH);

    // Quét Radar
    const sweepAngle = (Date.now() / 1400) % (Math.PI * 2);
    const radarCenterX = mmX + mmW / 2;
    const radarCenterY = mmY + mmH / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(mmX, mmY, mmW, mmH);
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(radarCenterX, radarCenterY);
    ctx.lineTo(radarCenterX + Math.cos(sweepAngle) * mmW, radarCenterY + Math.sin(sweepAngle) * mmW);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    // Chấm người chơi
    const pingRatio = (Date.now() % 1200) / 1200;
    for (const c of characters) {
      if (!c.isAlive) continue;
      const dotX = mmX + (c.x / MAP_WIDTH) * mmW;
      const dotY = mmY + (c.y / MAP_HEIGHT) * mmH;

      ctx.beginPath();
      ctx.arc(dotX, dotY, 4 + pingRatio * 6, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.7 * (1 - pingRatio)})`;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(dotX, dotY, 4, 0, Math.PI * 2);
      ctx.fillStyle = c.team === viewerTeam ? '#22C55E' : '#EF4444';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Khung Camera Viewport & Thước 10 Khúc Gunny
    const viewX = mmX + (camera.x / MAP_WIDTH) * mmW;
    const viewY = mmY + (camera.y / MAP_HEIGHT) * mmH;
    const viewW = (VIEWPORT_WIDTH / MAP_WIDTH) * mmW;
    const viewH = (VIEWPORT_HEIGHT / MAP_HEIGHT) * mmH;

    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2;
    ctx.strokeRect(viewX, viewY, viewW, viewH);

    ctx.save();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.5;
    for (let s = 0; s <= 10; s++) {
      const rx = viewX + (s / 10) * viewW;
      const tickH = s === 0 || s === 5 || s === 10 ? 6 : 3;
      ctx.beginPath();
      ctx.moveTo(rx, viewY);
      ctx.lineTo(rx, viewY + tickH);
      ctx.stroke();
    }
    drawOutlinedText(ctx, '10 KHÚC / MÀN', mmX + mmW - 6, mmY + mmH - 5, {
      font: `800 10px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 2.5,
      align: 'right'
    });
    ctx.restore();

    // Nút FOCUS về nhân vật của bạn dưới góc phải Minimap
    const focX = VIEWPORT_WIDTH - 116;
    const focY = 130;
    drawGlossyButton(ctx, focX, focY, 102, 22, {
      theme: 'orange',
      label: 'VỀ TÔI [H]',
      hovered: this.isHover(focX, focY, 102, 22),
      fontSize: 10.5,
      radius: 5
    });
  }

  /**
   * Thanh điều khiển đáy chuẩn Flash Gunny PC (Bronze & Mahogany Console)
   */
  private renderBottomHUD(
    ctx: CanvasRenderingContext2D,
    char: Character,
    chargingPower: number,
    combo: TurnComboState
  ): void {
    const bottomH = 96;
    const by = VIEWPORT_HEIGHT - bottomH;

    // A. Khung Đế Gỗ Đồng Gunny
    ctx.fillStyle = '#2B180A';
    ctx.fillRect(0, by - 5, VIEWPORT_WIDTH, bottomH + 5);

    const goldGrad = ctx.createLinearGradient(0, by - 3, 0, by + 3);
    goldGrad.addColorStop(0, '#FEF08A');
    goldGrad.addColorStop(0.5, '#D97706');
    goldGrad.addColorStop(1, '#78350F');
    ctx.fillStyle = goldGrad;
    ctx.fillRect(0, by - 3, VIEWPORT_WIDTH, 5);

    const baseGrad = ctx.createLinearGradient(0, by + 2, 0, VIEWPORT_HEIGHT);
    baseGrad.addColorStop(0, '#5C3116');
    baseGrad.addColorStop(0.35, '#3E1F0D');
    baseGrad.addColorStop(1, '#221006');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, by + 2, VIEWPORT_WIDTH, bottomH);

    // Bóng kính nhẹ trên thanh đế & Đinh tán trang trí
    ctx.fillStyle = 'rgba(254, 240, 138, 0.08)';
    ctx.fillRect(0, by + 2, VIEWPORT_WIDTH, 14);
    for (let rx = 18; rx < VIEWPORT_WIDTH; rx += 230) {
      drawRivet(ctx, rx, by + 7, 2.5);
    }

    // Dải phân cách kim loại giữa các cụm
    const drawSep = (sx: number) => {
      ctx.fillStyle = '#2B180A';
      ctx.fillRect(sx - 1, by + 8, 3, bottomH - 14);
      ctx.fillStyle = '#D97706';
      ctx.fillRect(sx, by + 8, 1.2, bottomH - 14);
    };
    drawSep(216);
    drawSep(738);

    // B. VÒNG TRÒN GÓC BẮN FLASH
    this.renderFlashAngleDial(ctx, 62, by + 36, char);

    // B1. 4 Nút Điều Khiển Màn Hình (110..208)
    const ctrlX = 110;
    this.renderOnScreenButton(ctx, ctrlX, by + 14, 46, 32, '◀', 'Trái');
    this.renderOnScreenButton(ctx, ctrlX + 52, by + 14, 46, 32, '▶', 'Phải');
    this.renderOnScreenButton(ctx, ctrlX, by + 50, 46, 32, '▲', 'Góc+');
    this.renderOnScreenButton(ctx, ctrlX + 52, by + 50, 46, 32, '▼', 'Góc-');

    // C. CỤM TRUNG TÂM: Thể Lực + Thanh Lực 10 vạch + Thanh Nộ
    this.renderCenterPowerSystem(ctx, 431, by + 34, char, chargingPower, combo);

    // Nút BẮN lớn (648..730, by+14..by+80)
    const shootBtnX = 648;
    const shootBtnY = by + 14;
    const shootBtnW = 82;
    const shootBtnH = 66;
    const isCharging = chargingPower > 0;
    drawGlossyButton(ctx, shootBtnX, shootBtnY, shootBtnW, shootBtnH, {
      theme: isCharging ? 'orange' : 'red',
      label: 'BẮN',
      subLabel: '[SPACE]',
      hovered: this.isHover(shootBtnX, shootBtnY, shootBtnW, shootBtnH),
      pressed: isCharging,
      fontSize: 21,
      radius: 10
    });

    // D. Lưới Đạo Cụ + Nút POW + Nút PASS
    this.renderTacticalItemGrid(ctx, 746, by + 12, char, combo);
  }

  private renderFlashAngleDial(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    char: Character
  ): void {
    const weaponDef = WEAPONS_DATA[char.weaponId];
    const r = 34;

    ctx.beginPath();
    ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
    ctx.fillStyle = '#2B180A';
    ctx.fill();

    const goldGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    goldGrad.addColorStop(0, '#FEF08A');
    goldGrad.addColorStop(0.3, '#EAB308');
    goldGrad.addColorStop(0.7, '#CA8A04');
    goldGrad.addColorStop(1, '#78350F');

    ctx.beginPath();
    ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
    ctx.fillStyle = goldGrad;
    ctx.fill();

    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      drawRivet(ctx, cx + Math.cos(angle) * (r - 1), cy + Math.sin(angle) * (r - 1), 2.3);
    }

    ctx.beginPath();
    ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
    ctx.fillStyle = '#090D16';
    ctx.fill();

    // Đường chân trời địa hình
    const terrainRad = char.terrainAngle;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(char.facing * terrainRad);
    ctx.beginPath();
    ctx.moveTo(-r + 6, 0);
    ctx.lineTo(r - 6, 0);
    ctx.strokeStyle = '#84CC16';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Vạch chia độ mỗi 15°
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1;
    for (let deg = 0; deg <= 90; deg += 15) {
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

    // DẢI CUNG RẺ QUẠT XANH LÁ (Sector Fill + Arc) XOAY THEO ĐỊA HÌNH
    const minRad = (-weaponDef.minAngle * Math.PI) / 180;
    const maxRad = (-weaponDef.maxAngle * Math.PI) / 180;

    ctx.save();
    ctx.translate(cx, cy);
    if (char.facing === -1) ctx.scale(-1, 1);
    ctx.rotate(char.facing * terrainRad);

    // Tô rẻ quạt xanh bán trong suốt chuẩn Gunny gốc
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r - 6, maxRad, minRad, false);
    ctx.closePath();
    ctx.fillStyle = 'rgba(34, 197, 94, 0.32)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r - 7, maxRad, minRad, false);
    ctx.strokeStyle = '#4ADE80';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Kim mờ đánh dấu góc bắn lượt trước (Last Angle Marker)
    if (char.lastAngle !== null) {
      const lastRad = (-char.lastAngle * Math.PI) / 180;
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(lastRad) * (r - 7), Math.sin(lastRad) * (r - 7));
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.7)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Kim chỉ góc đỏ rực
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

    // Núm tâm
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#DC2626';
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Bảng LCD hiển thị góc bên dưới
    const badgeW = 90;
    const badgeH = 29;
    const badgeX = cx - badgeW / 2;
    const badgeY = cy + r - 4;

    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(badgeX - 1, badgeY - 1, badgeW + 2, badgeH + 2, 5);
    ctx.fill();

    ctx.fillStyle = '#180B05';
    ctx.beginPath();
    ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 4);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    drawOutlinedText(ctx, `${Math.round(char.weaponAngle)}°`, cx, badgeY + 17, {
      font: `800 19px ${GUNNY_NUM_FONT}`,
      fill: '#FACC15',
      stroke: '#2B180A',
      lineWidth: 3,
      align: 'center'
    });

    const slopeDeg = Math.round((char.terrainAngle * 180) / Math.PI);
    const trueDeg = Math.round(char.trueAngle);
    drawOutlinedText(ctx, `DỐC ${slopeDeg >= 0 ? '+' : ''}${slopeDeg}° • ${trueDeg}°`, cx, badgeY + 26, {
      font: `700 9px ${GUNNY_FONT}`,
      fill: '#FDE68A',
      stroke: '#2B180A',
      lineWidth: 2,
      align: 'center'
    });
  }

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

    // 0. COMBO PILLS PHÍA TRÊN
    if (combo && (combo.usedItems.length > 0 || combo.isPOW)) {
      const pillBadges: { label: string; icon: string; bg1: string; bg2: string }[] = [];
      if (combo.isPOW) pillBadges.push({ label: 'POW!', icon: 'pow', bg1: '#EF4444', bg2: '#7F1D1D' });

      for (const itId of combo.usedItems) {
        if (itId === 'plus_two') pillBadges.push({ label: '+2 (x3)', icon: 'plus_two', bg1: '#F59E0B', bg2: '#B45309' });
        else if (itId === 'plus_one') pillBadges.push({ label: '+1 (x2)', icon: 'plus_one', bg1: '#3B82F6', bg2: '#1D4ED8' });
        else if (itId === 'three_way') pillBadges.push({ label: '3 Tia', icon: 'three_way', bg1: '#06B6D4', bg2: '#0E7490' });
        else if (itId === 'dmg_50') pillBadges.push({ label: '+50%', icon: 'dmg_50', bg1: '#EF4444', bg2: '#991B1B' });
        else if (itId === 'dmg_30') pillBadges.push({ label: '+30%', icon: 'dmg_30', bg1: '#F59E0B', bg2: '#92400E' });
        else if (itId === 'dmg_10') pillBadges.push({ label: '+10%', icon: 'dmg_10', bg1: '#10B981', bg2: '#065F46' });
        else if (itId === 'airplane') pillBadges.push({ label: 'Bay', icon: 'airplane', bg1: '#3B82F6', bg2: '#1E3A8A' });
        else if (itId === 'freeze') pillBadges.push({ label: 'Băng', icon: 'ice_bullet', bg1: '#06B6D4', bg2: '#155E75' });
        else if (itId === 'invis') pillBadges.push({ label: 'Ẩn Thân', icon: 'stealth', bg1: '#8B5CF6', bg2: '#5B21B6' });
        else if (itId === 'heal') pillBadges.push({ label: 'Hồi Máu', icon: 'heal', bg1: '#22C55E', bg2: '#166534' });
      }

      const pillW = 70;
      const pillH = 21;
      const pillGap = 6;
      let totalDelayCost = 0;
      for (const itId of combo.usedItems) {
        totalDelayCost += ITEMS_DATA[itId]?.delayCost ?? 0;
      }
      const totalPillsW = pillBadges.length * pillW + (pillBadges.length - 1) * pillGap + 78;
      let startPillX = cx - totalPillsW / 2;
      const pillY = y - 42;

      pillBadges.forEach((pb) => {
        ctx.fillStyle = '#2B180A';
        ctx.beginPath();
        ctx.roundRect(startPillX - 1.5, pillY - 1.5, pillW + 3, pillH + 3, 6);
        ctx.fill();

        const pGrad = ctx.createLinearGradient(startPillX, pillY, startPillX, pillY + pillH);
        pGrad.addColorStop(0, pb.bg1);
        pGrad.addColorStop(1, pb.bg2);
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.roundRect(startPillX, pillY, pillW, pillH, 5);
        ctx.fill();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        this.assetManager.drawIcon(ctx, pb.icon, startPillX + 3, pillY + 2, 16, 16);
        drawOutlinedText(ctx, pb.label, startPillX + 45, pillY + 11, {
          font: `800 10px ${GUNNY_FONT}`,
          fill: '#FFFFFF',
          stroke: '#2B180A',
          lineWidth: 2,
          align: 'center',
          baseline: 'middle'
        });

        startPillX += pillW + pillGap;
      });

      // Badge tổng Delay cộng thêm của Combo
      ctx.fillStyle = '#1E1008';
      ctx.beginPath();
      ctx.roundRect(startPillX, pillY, 72, pillH, 5);
      ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      drawOutlinedText(ctx, `+${totalDelayCost} DLY`, startPillX + 36, pillY + 11, {
        font: `800 10px ${GUNNY_NUM_FONT}`,
        fill: '#FDE047',
        stroke: '#2B180A',
        lineWidth: 2,
        align: 'center',
        baseline: 'middle'
      });
    }

    // 1. THANH THỂ LỰC (STAMINA) PHÍA TRÊN (Xanh ngọc Gunny)
    const staminaH = 11;
    const staminaY = y - 21;
    const staminaRatio = Math.max(0, char.stamina / char.maxStamina);

    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(x - 2, staminaY - 2, barW + 4, staminaH + 4, 4);
    ctx.fill();

    ctx.fillStyle = '#090D16';
    ctx.fillRect(x, staminaY, barW, staminaH);

    const stamGrad = ctx.createLinearGradient(x, staminaY, x, staminaY + staminaH);
    stamGrad.addColorStop(0, '#BAE6FD');
    stamGrad.addColorStop(0.45, '#0EA5E9');
    stamGrad.addColorStop(1, '#0369A1');
    ctx.fillStyle = stamGrad;
    ctx.fillRect(x, staminaY, barW * staminaRatio, staminaH);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillRect(x, staminaY, barW * staminaRatio, staminaH / 2);

    for (let s = 50; s < char.maxStamina; s += 50) {
      const sx = x + (s / char.maxStamina) * barW;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx, staminaY);
      ctx.lineTo(sx, staminaY + staminaH);
      ctx.stroke();
    }

    drawOutlinedText(ctx, `THỂ LỰC: ${Math.round(char.stamina)}/${char.maxStamina}`, x, staminaY - 4, {
      font: `800 11px ${GUNNY_FONT}`,
      fill: this.highContrast ? '#FFFFFF' : '#7DD3FC',
      stroke: '#2B180A',
      lineWidth: 2.5
    });

    if (this.nearPitEdge) {
      drawOutlinedText(ctx, 'CẨN THẬN MÉP HỐ!', x + barW, staminaY - 4, {
        font: `800 11px ${GUNNY_FONT}`,
        fill: '#FCA5A5',
        stroke: '#7F1D1D',
        lineWidth: 2.5,
        align: 'right'
      });
    }

    // 2. THANH LỰC BẮN (0 - 100) CHIA 10 VẠCH LỚN
    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(x - 4, y - 4, barW + 8, barH + 8, 8);
    ctx.fill();

    const goldGrad = ctx.createLinearGradient(x, y, x, y + barH);
    goldGrad.addColorStop(0, '#FEF08A');
    goldGrad.addColorStop(0.35, '#EAB308');
    goldGrad.addColorStop(0.75, '#B45309');
    goldGrad.addColorStop(1, '#78350F');
    ctx.fillStyle = goldGrad;
    ctx.beginPath();
    ctx.roundRect(x - 2, y - 2, barW + 4, barH + 4, 6);
    ctx.fill();

    ctx.fillStyle = '#140A05';
    ctx.fillRect(x, y, barW, barH);

    const powerToShow = chargingPower > 0 ? chargingPower : char.power;
    if (powerToShow > 0) {
      const fillW = (powerToShow / 100) * barW;
      const powerGrad = ctx.createLinearGradient(x, y, x + barW, y);
      powerGrad.addColorStop(0, '#22C55E');
      powerGrad.addColorStop(0.45, '#FACC15');
      powerGrad.addColorStop(0.75, '#F97316');
      powerGrad.addColorStop(1, '#DC2626');
      ctx.fillStyle = powerGrad;
      ctx.fillRect(x, y, fillW, barH);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.fillRect(x, y, fillW, barH / 2);

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x + fillW, y);
      ctx.lineTo(x + fillW, y + barH);
      ctx.stroke();

      if (chargingPower > 0) {
        // Quầng lửa sáng ở mép lực đang nạp
        const sparkR = 6 + Math.sin(Date.now() / 60) * 2;
        const sparkGrad = ctx.createRadialGradient(x + fillW, y + barH / 2, 1, x + fillW, y + barH / 2, sparkR * 2);
        sparkGrad.addColorStop(0, '#FFFFFF');
        sparkGrad.addColorStop(0.5, 'rgba(253, 224, 71, 0.85)');
        sparkGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = sparkGrad;
        ctx.beginPath();
        ctx.arc(x + fillW, y + barH / 2, sparkR * 2, 0, Math.PI * 2);
        ctx.fill();

        drawOutlinedText(ctx, `ĐANG NẠP LỰC: ${Math.round(chargingPower)}`, cx, y - 6, {
          font: `800 12px ${GUNNY_FONT}`,
          fill: '#FEF08A',
          stroke: '#2B180A',
          lineWidth: 3,
          align: 'center'
        });
      }
    }

    // 10 VẠCH CHIA LỰC LỚN & VẠCH PHỤ
    for (let p = 0; p <= 100; p += 5) {
      const vx = x + (p / 100) * barW;
      const isMajor = p % 10 === 0;

      ctx.beginPath();
      ctx.moveTo(vx, y);
      ctx.lineTo(vx, y + barH);
      ctx.strokeStyle = isMajor ? 'rgba(255, 255, 255, 0.65)' : 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = isMajor ? 1.8 : 1;
      ctx.stroke();

      if (isMajor) {
        const numText = p === 50 ? '◆50' : `${p}`;
        drawOutlinedText(ctx, numText, vx, y + barH - 4, {
          font: `800 10px ${GUNNY_NUM_FONT}`,
          fill: p === 50 ? '#FEF08A' : 'rgba(255,255,255,0.85)',
          stroke: '#2B180A',
          lineWidth: 2.2,
          align: 'center'
        });
      }
    }

    // 3. VẠCH ĐÁNH DẤU LỰC CŨ (LAST POWER MARKER)
    if (char.lastPower !== null && char.lastPower > 0) {
      const markerX = x + (char.lastPower / 100) * barW;

      ctx.beginPath();
      ctx.moveTo(markerX, y + 1);
      ctx.lineTo(markerX - 6, y - 10);
      ctx.lineTo(markerX + 6, y - 10);
      ctx.closePath();
      ctx.fillStyle = '#EF4444';
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      drawOutlinedText(ctx, `CŨ:${char.lastPower}`, markerX, y - 12, {
        font: `800 10.5px ${GUNNY_NUM_FONT}`,
        fill: '#FEF08A',
        stroke: '#2B180A',
        lineWidth: 2.5,
        align: 'center'
      });

      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(markerX, y);
      ctx.lineTo(markerX, y + barH);
      ctx.stroke();
    }

    // Số lực hiện tại góc phải
    drawOutlinedText(ctx, `LỰC: ${Math.round(powerToShow)}`, x + barW, y + barH + 21, {
      font: `800 16px ${GUNNY_NUM_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 3.5,
      align: 'right'
    });

    // 4. THANH NỘ KHÍ (RAGE 100%)
    const rageH = 9;
    const rageY = y + barH + 8;
    const rageRatio = Math.max(0, char.rage / 100);
    const isPOWReady = char.rage >= 100;

    ctx.fillStyle = '#2B180A';
    ctx.fillRect(x - 2, rageY - 2, barW - 76, rageH + 4);
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x, rageY, barW - 80, rageH);

    const rageGrad = ctx.createLinearGradient(x, rageY, x, rageY + rageH);
    if (isPOWReady) {
      rageGrad.addColorStop(0, '#FEF08A');
      rageGrad.addColorStop(0.5, '#F59E0B');
      rageGrad.addColorStop(1, '#DC2626');
    } else {
      rageGrad.addColorStop(0, '#FCA5A5');
      rageGrad.addColorStop(0.5, '#EF4444');
      rageGrad.addColorStop(1, '#991B1B');
    }
    ctx.fillStyle = rageGrad;
    ctx.fillRect(x, rageY, (barW - 80) * rageRatio, rageH);

    const rageText = isPOWReady ? 'NỘ ĐẦY! BẬT POW [B]' : `NỘ KHÍ: ${Math.round(char.rage)}%`;
    drawOutlinedText(ctx, rageText, x, rageY + rageH + 12, {
      font: `800 11.5px ${GUNNY_FONT}`,
      fill: isPOWReady ? '#FDE047' : '#FCA5A5',
      stroke: '#2B180A',
      lineWidth: 2.5
    });
  }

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
      if (it.id === 'pow') continue;

      const col = i % 5;
      const row = Math.floor(i / 5);
      const bx = startX + col * (btnW + gap);
      const by = startY + row * (btnH + gap);

      const isUsed = combo.usedItems.includes(it.id);
      const healExhausted = it.id === 'heal' && char.healUsedCount >= 2;
      const canAfford = char.stamina >= it.staminaCost && !healExhausted;
      const hovered = this.isHover(bx, by, btnW, btnH);

      ctx.save();
      if (hovered && canAfford) {
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.48)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.roundRect(bx - 3, by - 3, btnW + 6, btnH + 6, 7);
        ctx.stroke();
      }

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
        btnGrad.addColorStop(0, hovered ? '#92400E' : '#6B3819');
        btnGrad.addColorStop(0.5, '#4A2511');
        btnGrad.addColorStop(1, '#261207');
      } else {
        btnGrad.addColorStop(0, '#1E293B');
        btnGrad.addColorStop(1, '#0F172A');
      }
      ctx.fillStyle = btnGrad;
      ctx.beginPath();
      ctx.roundRect(bx, by, btnW, btnH, 5);
      ctx.fill();

      let slotStroke = '#334155';
      if (isUsed) slotStroke = '#FEF08A';
      else if (hovered) slotStroke = '#FDE047';
      else if (canAfford) slotStroke = '#D97706';
      ctx.strokeStyle = slotStroke;
      ctx.lineWidth = isUsed || hovered ? 2 : 1.4;
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.roundRect(bx, by, btnW, btnH / 2, [5, 5, 0, 0]);
      ctx.fill();

      ctx.save();
      if (!canAfford && !isUsed) ctx.globalAlpha = 0.4;
      this.assetManager.drawIcon(ctx, it.id, bx + 5, by + 4, btnW - 10, btnH - 8);
      ctx.restore();

      // Phím tắt
      ctx.fillStyle = '#2B180A';
      ctx.beginPath();
      ctx.roundRect(bx + 1, by + 1, 15, 13, 3);
      ctx.fill();
      ctx.font = `800 10.5px ${GUNNY_NUM_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FEF08A';
      ctx.fillText(it.key, bx + 8.5, by + 11);

      // Stamina cost
      drawOutlinedText(ctx, `${it.staminaCost}`, bx + btnW - 2, by + btnH - 3, {
        font: `800 10px ${GUNNY_NUM_FONT}`,
        fill: canAfford ? '#4ADE80' : '#F87171',
        stroke: '#2B180A',
        lineWidth: 2.2,
        align: 'right'
      });

      // Số lượt còn lại cho Hồi Máu (2/2)
      if (it.id === 'heal') {
        const left = Math.max(0, 2 - char.healUsedCount);
        drawOutlinedText(ctx, `${left}/2`, bx + btnW - 2, by + 11, {
          font: `800 9.5px ${GUNNY_NUM_FONT}`,
          fill: left > 0 ? '#FEF08A' : '#F87171',
          stroke: '#2B180A',
          lineWidth: 2,
          align: 'right'
        });
      }

      if (!canAfford && !isUsed) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.beginPath();
        ctx.roundRect(bx, by, btnW, btnH, 5);
        ctx.fill();
      }
      ctx.restore();
    }

    // NÚT POW [B] (992..1084, by+12..by+52) - Cầu lửa nổi bật chuẩn Gunny PC
    const powX = startX + 5 * (btnW + gap) + 6;
    const powY = startY;
    const powW = 92;
    const powH = 40;
    const isPOWActive = combo.isPOW;
    const isPOWReady = char.rage >= 100;
    const powHover = this.isHover(powX, powY, powW, powH);

    ctx.save();
    if (isPOWReady || isPOWActive) {
      const pulse = Math.sin(Date.now() / 130) * 0.35 + 0.65;
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.4 + 0.45 * pulse})`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(powX - 3, powY - 3, powW + 6, powH + 6, 10);
      ctx.stroke();
    }
    drawGlossyButton(ctx, powX, powY, powW, powH, {
      theme: isPOWReady || isPOWActive ? 'red' : 'disabled',
      label: 'POW [B]',
      iconKey: 'pow',
      assetManager: this.assetManager,
      hovered: powHover,
      fontSize: 13.5,
      radius: 18
    });
    ctx.restore();

    // NÚT BỎ LƯỢT [P] (992..1084, by+56..by+90)
    const passX = powX;
    const passY = powY + powH + 4;
    const passW = powW;
    const passH = 34;
    drawGlossyButton(ctx, passX, passY, passW, passH, {
      theme: 'slate',
      label: 'PASS [P]',
      iconKey: 'pass',
      assetManager: this.assetManager,
      hovered: this.isHover(passX, passY, passW, passH),
      fontSize: 12.5,
      radius: 7
    });
  }

  private renderOffscreenTurnIndicator(
    ctx: CanvasRenderingContext2D,
    activeChar: Character,
    camera: Camera
  ): void {
    const sx = activeChar.x - camera.x;
    const sy = activeChar.y - camera.y;
    if (sx >= 20 && sx <= VIEWPORT_WIDTH - 20) return;

    const isLeft = sx < 20;
    const ix = isLeft ? 34 : VIEWPORT_WIDTH - 34;
    const iy = Math.max(150, Math.min(VIEWPORT_HEIGHT - 160, sy));
    const bounce = Math.sin(Date.now() / 160) * 5;
    const drawX = ix + (isLeft ? bounce : -bounce);

    ctx.save();
    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.arc(drawX, iy, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = activeChar.team === 1 ? '#DC2626' : '#2563EB';
    ctx.beginPath();
    ctx.arc(drawX, iy, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2;
    ctx.stroke();

    drawOutlinedText(ctx, isLeft ? '◀' : '▶', drawX, iy + 1, {
      font: `800 16px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 2.5,
      align: 'center',
      baseline: 'middle'
    });
    ctx.restore();
  }

  private renderToast(ctx: CanvasRenderingContext2D): void {
    const remaining = this.toastUntil - Date.now();
    if (remaining <= 0 || !this.toastText) return;

    ctx.save();
    ctx.globalAlpha = remaining < 300 ? remaining / 300 : 1;
    const tw = Math.min(460, Math.max(240, this.toastText.length * 8.5 + 36));
    const th = 32;
    const tx = VIEWPORT_WIDTH / 2 - tw / 2;
    const ty = VIEWPORT_HEIGHT - 146;

    ctx.fillStyle = 'rgba(20, 10, 4, 0.92)';
    ctx.beginPath();
    ctx.roundRect(tx, ty, tw, th, 8);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.stroke();

    drawOutlinedText(ctx, this.toastText, VIEWPORT_WIDTH / 2, ty + 17, {
      font: `800 13px ${GUNNY_FONT}`,
      fill: this.toastColor,
      stroke: '#2B180A',
      lineWidth: 2.5,
      align: 'center',
      baseline: 'middle'
    });
    ctx.restore();
  }

  private renderFallBanner(ctx: CanvasRenderingContext2D): void {
    const remaining = this.fallBannerUntil - Date.now();
    if (remaining <= 0 || !this.fallBannerText) return;

    ctx.save();
    ctx.globalAlpha = remaining < 350 ? remaining / 350 : 1;
    drawBeveledPanel(ctx, VIEWPORT_WIDTH / 2 - 220, 140, 440, 46, {
      theme: 'forge',
      radius: 10,
      rivets: true,
      borderWidth: 4
    });
    drawOutlinedText(ctx, this.fallBannerText, VIEWPORT_WIDTH / 2, 164, {
      font: `800 17px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#7F1D1D',
      lineWidth: 3.5,
      align: 'center',
      baseline: 'middle'
    });
    ctx.restore();
  }

  private renderHUDTooltip(ctx: CanvasRenderingContext2D, char: Character, combo?: TurnComboState): void {
    const by = VIEWPORT_HEIGHT - 96;
    const startX = 746;
    const startY = by + 12;
    const btnW = 42;
    const btnH = 38;
    const gap = 6;

    // Hover vào dải Combo Pills phía trên thanh lực
    if (combo && combo.usedItems.length > 0 && isPointInRect(this.hoverX, this.hoverY, 226, by - 10, 410, 26)) {
      const names = combo.usedItems.map((id) => ITEMS_DATA[id]?.name ?? id).join(' + ');
      drawTooltip(
        ctx,
        this.hoverX,
        this.hoverY,
        'Chuỗi Combo Hiện Tại',
        [
          names,
          'Lưu ý: POW không dùng chung với Bay hoặc Đạn Băng.',
          '3 Tia không dùng chung với Bay hoặc Đạn Băng.'
        ],
        VIEWPORT_WIDTH,
        VIEWPORT_HEIGHT
      );
      return;
    }

    const items = Object.values(ITEMS_DATA);
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.id === 'pow') continue;
      const col = i % 5;
      const row = Math.floor(i / 5);
      const bx = startX + col * (btnW + gap);
      const iy = startY + row * (btnH + gap);

      if (this.isHover(bx, iy, btnW, btnH)) {
        const enough = char.stamina >= it.staminaCost;
        const lines = [
          it.description,
          `Tiêu hao: ${it.staminaCost} Thể lực | +${it.delayCost} Delay`,
          enough ? 'Trạng thái: Sẵn sàng sử dụng' : 'Trạng thái: Không đủ Thể lực!'
        ];
        if (it.id === 'heal') {
          lines.push(`Số lượt còn lại trong trận: ${Math.max(0, 2 - char.healUsedCount)} / 2`);
        }
        drawTooltip(ctx, this.hoverX, this.hoverY, `[${it.key}] ${it.name}`, lines, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
        return;
      }
    }

    const powX = startX + 5 * (btnW + gap) + 6;
    if (this.isHover(powX, startY, 92, 40)) {
      const pow = ITEMS_DATA.pow;
      drawTooltip(
        ctx,
        this.hoverX,
        this.hoverY,
        `[B] ${pow.name}`,
        [pow.description, `Yêu cầu: 100% Nộ (Hiện tại: ${Math.round(char.rage)}%)`],
        VIEWPORT_WIDTH,
        VIEWPORT_HEIGHT
      );
    } else if (this.isHover(powX, startY + 44, 92, 34)) {
      drawTooltip(
        ctx,
        this.hoverX,
        this.hoverY,
        '[P] Bỏ Lượt (Pass)',
        ['Bỏ qua lượt bắn hiện tại, chỉ cộng +100 Delay để giành lượt sau sớm hơn.'],
        VIEWPORT_WIDTH,
        VIEWPORT_HEIGHT
      );
    }
  }

  private renderTurnBanner(
    ctx: CanvasRenderingContext2D,
    activeChar: Character,
    timer: number
  ): void {
    ctx.save();

    let alpha = 1.0;
    if (timer > 1.7) alpha = (2.0 - timer) / 0.3;
    else if (timer < 0.4) alpha = timer / 0.4;
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    const bw = 390;
    const bh = 62;
    const bx = VIEWPORT_WIDTH / 2 - bw / 2;
    const by = 158;
    const isHuman = activeChar.team === 1;

    drawBeveledPanel(ctx, bx, by, bw, bh, {
      theme: isHuman ? 'forge' : 'royal',
      radius: 12,
      rivets: true,
      borderWidth: 4
    });

    const mainText = isHuman ? 'ĐẾN LƯỢT CỦA BẠN!' : `LƯỢT: ${activeChar.name.toUpperCase()}`;
    drawOutlinedText(ctx, mainText, VIEWPORT_WIDTH / 2, by + 29, {
      font: `800 23px ${GUNNY_FONT}`,
      fill: isHuman ? '#FEF08A' : '#93C5FD',
      stroke: '#2B180A',
      lineWidth: 4,
      align: 'center'
    });

    const subText = isHuman
      ? 'Chỉnh góc, chọn đạo cụ và giữ [SPACE] để nạp lực bắn!'
      : 'Đối thủ đang tính toán quỹ đạo, chuẩn bị đỡ đòn!';
    ctx.font = `700 11px ${GUNNY_FONT}`;
    ctx.fillStyle = '#FDE68A';
    ctx.textAlign = 'center';
    ctx.fillText(subText, VIEWPORT_WIDTH / 2, by + 49);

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
    drawGlossyButton(ctx, x, y, w, h, {
      theme: 'slate',
      hovered: this.isHover(x, y, w, h),
      radius: 6,
      goldBorder: true
    });

    drawOutlinedText(ctx, icon, x + w / 2, y + 14, {
      font: `800 15px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 2.5,
      align: 'center'
    });

    drawOutlinedText(ctx, subText, x + w / 2, y + 27, {
      font: `700 10px ${GUNNY_FONT}`,
      fill: '#FDE68A',
      stroke: '#2B180A',
      lineWidth: 2,
      align: 'center'
    });
  }

  private renderCombatLog(ctx: CanvasRenderingContext2D, logs?: BattleLogEntry[]): void {
    if (!logs || logs.length === 0) return;

    const logX = 16;
    const logY = 108;
    const logW = 266;
    const logH = 112;

    drawBeveledPanel(ctx, logX, logY, logW, logH, {
      theme: 'dark_wood',
      radius: 8,
      borderWidth: 3,
      gloss: false
    });

    ctx.fillStyle = '#2B1408';
    ctx.beginPath();
    ctx.roundRect(logX + 4, logY + 4, logW - 8, 20, [5, 5, 0, 0]);
    ctx.fill();

    drawOutlinedText(ctx, 'NHẬT KÝ CHIẾN TRƯỜNG', logX + 10, logY + 17, {
      font: `800 11px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 2
    });

    const recent = logs.slice(-4);
    recent.forEach((item, idx) => {
      const lineY = logY + 40 + idx * 18;

      ctx.fillStyle = item.color || '#FACC15';
      ctx.beginPath();
      ctx.roundRect(logX + 8, lineY - 11, 44, 14, 3);
      ctx.fill();

      ctx.font = `800 9.5px ${GUNNY_FONT}`;
      ctx.fillStyle = '#2B180A';
      ctx.textAlign = 'center';
      ctx.fillText(item.tag, logX + 30, lineY - 1);

      ctx.font = `600 11px ${GUNNY_FONT}`;
      ctx.fillStyle = '#FEF3C7';
      ctx.textAlign = 'left';
      const truncated = item.text.length > 31 ? item.text.slice(0, 30) + '…' : item.text;
      ctx.fillText(truncated, logX + 58, lineY);
    });
  }

  public handleClickHUD(
    screenX: number,
    screenY: number,
    _char: Character
  ): HUDActionResult | null {
    const bottomH = 96;
    const by = VIEWPORT_HEIGHT - bottomH;

    if (screenX >= 16 && screenX <= 112 && screenY >= 72 && screenY <= 98) {
      return { action: 'exit_lobby' };
    }

    const muteX = VIEWPORT_WIDTH - 220 - 110;
    if (screenX >= muteX && screenX <= muteX + 96 && screenY >= 72 && screenY <= 98) {
      return { action: 'mute' };
    }

    if (isPointInRect(screenX, screenY, VIEWPORT_WIDTH - 116, 130, 102, 22)) {
      return { action: 'focus_active' };
    }

    if (screenY < by) return null;

    const ctrlX = 110;
    if (screenX >= ctrlX && screenX <= ctrlX + 46 && screenY >= by + 14 && screenY <= by + 46) {
      return { action: 'move_left' };
    }
    if (screenX >= ctrlX + 52 && screenX <= ctrlX + 98 && screenY >= by + 14 && screenY <= by + 46) {
      return { action: 'move_right' };
    }

    if (screenX >= ctrlX && screenX <= ctrlX + 46 && screenY >= by + 50 && screenY <= by + 82) {
      return { action: 'angle_up' };
    }
    if (screenX >= ctrlX + 52 && screenX <= ctrlX + 98 && screenY >= by + 50 && screenY <= by + 82) {
      return { action: 'angle_down' };
    }

    const shootBtnX = 648;
    const shootBtnY = by + 14;
    const shootBtnW = 82;
    const shootBtnH = 66;
    if (screenX >= shootBtnX && screenX <= shootBtnX + shootBtnW && screenY >= shootBtnY && screenY <= shootBtnY + shootBtnH) {
      return { action: 'shoot' };
    }

    const barW = 410;
    const barH = 26;
    const barX = 226;
    const barY = by + 34;
    if (screenX >= barX && screenX <= barX + barW && screenY >= barY && screenY <= barY + barH) {
      const p = Math.max(5, Math.min(100, Math.round(((screenX - barX) / barW) * 100)));
      return { action: 'power_set', powerValue: p };
    }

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

    const powX = startX + 5 * (btnW + gap) + 6;
    const powY = startY;
    const powW = 92;
    const powH = 40;
    if (screenX >= powX && screenX <= powX + powW && screenY >= powY && screenY <= powY + powH) {
      return { action: 'pow' };
    }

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
