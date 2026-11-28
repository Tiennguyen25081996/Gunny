import { AIDifficulty, GameMode, MapId, WeaponId } from '../../types/game';
import { WEAPONS_DATA } from '../../data/weapons';
import { PlayerStore } from '../../systems/PlayerStore';
import { UIAssetManager } from '../uiAssets';
import { LobbyConfig } from '../LobbyUI';
import {
  GUNNY_FONT,
  GUNNY_NUM_FONT,
  isPointInRect,
  drawBeveledPanel,
  drawGlossyButton,
  drawOutlinedText,
  drawChibiGunner,
  drawGunnyChicken
} from '../GunnyTheme';

const MODE_ORDER: GameMode[] = ['ai_1v1', 'pve_boss', 'ai_2v2', 'pvp_1v1'];
const MODE_LABELS: Record<GameMode, string> = {
  ai_1v1: '1v1 Đấu Máy',
  pve_boss: 'Phó Bản Boss',
  ai_2v2: '2v2 Tổ Đội',
  pvp_1v1: '1v1 Đấu Đôi',
  online_pvp: 'Online'
};

const DIFF_ORDER: AIDifficulty[] = ['easy', 'normal', 'hard'];
const DIFF_LABELS: Record<AIDifficulty, string> = {
  easy: 'Dễ (Gà Con)',
  normal: 'Vừa (Trung Cấp)',
  hard: 'Khó (Cao Thủ)'
};

const WEAPON_ORDER: WeaponId[] = ['brick', 'thunder', 'fridge', 'bazooka', 'boomerang'];
const MAP_ORDER: MapId[] = ['windy_canyon', 'chicken_island', 'ancient_castle'];
const MAP_LABELS: Record<MapId, string> = {
  windy_canyon: 'Hẻm Núi Gió',
  chicken_island: 'Đảo Gà',
  ancient_castle: 'Lâu Đài Cổ'
};

export type MobileLobbyAction =
  | 'start'
  | 'inventory'
  | 'blacksmith'
  | 'shop'
  | 'settings'
  | 'treasure'
  | 'card_game'
  | 'farm'
  | 'online_room'
  | 'rename'
  | 'logout'
  | 'mute'
  | 'handled'
  | null;

/**
 * MobileLobbyUI.ts - Giao diện Sảnh Chờ tối ưu cho màn hình cảm ứng Mobile:
 * - Nút lớn, chữ to, thao tác bấm 1 chạm (◀ / ▶) đổi Chế độ, Vũ khí, Bản đồ.
 * - Hiển thị badge Mobile UI rõ ràng, không dùng hover tooltip.
 */
export class MobileLobbyUI {
  private store: PlayerStore;
  private assetManager: UIAssetManager;
  public config: LobbyConfig;
  public hoverX: number = -1;
  public hoverY: number = -1;

  constructor(sharedConfig: LobbyConfig) {
    this.store = PlayerStore.getInstance();
    this.assetManager = UIAssetManager.getInstance();
    this.config = sharedConfig;
  }

  public setHover(x: number, y: number): void {
    this.hoverX = x;
    this.hoverY = y;
  }

  public isPointInteractive(x: number, y: number, width: number = 1200): boolean {
    if (isPointInRect(x, y, 20, 14, width - 40, 76)) return true;
    if (isPointInRect(x, y, 20, 102, width - 40, 74)) return true;
    if (isPointInRect(x, y, 20, 190, width - 40, 380)) return true;
    if (isPointInRect(x, y, width / 2 - 220, 594, 440, 78)) return true;
    return false;
  }

  public renderLobby(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    isMuted: boolean
  ): void {
    ctx.save();

    // Nền trời Gunny tươi sáng
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#38BDF8');
    sky.addColorStop(0.65, '#BAE6FD');
    sky.addColorStop(1, '#FDE68A');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Mặt sân quảng trường phía dưới
    ctx.fillStyle = '#92400E';
    ctx.fillRect(0, height - 120, width, 120);
    ctx.fillStyle = '#D97706';
    ctx.fillRect(0, height - 120, width, 8);

    const prof = this.store.profile;
    const stats = this.store.calculateStats();

    // 1. HEADER MOBILE TO RÕ
    drawBeveledPanel(ctx, 20, 14, width - 40, 76, { theme: 'wood', radius: 12, rivets: true, borderWidth: 5 });
    drawGunnyChicken(ctx, 64, 52, 0.72);

    const expProg = this.store.getExpProgress();
    const expStr = expProg.expToNext > 0 ? `EXP ${expProg.exp}/${expProg.expToNext}` : 'MAX LV';
    drawOutlinedText(ctx, `${prof.name} (Lv.${prof.level} • ${expStr}) ✎`, 108, 44, {
      font: `800 17px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 3
    });
    drawOutlinedText(ctx, `LC: ${stats.cp.toLocaleString()}   •   Vàng: ${prof.gold.toLocaleString()}`, 108, 72, {
      font: `800 15px ${GUNNY_NUM_FONT}`,
      fill: '#4ADE80',
      stroke: '#2B180A',
      lineWidth: 2.5
    });

    // Nút Nông Trại + Đổi Tài Khoản + Nút Loa
    drawGlossyButton(ctx, width - 376, 26, 116, 50, {
      theme: 'green',
      label: 'NÔNG TRẠI',
      fontSize: 13,
      radius: 8
    });
    drawGlossyButton(ctx, width - 250, 26, 110, 50, {
      theme: 'slate',
      label: 'ĐỔI TK',
      fontSize: 13.5,
      radius: 8
    });
    drawGlossyButton(ctx, width - 128, 26, 92, 50, {
      theme: isMuted ? 'slate' : 'orange',
      label: isMuted ? 'TẮT LOA' : 'ÂM THANH',
      fontSize: 12.5,
      radius: 8
    });

    // 2. HÀNG 7 NÚT CHỨC NĂNG LỚN DỄ CHẠM
    const menuItems: { label: string; theme: 'blue' | 'orange' | 'gold' | 'green' | 'red' | 'slate' }[] = [
      { label: 'TÚI ĐỒ', theme: 'blue' },
      { label: 'TIỆM RÈN', theme: 'orange' },
      { label: 'CỬA HÀNG', theme: 'gold' },
      { label: 'KHO BÁU', theme: 'gold' },
      { label: 'CHƠI BÀI', theme: 'red' },
      { label: 'PHÒNG CHUNG', theme: 'green' },
      { label: 'CÀI ĐẶT', theme: 'slate' }
    ];
    const btnGap = 10;
    const btnW = (width - 40 - btnGap * (menuItems.length - 1)) / menuItems.length;
    menuItems.forEach((m, idx) => {
      const bx = 20 + idx * (btnW + btnGap);
      drawGlossyButton(ctx, bx, 102, btnW, 64, {
        theme: m.theme,
        label: m.label,
        hovered: isPointInRect(this.hoverX, this.hoverY, bx, 102, btnW, 64),
        fontSize: 14.5,
        radius: 10
      });
    });

    // 3. KHU CHỌN TRẬN ĐẤU (3 CỘT TO THOÁNG CHO NGÓN TAY)
    const cardY = 184;
    const cardH = 382;
    const cardW = 374;

    // Cột 1: Chế độ & Độ khó
    drawBeveledPanel(ctx, 20, cardY, cardW, cardH, { theme: 'dark_wood', radius: 12, borderWidth: 5 });
    drawOutlinedText(ctx, 'CHẾ ĐỘ & ĐỘ KHÓ', 20 + cardW / 2, cardY + 30, {
      font: `800 18px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 3,
      align: 'center'
    });

    this.renderCycleRow(ctx, 40, cardY + 64, cardW - 40, 'CHẾ ĐỘ CHƠI', MODE_LABELS[this.config.mode]);
    this.renderCycleRow(ctx, 40, cardY + 196, cardW - 40, 'ĐỘ KHÓ AI', DIFF_LABELS[this.config.difficulty]);

    // Cột 2: Nhân vật Chibi & Vũ khí
    const col2X = 20 + cardW + 19;
    drawBeveledPanel(ctx, col2X, cardY, cardW, cardH, { theme: 'royal', radius: 12, borderWidth: 5 });
    drawOutlinedText(ctx, 'ĐẤU SĨ XUẤT TRẬN', col2X + cardW / 2, cardY + 30, {
      font: `800 18px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 3,
      align: 'center'
    });

    const breath = Math.sin(Date.now() / 320) * 3;
    drawChibiGunner(ctx, {
      x: col2X + cardW / 2,
      y: cardY + 150 + breath,
      scale: 1.75,
      facing: 1,
      team: 1,
      weaponId: this.config.weaponId,
      enhanceLevel: prof.equipped.weapon?.enhanceLevel ?? 0,
      hasHat: Boolean(prof.equipped.hat),
      hasCloth: Boolean(prof.equipped.cloth),
      hasWing: Boolean(prof.equipped.wing),
      hatStyle: prof.equipped.hat?.cosmeticStyle,
      clothStyle: prof.equipped.cloth?.cosmeticStyle,
      wingStyle: prof.equipped.wing?.cosmeticStyle,
      expression: 'happy',
      assetManager: this.assetManager
    });

    const wp = WEAPONS_DATA[this.config.weaponId];
    this.renderCycleRow(ctx, col2X + 20, cardY + 238, cardW - 40, `DMG ${wp.baseDamage} • GÓC ${wp.minAngle}°-${wp.maxAngle}°`, wp.name);

    // Cột 3: Bản đồ chiến trường
    const col3X = col2X + cardW + 19;
    drawBeveledPanel(ctx, col3X, cardY, cardW, cardH, { theme: 'parchment', radius: 12, borderWidth: 5 });
    drawOutlinedText(ctx, 'BẢN ĐỒ CHIẾN ĐẤU', col3X + cardW / 2, cardY + 30, {
      font: `800 18px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#7C2D12',
      lineWidth: 3,
      align: 'center'
    });

    // Thẻ chọn bản đồ lớn
    MAP_ORDER.forEach((mId, idx) => {
      const my = cardY + 62 + idx * 96;
      const isSel = this.config.mapId === mId;
      drawGlossyButton(ctx, col3X + 24, my, cardW - 48, 78, {
        theme: isSel ? 'gold' : 'slate',
        label: MAP_LABELS[mId],
        hovered: isPointInRect(this.hoverX, this.hoverY, col3X + 24, my, cardW - 48, 78),
        fontSize: 18,
        radius: 10
      });
    });

    // 4. NÚT BẮT ĐẦU SIÊU TO CHO CẢM ỨNG
    drawGlossyButton(ctx, width / 2 - 220, 594, 440, 78, {
      theme: 'green',
      label: 'BẮT ĐẦU CHIẾN ĐẤU',
      hovered: isPointInRect(this.hoverX, this.hoverY, width / 2 - 220, 594, 440, 78),
      fontSize: 26,
      radius: 16
    });

    ctx.restore();
  }

  private renderCycleRow(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    caption: string,
    valueText: string
  ): void {
    drawOutlinedText(ctx, caption, x + w / 2, y, {
      font: `800 13px ${GUNNY_FONT}`,
      fill: '#BAE6FD',
      stroke: '#2B180A',
      lineWidth: 2.2,
      align: 'center'
    });

    drawGlossyButton(ctx, x, y + 14, 60, 62, {
      theme: 'orange',
      label: '◀',
      fontSize: 20,
      radius: 10
    });
    drawBeveledPanel(ctx, x + 68, y + 14, w - 136, 62, { theme: 'wood', radius: 10, borderWidth: 3 });
    drawOutlinedText(ctx, valueText, x + w / 2, y + 48, {
      font: `800 17px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 2.5,
      align: 'center',
      baseline: 'middle'
    });
    drawGlossyButton(ctx, x + w - 60, y + 14, 60, 62, {
      theme: 'orange',
      label: '▶',
      fontSize: 20,
      radius: 10
    });
  }

  public handleClick(screenX: number, screenY: number, width: number = 1200): MobileLobbyAction {
    if (isPointInRect(screenX, screenY, 100, 18, 320, 66)) return 'rename';
    if (isPointInRect(screenX, screenY, width - 128, 26, 92, 50)) return 'mute';
    if (isPointInRect(screenX, screenY, width - 250, 26, 110, 50)) return 'logout';
    if (isPointInRect(screenX, screenY, width - 376, 26, 116, 50)) return 'farm';

    const menuActions: MobileLobbyAction[] = [
      'inventory',
      'blacksmith',
      'shop',
      'treasure',
      'card_game',
      'online_room',
      'settings'
    ];
    const btnGap = 10;
    const btnW = (width - 40 - btnGap * (menuActions.length - 1)) / menuActions.length;
    for (let idx = 0; idx < menuActions.length; idx++) {
      const bx = 20 + idx * (btnW + btnGap);
      if (isPointInRect(screenX, screenY, bx, 102, btnW, 64)) {
        return menuActions[idx];
      }
    }

    const cardY = 184;
    const cardW = 374;
    // Cột 1: Chế độ & Độ khó
    if (isPointInRect(screenX, screenY, 40, cardY + 78, 60, 62)) {
      const idx = MODE_ORDER.indexOf(this.config.mode);
      this.config.mode = MODE_ORDER[(idx - 1 + MODE_ORDER.length) % MODE_ORDER.length];
      return 'handled';
    }
    if (isPointInRect(screenX, screenY, 40 + cardW - 40 - 60, cardY + 78, 60, 62)) {
      const idx = MODE_ORDER.indexOf(this.config.mode);
      this.config.mode = MODE_ORDER[(idx + 1) % MODE_ORDER.length];
      return 'handled';
    }
    if (isPointInRect(screenX, screenY, 40, cardY + 210, 60, 62)) {
      const idx = DIFF_ORDER.indexOf(this.config.difficulty);
      this.config.difficulty = DIFF_ORDER[(idx - 1 + DIFF_ORDER.length) % DIFF_ORDER.length];
      return 'handled';
    }
    if (isPointInRect(screenX, screenY, 40 + cardW - 40 - 60, cardY + 210, 60, 62)) {
      const idx = DIFF_ORDER.indexOf(this.config.difficulty);
      this.config.difficulty = DIFF_ORDER[(idx + 1) % DIFF_ORDER.length];
      return 'handled';
    }

    // Cột 2: Vũ khí
    const col2X = 20 + cardW + 19;
    if (isPointInRect(screenX, screenY, col2X + 20, cardY + 252, 60, 62)) {
      const idx = WEAPON_ORDER.indexOf(this.config.weaponId);
      this.config.weaponId = WEAPON_ORDER[(idx - 1 + WEAPON_ORDER.length) % WEAPON_ORDER.length];
      return 'handled';
    }
    if (isPointInRect(screenX, screenY, col2X + cardW - 20 - 60, cardY + 252, 60, 62)) {
      const idx = WEAPON_ORDER.indexOf(this.config.weaponId);
      this.config.weaponId = WEAPON_ORDER[(idx + 1) % WEAPON_ORDER.length];
      return 'handled';
    }

    // Cột 3: Bản đồ
    const col3X = col2X + cardW + 19;
    for (let idx = 0; idx < MAP_ORDER.length; idx++) {
      const my = cardY + 62 + idx * 96;
      if (isPointInRect(screenX, screenY, col3X + 24, my, cardW - 48, 78)) {
        this.config.mapId = MAP_ORDER[idx];
        return 'handled';
      }
    }

    if (isPointInRect(screenX, screenY, width / 2 - 220, 594, 440, 78)) {
      return 'start';
    }

    return null;
  }
}
