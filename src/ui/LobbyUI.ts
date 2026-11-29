import { GameMode, MapId, WeaponId, AIDifficulty } from '../types/game';
import { WEAPONS_DATA } from '../data/weapons';
import { GEMS_CATALOG } from '../data/gemsData';
import { Character } from '../entities/Character';
import { PlayerStore } from '../systems/PlayerStore';
import { UIAssetManager } from './uiAssets';
import {
  GUNNY_FONT,
  GUNNY_NUM_FONT,
  isPointInRect,
  drawBeveledPanel,
  drawRibbonBanner,
  drawGlossyButton,
  drawOutlinedText,
  drawChibiGunner,
  drawGunnyChicken,
  drawTooltip
} from './GunnyTheme';
import { LOBBY_HITBOX } from './uiLayout';

export interface LobbyConfig {
  mode: GameMode;
  mapId: MapId;
  weaponId: WeaponId;
  difficulty: AIDifficulty;
  pvpOpponentName: string;
  pvpOpponentWeapon: WeaponId;
}

export interface PostBattleCard {
  id: number;
  rewardType: 'gold' | 'stone' | 'gem' | 'charm';
  title: string;
  count: number;
  icon: string;
  isFlipped: boolean;
  isPicked: boolean;
}

export class LobbyUI {
  private store: PlayerStore;
  private assetManager: UIAssetManager;

  public config: LobbyConfig = {
    mode: 'ai_1v1',
    mapId: 'windy_canyon',
    weaponId: 'bazooka',
    difficulty: 'normal',
    pvpOpponentName: 'Xạ Thủ 2',
    pvpOpponentWeapon: 'boomerang'
  };

  public lastBattleReward: {
    gold: number;
    bonusItems: string[];
    expEarned?: number;
    oldLevel?: number;
    newLevel?: number;
    leveledUpCount?: number;
    levelUpGold?: number;
  } | null = null;
  public lastBattleStats: { totalDamage: number; hits: number; crits: number } | null = null;
  public lastBattleStars: number = 0;
  public battleCards: PostBattleCard[] = [];
  public hasFlippedCard: boolean = false;
  private cardFlipAt: number = 0;
  public hoverX: number = -1;
  public hoverY: number = -1;

  constructor() {
    this.store = PlayerStore.getInstance();
    this.assetManager = UIAssetManager.getInstance();
    this.initBattleCards();
  }

  public setHover(x: number, y: number): void {
    this.hoverX = x;
    this.hoverY = y;
  }

  private isHover(x: number, y: number, w: number, h: number): boolean {
    return isPointInRect(this.hoverX, this.hoverY, x, y, w, h);
  }

  public isPointInteractive(x: number, y: number, width: number = 1200): boolean {
    if (isPointInRect(x, y, LOBBY_HITBOX.INVENTORY_BTN.x, LOBBY_HITBOX.INVENTORY_BTN.y, LOBBY_HITBOX.INVENTORY_BTN.w, LOBBY_HITBOX.INVENTORY_BTN.h)) return true;
    if (isPointInRect(x, y, LOBBY_HITBOX.BLACKSMITH_BTN.x, LOBBY_HITBOX.BLACKSMITH_BTN.y, LOBBY_HITBOX.BLACKSMITH_BTN.w, LOBBY_HITBOX.BLACKSMITH_BTN.h)) return true;
    if (isPointInRect(x, y, LOBBY_HITBOX.SHOP_BTN.x, LOBBY_HITBOX.SHOP_BTN.y, LOBBY_HITBOX.SHOP_BTN.w, LOBBY_HITBOX.SHOP_BTN.h)) return true;
    if (isPointInRect(x, y, LOBBY_HITBOX.SETTINGS_BTN.x, LOBBY_HITBOX.SETTINGS_BTN.y, LOBBY_HITBOX.SETTINGS_BTN.w, LOBBY_HITBOX.SETTINGS_BTN.h)) return true;
    if (isPointInRect(x, y, LOBBY_HITBOX.ONLINE_ROOM_BTN.x, LOBBY_HITBOX.ONLINE_ROOM_BTN.y, LOBBY_HITBOX.ONLINE_ROOM_BTN.w, LOBBY_HITBOX.ONLINE_ROOM_BTN.h)) return true;
    if (isPointInRect(x, y, LOBBY_HITBOX.TREASURE_BTN.x, LOBBY_HITBOX.TREASURE_BTN.y, LOBBY_HITBOX.TREASURE_BTN.w, LOBBY_HITBOX.TREASURE_BTN.h)) return true;
    if (isPointInRect(x, y, LOBBY_HITBOX.CARD_GAME_BTN.x, LOBBY_HITBOX.CARD_GAME_BTN.y, LOBBY_HITBOX.CARD_GAME_BTN.w, LOBBY_HITBOX.CARD_GAME_BTN.h)) return true;
    if (isPointInRect(x, y, LOBBY_HITBOX.FARM_BTN.x, LOBBY_HITBOX.FARM_BTN.y, LOBBY_HITBOX.FARM_BTN.w, LOBBY_HITBOX.FARM_BTN.h)) return true;
    if (isPointInRect(x, y, 842, 94, 96, 38)) return true; // Nút ĐỔI TK
    if (this.config.mode === 'pvp_1v1' && isPointInRect(x, y, 948, 534, 136, 26)) return true; // Đổi vũ khí P2
    if (isPointInRect(x, y, LOBBY_HITBOX.RENAME_BTN.x, LOBBY_HITBOX.RENAME_BTN.y, LOBBY_HITBOX.RENAME_BTN.w, LOBBY_HITBOX.RENAME_BTN.h)) return true;
    if (isPointInRect(x, y, LOBBY_HITBOX.MUTE_BTN.x, LOBBY_HITBOX.MUTE_BTN.y, LOBBY_HITBOX.MUTE_BTN.w, LOBBY_HITBOX.MUTE_BTN.h)) return true;
    if (isPointInRect(x, y, width / 2 - 180, 614, 360, 56)) return true; // Start button
    if (isPointInRect(x, y, 90, 326, 262, 36)) return true; // PvE Boss mode

    for (let idx = 0; idx < 3; idx++) {
      if (isPointInRect(x, y, 90, 195 + idx * 46 - 6, 260, 36)) return true;
      if (isPointInRect(x, y, 90, 395 + idx * 42 - 6, 260, 36)) return true;
      if (isPointInRect(x, y, 825, 186 + idx * 72, 280, 64)) return true;
    }
    for (let idx = 0; idx < 5; idx++) {
      if (isPointInRect(x, y, 405, 195 + idx * 70, 360, 62)) return true;
    }
    return false;
  }

  public initBattleCards(): void {
    const pool: Omit<PostBattleCard, 'id' | 'isFlipped' | 'isPicked'>[] = [
      { rewardType: 'gold', title: '+1,500 Vàng', count: 1500, icon: 'gold_coin' },
      { rewardType: 'stone', title: 'Đá Cường Hóa x3', count: 3, icon: 'enhance_stone' },
      { rewardType: 'gem', title: 'Ngọc Tấn Công Lv2', count: 1, icon: 'gem_atk' },
      { rewardType: 'charm', title: 'Bùa May Mắn 25%', count: 1, icon: 'lucky_charm_25' }
    ];

    const shuffled = pool.sort(() => Math.random() - 0.5);
    this.battleCards = shuffled.map((c, idx) => ({
      ...c,
      id: idx,
      isFlipped: false,
      isPicked: false
    }));
    this.hasFlippedCard = false;
    this.cardFlipAt = 0;
  }

  public renderLobby(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    isMuted: boolean = false
  ): void {
    ctx.save();

    // 1. NỀN QUẢNG TRƯỜNG GUNNY PC BAN NGÀY (Sunny Plaza Backdrop)
    this.renderPlazaBackground(ctx, width, height);

    const stats = this.store.calculateStats();
    const prof = this.store.profile;

    // 2. HEADER BAR: Thông tin nhân vật (Trái) + Logo Ruy-băng & Gà Gunny (Giữa) + Túi Đồ, Tiệm Rèn, Cửa Hàng (Phải)
    this.renderTopProfileBanner(ctx, 24, 16, prof.name, prof.level, prof.gold, stats.cp, isMuted);
    this.renderMenuButtons(ctx, 768, 20);

    // Nút Cài Đặt & Nhiệm Vụ [O] phía trên Cột 1
    const hasClaimableQuest = this.store.getQuests().some((q) => q.progress >= q.target && !q.claimed);
    drawGlossyButton(ctx, 76, 94, 210, 38, {
      theme: 'slate',
      label: hasClaimableQuest ? 'CÀI ĐẶT & QUÀ (!)' : 'CÀI ĐẶT & NHIỆM VỤ [O]',
      hovered: this.isHover(76, 94, 210, 38),
      fontSize: 12.5,
      radius: 8
    });
    if (hasClaimableQuest) {
      ctx.beginPath();
      ctx.arc(278, 100, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#EF4444';
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Nút Phòng Chơi Chung Online [M]
    drawGlossyButton(ctx, LOBBY_HITBOX.ONLINE_ROOM_BTN.x, LOBBY_HITBOX.ONLINE_ROOM_BTN.y, LOBBY_HITBOX.ONLINE_ROOM_BTN.w, LOBBY_HITBOX.ONLINE_ROOM_BTN.h, {
      theme: 'green',
      label: 'PHÒNG CHƠI CHUNG [M]',
      hovered: this.isHover(
        LOBBY_HITBOX.ONLINE_ROOM_BTN.x,
        LOBBY_HITBOX.ONLINE_ROOM_BTN.y,
        LOBBY_HITBOX.ONLINE_ROOM_BTN.w,
        LOBBY_HITBOX.ONLINE_ROOM_BTN.h
      ),
      fontSize: 12.5,
      radius: 8
    });

    // Nút Kho Báu Săn Đồ [L]
    const hasTreasureAction = this.store.canClaimDailyGift() || this.store.getTreasureKeyCount() > 0;
    drawGlossyButton(ctx, LOBBY_HITBOX.TREASURE_BTN.x, LOBBY_HITBOX.TREASURE_BTN.y, LOBBY_HITBOX.TREASURE_BTN.w, LOBBY_HITBOX.TREASURE_BTN.h, {
      theme: 'gold',
      label: hasTreasureAction ? 'KHO BÁU [L] (!)' : 'KHO BÁU [L]',
      hovered: this.isHover(
        LOBBY_HITBOX.TREASURE_BTN.x,
        LOBBY_HITBOX.TREASURE_BTN.y,
        LOBBY_HITBOX.TREASURE_BTN.w,
        LOBBY_HITBOX.TREASURE_BTN.h
      ),
      fontSize: 12.5,
      radius: 8
    });

    // Nút Chơi Bài Xì Dách Kiếm Vàng [J]
    drawGlossyButton(ctx, LOBBY_HITBOX.CARD_GAME_BTN.x, LOBBY_HITBOX.CARD_GAME_BTN.y, LOBBY_HITBOX.CARD_GAME_BTN.w, LOBBY_HITBOX.CARD_GAME_BTN.h, {
      theme: 'red',
      label: 'CHƠI BÀI [J]',
      hovered: this.isHover(
        LOBBY_HITBOX.CARD_GAME_BTN.x,
        LOBBY_HITBOX.CARD_GAME_BTN.y,
        LOBBY_HITBOX.CARD_GAME_BTN.w,
        LOBBY_HITBOX.CARD_GAME_BTN.h
      ),
      fontSize: 12.5,
      radius: 8
    });

    // Nút Đổi Tài Khoản / Đăng Nhập lại
    drawGlossyButton(ctx, 842, 94, 96, 38, {
      theme: 'slate',
      label: 'ĐỔI TK',
      hovered: this.isHover(842, 94, 96, 38),
      fontSize: 12,
      radius: 8
    });

    // Nút Nông Trại Vua Gà [F]
    const farmState = this.store.getFarmState();
    const nowTs = Date.now();
    const hasFarmReady =
      farmState.plots.some((p) => p.unlocked && p.seedId && p.durationMs > 0 && nowTs - p.plantedAt >= p.durationMs) ||
      Object.values(farmState.animals ?? {}).some(
        (z) => z.unlocked && z.fedAt > 0 && z.durationMs > 0 && nowTs - z.fedAt >= z.durationMs
      );
    drawGlossyButton(ctx, LOBBY_HITBOX.FARM_BTN.x, LOBBY_HITBOX.FARM_BTN.y, LOBBY_HITBOX.FARM_BTN.w, LOBBY_HITBOX.FARM_BTN.h, {
      theme: 'green',
      label: hasFarmReady ? 'NÔNG TRẠI [F] (!)' : 'NÔNG TRẠI [F]',
      hovered: this.isHover(
        LOBBY_HITBOX.FARM_BTN.x,
        LOBBY_HITBOX.FARM_BTN.y,
        LOBBY_HITBOX.FARM_BTN.w,
        LOBBY_HITBOX.FARM_BTN.h
      ),
      fontSize: 12.5,
      radius: 8
    });

    // Logo Ruy-băng Vàng Đỏ Gunny Classic + Gà Vàng Mascot
    drawRibbonBanner(ctx, width / 2 - 14, 16, 268, 44, 'GUNNY CLASSIC', 'red');
    drawGunnyChicken(ctx, width / 2 - 166, 38, 0.82, 1);
    drawOutlinedText(
      ctx,
      'Phòng Đấu Tọa Độ • Cường Hóa +12 • Khảm Châu Báu',
      width / 2 - 14,
      78,
      {
        font: `700 13px ${GUNNY_FONT}`,
        fill: '#FEF9C3',
        stroke: '#2B180A',
        lineWidth: 3,
        align: 'center'
      }
    );

    // 3. KHUNG NỘI DUNG 3 CỘT CHUẨN PHÒNG CHỜ GUNNY
    // Cột 1: Chọn Chế độ chơi & Độ khó AI
    this.renderSection(ctx, 76, 146, 290, 442, '1. PHÒNG ĐẤU & ĐỘ KHÓ', 'wood');
    this.renderModeOptions(ctx, 100, 195);

    // Cột 2: Kho 5 Vũ khí kinh điển
    this.renderSection(ctx, 390, 146, 392, 442, '2. CHỌN VŨ KHÍ CHIẾN ĐẤU', 'wood');
    this.renderWeaponOptions(ctx, 405, 195);

    // Cột 3: Bản đồ & Sân khấu Nhân vật
    this.renderSection(ctx, 808, 146, 316, 442, '3. BẢN ĐỒ & ĐẤU SĨ', 'wood');
    this.renderMapOptions(ctx, 825, 186);
    this.renderCharacterShowcase(ctx, 825, 406, 280, 168);

    // 4. NÚT BẮT ĐẦU TRẬN ĐẤU (Glossy Animated Pulse + Đôi Cánh Vàng Gunny)
    const btnW = 360;
    const btnH = 56;
    const btnX = width / 2 - btnW / 2;
    const btnY = 614;
    const pulse = (Math.sin(Date.now() / 240) + 1) / 2;
    const isStartHover = this.isHover(btnX, btnY, btnW, btnH);

    // Đôi cánh vàng hai bên nút Bắt Đầu
    ctx.save();
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 2.2;
    // Cánh trái
    ctx.beginPath();
    ctx.moveTo(btnX + 2, btnY + 14);
    ctx.quadraticCurveTo(btnX - 34, btnY + 2, btnX - 40, btnY + 18);
    ctx.quadraticCurveTo(btnX - 24, btnY + 24, btnX - 32, btnY + 34);
    ctx.quadraticCurveTo(btnX - 18, btnY + 38, btnX + 2, btnY + 42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cánh phải
    ctx.beginPath();
    ctx.moveTo(btnX + btnW - 2, btnY + 14);
    ctx.quadraticCurveTo(btnX + btnW + 34, btnY + 2, btnX + btnW + 40, btnY + 18);
    ctx.quadraticCurveTo(btnX + btnW + 24, btnY + 24, btnX + btnW + 32, btnY + 34);
    ctx.quadraticCurveTo(btnX + btnW + 18, btnY + 38, btnX + btnW - 2, btnY + 42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = `rgba(34, 197, 94, ${0.3 + 0.35 * pulse})`;
    ctx.lineWidth = isStartHover ? 8 : 5;
    ctx.beginPath();
    ctx.roundRect(btnX - 3, btnY - 3, btnW + 6, btnH + 6, 14);
    ctx.stroke();
    drawGlossyButton(ctx, btnX, btnY, btnW, btnH, {
      theme: 'green',
      label: 'VÀO TRẬN CHIẾN [SPACE]',
      hovered: isStartHover,
      fontSize: 21,
      radius: 12
    });
    ctx.restore();

    // Tooltip khi hover vào vũ khí hoặc map
    this.renderHoverTooltip(ctx, width, height);

    ctx.restore();
  }

  private renderPlazaBackground(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    // Bầu trời xanh ngọc Gunny tươi sáng
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.72);
    skyGrad.addColorStop(0, '#0284C7');
    skyGrad.addColorStop(0.45, '#38BDF8');
    skyGrad.addColorStop(1, '#BAE6FD');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // Tia nắng ấm góc trên trái
    const sunGrad = ctx.createRadialGradient(width * 0.5, 90, 20, width * 0.5, 90, 420);
    sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
    sunGrad.addColorStop(0.5, 'rgba(253, 224, 71, 0.14)');
    sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, width, height);

    // Mây trắng trôi nhẹ
    const t = Date.now() / 1000;
    const drawCloud = (cx: number, cy: number, s: number) => {
      const mx = ((cx + t * 8) % (width + 240)) - 120;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(mx - 22 * s, cy + 5 * s, 18 * s, 0, Math.PI * 2);
      ctx.arc(mx, cy, 24 * s, 0, Math.PI * 2);
      ctx.arc(mx + 24 * s, cy + 6 * s, 17 * s, 0, Math.PI * 2);
      ctx.fill();
    };
    drawCloud(180, 110, 1.15);
    drawCloud(620, 88, 0.9);
    drawCloud(1020, 125, 1.25);

    // Đồi cỏ xanh & Bóng Lâu Đài Gunny phía chân trời
    ctx.fillStyle = '#0EA5E9';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.65);
    ctx.quadraticCurveTo(320, height * 0.52, 680, height * 0.62);
    ctx.quadraticCurveTo(980, height * 0.5, width, height * 0.6);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    // Tháp mái ngói đỏ & Lâu đài Gunny xa xa
    const drawTower = (tx: number, ty: number, tw: number, th: number, roofColor: string = '#DC2626') => {
      ctx.fillStyle = '#FEF3C7';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 2;
      ctx.fillRect(tx, ty, tw, th);
      ctx.strokeRect(tx, ty, tw, th);

      // Cửa sổ vòm
      ctx.fillStyle = '#1E3A8A';
      ctx.beginPath();
      ctx.arc(tx + tw / 2, ty + 24, tw * 0.18, Math.PI, 0);
      ctx.lineTo(tx + tw / 2 + tw * 0.18, ty + 38);
      ctx.lineTo(tx + tw / 2 - tw * 0.18, ty + 38);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = roofColor;
      ctx.beginPath();
      ctx.moveTo(tx - 8, ty);
      ctx.lineTo(tx + tw / 2, ty - 34);
      ctx.lineTo(tx + tw + 8, ty);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cờ bay trên đỉnh tháp
      const wave = Math.sin(t * 4 + tx) * 3;
      ctx.strokeStyle = '#78350F';
      ctx.beginPath();
      ctx.moveTo(tx + tw / 2, ty - 34);
      ctx.lineTo(tx + tw / 2, ty - 50);
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(tx + tw / 2, ty - 50);
      ctx.lineTo(tx + tw / 2 + 16, ty - 45 + wave);
      ctx.lineTo(tx + tw / 2, ty - 40);
      ctx.closePath();
      ctx.fill();
    };
    drawTower(28, 390, 48, 120, '#DC2626');
    drawTower(1124, 385, 52, 125, '#2563EB');

    // Khinh khí cầu nhỏ bay ngang bầu trời quảng trường
    const blimpX = ((t * 14 + 300) % (width + 160)) - 80;
    ctx.fillStyle = '#F97316';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(blimpX, 118, 22, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(blimpX - 7, 130, 14, 6);

    // Cây xanh hoạt hình hai bên quảng trường
    const drawTree = (cx: number, cy: number) => {
      ctx.fillStyle = '#78350F';
      ctx.fillRect(cx - 5, cy, 10, 26);
      ctx.fillStyle = '#16A34A';
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy - 8, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.arc(cx - 5, cy - 13, 12, 0, Math.PI * 2);
      ctx.fill();
    };
    drawTree(45, height * 0.67);
    drawTree(1155, height * 0.67);

    // Bãi cỏ xanh rì
    const grassGrad = ctx.createLinearGradient(0, height * 0.62, 0, height * 0.8);
    grassGrad.addColorStop(0, '#4ADE80');
    grassGrad.addColorStop(1, '#16A34A');
    ctx.fillStyle = grassGrad;
    ctx.beginPath();
    ctx.moveTo(0, height * 0.66);
    ctx.quadraticCurveTo(width * 0.5, height * 0.6, width, height * 0.66);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    // Sàn đá quảng trường lát gạch ấm áp ở đáy
    const floorY = height * 0.78;
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, height);
    floorGrad.addColorStop(0, '#D97706');
    floorGrad.addColorStop(0.25, '#92400E');
    floorGrad.addColorStop(1, '#451A03');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, floorY, width, height - floorY);

    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(0, floorY, width, 4);
    ctx.fillStyle = '#2B180A';
    ctx.fillRect(0, floorY - 2, width, 2);

    // Đường kẻ gạch phối cảnh quảng trường
    ctx.strokeStyle = 'rgba(43, 24, 10, 0.35)';
    ctx.lineWidth = 1.5;
    for (let i = -4; i <= 14; i++) {
      const topX = width * 0.5 + (i - 5) * 95;
      const botX = width * 0.5 + (i - 5) * 165;
      ctx.beginPath();
      ctx.moveTo(topX, floorY + 4);
      ctx.lineTo(botX, height);
      ctx.stroke();
    }
  }

  private renderTopProfileBanner(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    name: string,
    level: number,
    gold: number,
    cp: number,
    isMuted: boolean
  ): void {
    // Khung bảng hồ sơ gỗ-đồng Gunny
    drawBeveledPanel(ctx, x, y, 408, 60, { theme: 'dark_wood', radius: 10, borderWidth: 4 });

    // Avatar tròn Chibi bên trái
    const avX = x + 32;
    const avY = y + 30;
    ctx.beginPath();
    ctx.arc(avX, avY, 21, 0, Math.PI * 2);
    ctx.fillStyle = '#1E3A8A';
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    drawChibiGunner(ctx, {
      x: avX,
      y: avY + 3,
      scale: 0.62,
      facing: 1,
      team: 1,
      hasWing: false,
      hasHat: true,
      hasCloth: true
    });

    // Huy hiệu Level ngôi sao vàng
    ctx.beginPath();
    ctx.arc(x + 49, y + 45, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#DC2626';
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    drawOutlinedText(ctx, `${level}`, x + 49, y + 46, {
      font: `800 11px ${GUNNY_NUM_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 2,
      align: 'center',
      baseline: 'middle'
    });

    // Tên nhân vật (click để đổi tên)
    const nameHover = this.isHover(x + 64, y + 6, 148, 24);
    drawOutlinedText(ctx, `${name} ✎`, x + 66, y + 25, {
      font: `800 14.5px ${GUNNY_FONT}`,
      fill: nameHover ? '#FFFFFF' : '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 3
    });

    // Lực chiến & Thanh EXP
    this.assetManager.drawIcon(ctx, 'icon_cp', x + 64, y + 29, 17, 17);
    drawOutlinedText(ctx, `LC: ${cp.toLocaleString()}`, x + 84, y + 42, {
      font: `800 13px ${GUNNY_NUM_FONT}`,
      fill: '#38BDF8',
      stroke: '#2B180A',
      lineWidth: 2.5
    });

    // Thanh EXP thật theo cấp độ hiện tại
    const prog = this.store.getExpProgress();
    ctx.fillStyle = '#090D16';
    ctx.beginPath();
    ctx.roundRect(x + 65, y + 47, 134, 8, 4);
    ctx.fill();
    const expFillW = prog.expToNext > 0 ? Math.max(4, Math.round(132 * prog.ratio)) : 132;
    const expGrad = ctx.createLinearGradient(x + 65, y + 47, x + 199, y + 47);
    expGrad.addColorStop(0, '#A855F7');
    expGrad.addColorStop(1, '#38BDF8');
    ctx.fillStyle = expGrad;
    ctx.beginPath();
    ctx.roundRect(x + 66, y + 48, expFillW, 6, 3);
    ctx.fill();
    ctx.font = `700 8.5px ${GUNNY_NUM_FONT}`;
    ctx.fillStyle = '#E0F2FE';
    ctx.textAlign = 'center';
    const expText = prog.expToNext > 0 ? `EXP ${prog.exp}/${prog.expToNext}` : 'MAX LV';
    ctx.fillText(expText, x + 132, y + 54);

    // Túi Vàng
    this.assetManager.drawIcon(ctx, 'gold_coin', x + 216, y + 17, 24, 24);
    drawOutlinedText(ctx, `${gold.toLocaleString()}`, x + 244, y + 35, {
      font: `800 16px ${GUNNY_NUM_FONT}`,
      fill: '#FDE047',
      stroke: '#2B180A',
      lineWidth: 3
    });

    // Nút bật/tắt âm thanh trên Lobby (x: 384..424, y: 24..64)
    const muteX = 384;
    const muteY = 24;
    drawGlossyButton(ctx, muteX, muteY, 40, 40, {
      theme: isMuted ? 'slate' : 'blue',
      iconKey: isMuted ? 'sound_off' : 'sound_on',
      assetManager: this.assetManager,
      hovered: this.isHover(muteX, muteY, 40, 40),
      radius: 8
    });
  }

  private renderMenuButtons(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    // 1. Nút TÚI ĐỒ [B] (768..900)
    drawGlossyButton(ctx, x, y, 132, 50, {
      theme: 'blue',
      label: 'TÚI ĐỒ [B]',
      iconKey: 'icon_bag',
      assetManager: this.assetManager,
      hovered: this.isHover(x, y, 132, 50),
      fontSize: 13.5,
      radius: 10
    });

    // 2. Nút TIỆM RÈN [R] (908..1056)
    const forgeX = x + 140;
    drawGlossyButton(ctx, forgeX, y, 148, 50, {
      theme: 'orange',
      label: 'TIỆM RÈN [R]',
      iconKey: 'icon_anvil',
      assetManager: this.assetManager,
      hovered: this.isHover(forgeX, y, 148, 50),
      fontSize: 13.5,
      radius: 10
    });

    // 3. Nút CỬA HÀNG [S] (1064..1182)
    const shopX = x + 296;
    drawGlossyButton(ctx, shopX, y, 118, 50, {
      theme: 'gold',
      label: 'SHOP [S]',
      iconKey: 'gold_coin',
      assetManager: this.assetManager,
      hovered: this.isHover(shopX, y, 118, 50),
      fontSize: 13.5,
      radius: 10
    });
  }

  private renderSection(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    title: string,
    theme: 'wood' | 'parchment' | 'royal' = 'wood'
  ): void {
    drawBeveledPanel(ctx, x, y, w, h, { theme, radius: 12, rivets: true, borderWidth: 6 });

    // Thanh tiêu đề nổi kiểu Gunny
    const hdrX = x + 12;
    const hdrY = y + 10;
    const hdrW = w - 24;
    const hdrH = 28;
    const hdrGrad = ctx.createLinearGradient(hdrX, hdrY, hdrX, hdrY + hdrH);
    hdrGrad.addColorStop(0, '#F59E0B');
    hdrGrad.addColorStop(0.5, '#D97706');
    hdrGrad.addColorStop(1, '#92400E');
    ctx.fillStyle = hdrGrad;
    ctx.beginPath();
    ctx.roundRect(hdrX, hdrY, hdrW, hdrH, 6);
    ctx.fill();
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.beginPath();
    ctx.roundRect(hdrX, hdrY, hdrW, hdrH / 2, [6, 6, 0, 0]);
    ctx.fill();

    drawOutlinedText(ctx, title, x + w / 2, hdrY + 15, {
      font: `800 13.5px ${GUNNY_FONT}`,
      fill: '#FEF9C3',
      stroke: '#2B180A',
      lineWidth: 3,
      align: 'center',
      baseline: 'middle'
    });
  }

  private renderModeOptions(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const modes: { id: GameMode; label: string; sub: string }[] = [
      { id: 'ai_1v1', label: '1 vs 1 Đấu Máy', sub: 'Luyện tập & cày vàng nhanh' },
      { id: 'pvp_1v1', label: '1 vs 1 Đấu Đôi', sub: 'Hai xạ thủ trên cùng máy' },
      { id: 'ai_2v2', label: '2 vs 2 Tổ Đội', sub: 'Team Đỏ đại chiến Team Xanh' }
    ];

    modes.forEach((m, idx) => {
      const isSelected = this.config.mode === m.id;
      const ry = y + idx * 46;
      const hovered = this.isHover(x - 10, ry - 6, 260, 38);
      this.renderRadioCard(ctx, x - 10, ry - 4, 262, 38, m.label, m.sub, isSelected, hovered);
    });

    // Chế độ 4: Phó Bản Boss (PvE) ở y + 131 (326..362)
    const bossY = y + 133;
    const isBossSel = this.config.mode === 'pve_boss';
    this.renderRadioCard(
      ctx,
      x - 10,
      bossY - 2,
      262,
      36,
      'Phó Bản: Vua Gà Boss',
      'Đấu Boss 2,200 HP + Gà Con (1-3★)',
      isBossSel,
      this.isHover(x - 10, bossY - 2, 262, 36)
    );

    // Nhãn Độ Khó AI
    drawOutlinedText(ctx, 'ĐỘ KHÓ ĐỐI THỦ AI:', x - 6, y + 184, {
      font: `800 13px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 2.8
    });

    const diffs: { id: AIDifficulty; label: string; sub: string }[] = [
      { id: 'easy', label: 'Gà Con (Dễ)', sub: 'Sai số lớn, dễ bắn trúng' },
      { id: 'normal', label: 'Trung Cấp (Vừa)', sub: 'Biết căn gió & dùng đạn' },
      { id: 'hard', label: 'Cao Thủ (Khó)', sub: 'Combo +2, 3 Tia & POW' }
    ];

    diffs.forEach((d, idx) => {
      const isSelected = this.config.difficulty === d.id;
      const ry = y + 200 + idx * 42;
      const hovered = this.isHover(x - 10, ry - 6, 260, 36);
      this.renderRadioCard(ctx, x - 10, ry - 4, 262, 36, d.label, d.sub, isSelected, hovered);
    });
  }

  private renderRadioCard(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    sub: string,
    isSelected: boolean,
    hovered: boolean
  ): void {
    ctx.save();
    const g = ctx.createLinearGradient(x, y, x, y + h);
    if (isSelected) {
      g.addColorStop(0, '#FEF3C7');
      g.addColorStop(1, '#FDE68A');
    } else if (hovered) {
      g.addColorStop(0, '#78350F');
      g.addColorStop(1, '#451A03');
    } else {
      g.addColorStop(0, '#3B1E0E');
      g.addColorStop(1, '#261207');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();

    let radioStroke = '#78350F';
    if (isSelected) radioStroke = '#F59E0B';
    else if (hovered) radioStroke = '#FDE047';
    ctx.strokeStyle = radioStroke;
    ctx.lineWidth = isSelected ? 2.2 : 1.4;
    ctx.stroke();

    // Ngọc radio bên trái
    const rx = x + 16;
    const ry = y + h / 2;
    ctx.beginPath();
    ctx.arc(rx, ry, 7, 0, Math.PI * 2);
    ctx.fillStyle = isSelected ? '#22C55E' : '#1E293B';
    ctx.fill();
    ctx.strokeStyle = isSelected ? '#14532D' : '#94A3B8';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    if (isSelected) {
      ctx.beginPath();
      ctx.arc(rx, ry, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    }

    ctx.font = `800 13px ${GUNNY_FONT}`;
    ctx.fillStyle = isSelected ? '#451A03' : '#FEF3C7';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 30, y + 16);

    ctx.font = `600 10.5px ${GUNNY_FONT}`;
    ctx.fillStyle = isSelected ? '#92400E' : '#FCD34D';
    ctx.fillText(sub, x + 30, y + 30);
    ctx.restore();
  }

  private renderWeaponOptions(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const weapons = Object.values(WEAPONS_DATA);

    weapons.forEach((w, idx) => {
      const isSelected = this.config.weaponId === w.id;
      const cardY = y + idx * 70;
      const cardW = 360;
      const cardH = 62;
      const hovered = this.isHover(x, cardY, cardW, cardH);

      // Nền thẻ vũ khí kiểu giấy da kem khi chọn, gỗ sẫm khi chưa chọn
      const bgGrad = ctx.createLinearGradient(x, cardY, x, cardY + cardH);
      if (isSelected) {
        bgGrad.addColorStop(0, '#FFFBEB');
        bgGrad.addColorStop(1, '#FDE68A');
      } else if (hovered) {
        bgGrad.addColorStop(0, '#5C2F16');
        bgGrad.addColorStop(1, '#3B1E0D');
      } else {
        bgGrad.addColorStop(0, '#3B1E0E');
        bgGrad.addColorStop(1, '#231006');
      }
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.roundRect(x, cardY, cardW, cardH, 8);
      ctx.fill();

      let weaponStroke = '#78350F';
      if (isSelected) weaponStroke = '#F59E0B';
      else if (hovered) weaponStroke = '#FACC15';
      ctx.strokeStyle = weaponStroke;
      ctx.lineWidth = isSelected ? 2.5 : 1.5;
      ctx.stroke();

      // Khung ô Icon Vũ Khí bên trái hoặc phải (giữ góc phải để text rộng rãi)
      const iconBoxX = x + cardW - 58;
      const iconBoxY = cardY + 6;
      ctx.fillStyle = isSelected ? '#F59E0B' : '#1E1008';
      ctx.beginPath();
      ctx.roundRect(iconBoxX - 2, iconBoxY - 2, 52, 52, 8);
      ctx.fill();
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      this.assetManager.drawIcon(ctx, `weapon_${w.id}`, iconBoxX, iconBoxY, 48, 48);

      // Tên vũ khí
      if (isSelected) {
        ctx.font = `800 15px ${GUNNY_FONT}`;
        ctx.fillStyle = '#7C2D12';
        ctx.textAlign = 'left';
        ctx.fillText(`WOW-${w.name}`, x + 12, cardY + 21);
      } else {
        drawOutlinedText(ctx, `WOW-${w.name}`, x + 12, cardY + 21, {
          font: `800 15px ${GUNNY_FONT}`,
          fill: '#FEF08A',
          stroke: '#2B180A',
          lineWidth: 2.5
        });
      }

      // Badge ĐÃ CHỌN
      if (isSelected) {
        ctx.fillStyle = '#16A34A';
        ctx.beginPath();
        ctx.roundRect(x + 210, cardY + 7, 78, 18, 4);
        ctx.fill();
        ctx.strokeStyle = '#2B180A';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        this.assetManager.drawIcon(ctx, 'icon_check', x + 213, cardY + 9, 14, 14);
        ctx.font = `800 10px ${GUNNY_FONT}`;
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.fillText('ĐANG CẦM', x + 256, cardY + 19);
      }

      // Thanh mini-stat Dame & Đào hố trực quan chuẩn Gunny
      ctx.font = `700 10.5px ${GUNNY_FONT}`;
      ctx.fillStyle = isSelected ? '#92400E' : '#FDE68A';
      ctx.textAlign = 'left';
      ctx.fillText(`Góc ${w.minAngle}°-${w.maxAngle}°`, x + 12, cardY + 37);

      // Dame bar
      const dmgRatio = Math.min(1, w.baseDamage / 280);
      ctx.fillStyle = isSelected ? '#92400E' : '#1E293B';
      ctx.fillRect(x + 92, cardY + 30, 62, 7);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(x + 92, cardY + 30, 62 * dmgRatio, 7);

      // Dig bar
      const digRatio = Math.min(1, w.craterRadiusX / 64);
      ctx.fillStyle = isSelected ? '#92400E' : '#1E293B';
      ctx.fillRect(x + 162, cardY + 30, 62, 7);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(x + 162, cardY + 30, 62 * digRatio, 7);

      ctx.font = `700 9.5px ${GUNNY_FONT}`;
      ctx.fillStyle = isSelected ? '#7C2D12' : '#CBD5E1';
      ctx.fillText(`Dame ${w.baseDamage} • Đào ${w.craterRadiusX}`, x + 12, cardY + 53);
    });
  }

  private renderMapOptions(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const maps: { id: MapId; name: string; desc: string }[] = [
      { id: 'chicken_island', name: 'Đảo Gà (Chicken Island)', desc: 'Cầu đá hẹp trên vực sâu tử thần' },
      { id: 'ancient_castle', name: 'Lâu Đài Cổ (Castle)', desc: 'Tháp đá bậc thang, góc bắn cao' },
      { id: 'windy_canyon', name: 'Hẻm Núi Gió (Canyon)', desc: 'Đồi lượn sóng, gió biến thiên' }
    ];

    maps.forEach((m, idx) => {
      const isSelected = this.config.mapId === m.id;
      const cardY = y + idx * 72;
      const cardW = 280;
      const cardH = 64;
      const hovered = this.isHover(x, cardY, cardW, cardH);

      const bgGrad = ctx.createLinearGradient(x, cardY, x, cardY + cardH);
      if (isSelected) {
        bgGrad.addColorStop(0, '#ECFDF5');
        bgGrad.addColorStop(1, '#A7F3D0');
      } else if (hovered) {
        bgGrad.addColorStop(0, '#5C2F16');
        bgGrad.addColorStop(1, '#3B1E0D');
      } else {
        bgGrad.addColorStop(0, '#3B1E0E');
        bgGrad.addColorStop(1, '#231006');
      }
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.roundRect(x, cardY, cardW, cardH, 8);
      ctx.fill();

      let mapStroke = '#78350F';
      if (isSelected) mapStroke = '#16A34A';
      else if (hovered) mapStroke = '#FACC15';
      ctx.strokeStyle = mapStroke;
      ctx.lineWidth = isSelected ? 2.5 : 1.5;
      ctx.stroke();

      // Thumbnail Bản đồ SVG
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(x + cardW - 65, cardY + 10, 58, 44, 5);
      ctx.fill();
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      this.assetManager.drawIcon(ctx, `map_${m.id}`, x + cardW - 64, cardY + 11, 56, 42);

      ctx.font = `800 13px ${GUNNY_FONT}`;
      ctx.fillStyle = isSelected ? '#14532D' : '#FEF08A';
      ctx.textAlign = 'left';
      ctx.fillText(m.name, x + 10, cardY + 24);

      ctx.font = `600 10.5px ${GUNNY_FONT}`;
      ctx.fillStyle = isSelected ? '#166534' : '#CBD5E1';
      ctx.fillText(m.desc, x + 10, cardY + 46);
    });
  }

  /**
   * Sân khấu Nhân vật Chibi trên bệ đá Gunny + full trang bị & vòng sáng cường hóa
   */
  private renderCharacterShowcase(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number
  ): void {
    // Khung sân khấu trời xanh hoàng gia
    const stageGrad = ctx.createLinearGradient(x, y, x, y + h);
    stageGrad.addColorStop(0, '#0EA5E9');
    stageGrad.addColorStop(0.65, '#1E3A8A');
    stageGrad.addColorStop(1, '#0F172A');
    ctx.fillStyle = stageGrad;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Bệ đá vàng đồng dưới chân nhân vật
    const cx = x + 66;
    const pedY = y + 124;
    const pedGrad = ctx.createLinearGradient(cx - 42, pedY, cx - 42, pedY + 20);
    pedGrad.addColorStop(0, '#FDE047');
    pedGrad.addColorStop(0.5, '#D97706');
    pedGrad.addColorStop(1, '#78350F');
    ctx.fillStyle = pedGrad;
    ctx.beginPath();
    ctx.ellipse(cx, pedY, 44, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 2;
    ctx.stroke();

    const breath = Math.sin(Date.now() / 320) * 2.5;
    const enhanceLevel = this.store.profile.equipped.weapon?.enhanceLevel ?? 0;

    // Nếu chế độ 2v2: vẽ thêm đồng đội AI đứng phía sau; nếu PVP 1v1: vẽ đối thủ Đội Xanh
    if (this.config.mode === 'ai_2v2') {
      drawChibiGunner(ctx, {
        x: cx - 34,
        y: y + 86 - breath * 0.6,
        scale: 0.78,
        facing: 1,
        team: 1,
        weaponId: 'thunder',
        enhanceLevel: 5,
        hasHat: true,
        hasCloth: true,
        hasWing: true,
        expression: 'normal',
        assetManager: this.assetManager
      });
    } else if (this.config.mode === 'pvp_1v1') {
      drawChibiGunner(ctx, {
        x: cx + 32,
        y: y + 94 - breath * 0.6,
        scale: 0.84,
        facing: -1,
        team: 2,
        weaponId: this.config.pvpOpponentWeapon,
        enhanceLevel: 5,
        hasHat: true,
        hasCloth: true,
        hasWing: true,
        expression: 'normal',
        assetManager: this.assetManager
      });
    } else if (this.config.mode === 'pve_boss') {
      drawChibiGunner(ctx, {
        x: cx + 34,
        y: y + 86 - breath * 0.5,
        scale: 1.05,
        facing: -1,
        team: 2,
        weaponId: 'brick',
        enhanceLevel: 10,
        hasHat: true,
        hasCloth: true,
        hasWing: true,
        isBoss: true,
        expression: 'charge',
        assetManager: this.assetManager
      });
    }

    // Hào quang đom đóm lấp lánh quanh nhân vật theo cấp cường hóa vũ khí
    if (enhanceLevel > 0 && !this.store.getSettings().reducedMotion) {
      const count = Math.min(12, 3 + enhanceLevel);
      const t = Date.now() / 1000;
      ctx.save();
      for (let i = 0; i < count; i++) {
        const phase = (t * 0.9 + i * 0.37) % 1;
        const sx = cx - 42 + ((i * 29) % 84) + Math.sin(t * 2.4 + i) * 7;
        const sy = y + 128 - phase * 88;
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.85;
        ctx.fillStyle = enhanceLevel >= 9 ? '#FACC15' : '#7DD3FC';
        ctx.beginPath();
        ctx.arc(sx, sy, enhanceLevel >= 9 ? 2.6 : 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawChibiGunner(ctx, {
      x: cx,
      y: y + 92 + breath,
      scale: 1.18,
      facing: 1,
      team: 1,
      weaponId: this.config.weaponId,
      enhanceLevel,
      hasHat: Boolean(this.store.profile.equipped.hat),
      hasCloth: Boolean(this.store.profile.equipped.cloth),
      hasWing: Boolean(this.store.profile.equipped.wing),
      hatStyle: this.store.profile.equipped.hat?.cosmeticStyle,
      clothStyle: this.store.profile.equipped.cloth?.cosmeticStyle,
      wingStyle: this.store.profile.equipped.wing?.cosmeticStyle,
      expression: 'happy',
      assetManager: this.assetManager
    });

    // Tiêu đề khung
    drawOutlinedText(ctx, this.config.mode === 'pvp_1v1' ? 'ĐỐI KHÁNG PVP 1v1' : 'ĐẤU SĨ XUẤT TRẬN', x + w / 2, y + 17, {
      font: `800 11.5px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 2.5,
      align: 'center'
    });

    // Thông số bên phải Chibi
    const infoX = x + 124;
    const currentWeaponDef = WEAPONS_DATA[this.config.weaponId];

    drawOutlinedText(ctx, currentWeaponDef.name, infoX, y + 48, {
      font: `800 15px ${GUNNY_FONT}`,
      fill: '#7DD3FC',
      stroke: '#2B180A',
      lineWidth: 2.5
    });

    if (enhanceLevel > 0) {
      drawOutlinedText(ctx, `+${enhanceLevel}`, infoX + 114, y + 48, {
        font: `800 15px ${GUNNY_NUM_FONT}`,
        fill: '#FACC15',
        stroke: '#2B180A',
        lineWidth: 2.5
      });
    }

    ctx.font = `700 11.5px ${GUNNY_FONT}`;
    ctx.fillStyle = '#E2E8F0';
    ctx.textAlign = 'left';
    ctx.fillText(`Sát thương: ${currentWeaponDef.baseDamage}`, infoX, y + 74);
    ctx.fillText(`Góc chuẩn: ${currentWeaponDef.minAngle}° - ${currentWeaponDef.maxAngle}°`, infoX, y + 94);
    ctx.fillText(`Phá đất: ${currentWeaponDef.craterRadiusX}px`, infoX, y + 114);

    if (this.config.mode === 'pvp_1v1') {
      const p2WeaponName = WEAPONS_DATA[this.config.pvpOpponentWeapon].name;
      drawGlossyButton(ctx, infoX - 1, y + 128, 136, 26, {
        theme: 'blue',
        label: `P2: ${p2WeaponName} ↻`,
        hovered: this.isHover(infoX - 1, y + 128, 136, 26),
        fontSize: 10.5,
        radius: 6
      });
    } else {
      // Huy hiệu sẵn sàng
      ctx.fillStyle = '#16A34A';
      ctx.beginPath();
      ctx.roundRect(infoX, y + 126, 134, 22, 11);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.font = `800 11px ${GUNNY_FONT}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.fillText('SẴN SÀNG CHIẾN ĐẤU', infoX + 67, y + 141);
    }
  }

  private renderHoverTooltip(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const weapons = Object.values(WEAPONS_DATA);
    for (let idx = 0; idx < weapons.length; idx++) {
      const cardY = 195 + idx * 70;
      if (this.isHover(405, cardY, 360, 62)) {
        const w = weapons[idx];
        drawTooltip(
          ctx,
          this.hoverX,
          this.hoverY,
          `WOW-${w.name}`,
          [
            `Sát thương gốc: ${w.baseDamage} | Crit: ${Math.round(w.critChance * 100)}%`,
            `Base Delay: ${w.baseDelay} | Gió x${w.windMultiplier}`,
            `POW: ${w.powDescription}`
          ],
          width,
          height
        );
        return;
      }
    }
  }

  public renderGameOver(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    winner: Character,
    didPlayerWin?: boolean
  ): void {
    if (this.battleCards.length === 0) {
      this.initBattleCards();
    }

    ctx.save();
    // Nền tối ánh kim Gunny
    const bgGrad = ctx.createRadialGradient(width / 2, height * 0.35, 40, width / 2, height * 0.5, 650);
    const isPlayerWin = didPlayerWin ?? winner.team === 1;
    bgGrad.addColorStop(0, isPlayerWin ? 'rgba(120, 53, 15, 0.92)' : 'rgba(15, 23, 42, 0.94)');
    bgGrad.addColorStop(1, 'rgba(9, 13, 22, 0.97)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Banner Ruy-băng Chiến Thắng / Thất Bại chuẩn Gunny VNG
    if (isPlayerWin && !this.store.getSettings().reducedMotion) {
      const nowT = Date.now() / 1000;
      const confettiColors = ['#FACC15', '#4ADE80', '#38BDF8', '#FB718B', '#F97316'];
      for (let i = 0; i < 24; i++) {
        const fall = (nowT * (0.28 + (i % 5) * 0.05) + i * 0.17) % 1;
        const px = ((i * 83) % (width - 80)) + 40 + Math.sin(nowT * 2 + i) * 18;
        const py = 20 + fall * (height - 60);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(nowT * 2.5 + i);
        ctx.globalAlpha = 0.82 * (1 - fall * 0.45);
        ctx.fillStyle = confettiColors[i % confettiColors.length];
        ctx.fillRect(-4, -2.5, 8, 5);
        ctx.restore();
      }
    }

    drawRibbonBanner(
      ctx,
      width / 2,
      34,
      460,
      58,
      isPlayerWin ? 'CHIẾN THẮNG HUYỀN THOẠI!' : 'TRẬN ĐẤU KẾT THÚC!',
      isPlayerWin ? 'gold' : 'blue'
    );

    drawOutlinedText(
      ctx,
      `Người chiến thắng: ${winner.name} (Đội ${winner.team === 1 ? 'Đỏ' : 'Xanh'})`,
      width / 2,
      115,
      {
        font: `800 19px ${GUNNY_FONT}`,
        fill: isPlayerWin ? '#FEF08A' : '#93C5FD',
        stroke: '#2B180A',
        lineWidth: 3.5,
        align: 'center'
      }
    );

    const bannerText = this.hasFlippedCard
      ? 'ĐÃ MỞ THƯỞNG! NHẬN QUÀ VÀO TÚI ĐỒ THÀNH CÔNG'
      : 'LẬT BÀI MAY MẮN: CHỌN 1 TRONG 4 LÁ BÀI DƯỚI ĐÂY';
    drawOutlinedText(ctx, bannerText, width / 2, 148, {
      font: `800 15px ${GUNNY_FONT}`,
      fill: this.hasFlippedCard ? '#4ADE80' : '#FDE68A',
      stroke: '#2B180A',
      lineWidth: 3,
      align: 'center'
    });

    // 4 LÁ BÀI MAY MẮN
    const cardW = 145;
    const cardH = 210;
    const gap = 20;
    const totalW = 4 * cardW + 3 * gap;
    const startX = width / 2 - totalW / 2;
    const cardY = 175;

    const flipElapsed = this.hasFlippedCard && this.cardFlipAt > 0 ? Date.now() - this.cardFlipAt : 500;
    const flipProgress = Math.min(1, flipElapsed / 420);

    this.battleCards.forEach((card, idx) => {
      const cx = startX + idx * (cardW + gap);
      const hovered = !card.isFlipped && this.isHover(cx, cardY, cardW, cardH);
      const cy = hovered ? cardY - 6 : cardY;
      const showFront = card.isFlipped && flipProgress >= 0.5;
      const scaleX = card.isFlipped && flipProgress < 1 ? Math.max(0.08, Math.abs(Math.cos(flipProgress * Math.PI))) : 1;

      ctx.save();
      ctx.translate(cx + cardW / 2, cy + cardH / 2);
      ctx.scale(scaleX, 1);
      ctx.translate(-(cx + cardW / 2), -(cy + cardH / 2));

      if (!showFront) {
        drawBeveledPanel(ctx, cx, cy, cardW, cardH, { theme: 'royal', radius: 11, rivets: true, borderWidth: 6 });

        this.assetManager.drawIcon(ctx, 'icon_shield', cx + cardW / 2 - 26, cy + 40, 52, 52);

        drawOutlinedText(ctx, 'GUNNY', cx + cardW / 2, cy + 114, {
          font: `800 15px ${GUNNY_FONT}`,
          fill: '#FDE047',
          stroke: '#2B180A',
          lineWidth: 3,
          align: 'center'
        });
        drawOutlinedText(ctx, 'LUCKY', cx + cardW / 2, cy + 134, {
          font: `800 15px ${GUNNY_FONT}`,
          fill: '#FEF9C3',
          stroke: '#2B180A',
          lineWidth: 3,
          align: 'center'
        });

        drawGlossyButton(ctx, cx + 16, cy + 158, cardW - 32, 30, {
          theme: 'green',
          label: 'LẬT BÀI',
          hovered,
          fontSize: 12,
          radius: 7
        });
      } else {
        const isWinnerPick = card.isPicked;
        drawBeveledPanel(ctx, cx, cardY, cardW, cardH, {
          theme: isWinnerPick ? 'parchment' : 'dark_wood',
          radius: 11,
          rivets: isWinnerPick,
          borderWidth: 6
        });

        this.assetManager.drawIcon(ctx, card.icon, cx + cardW / 2 - 28, cardY + 34, 56, 56);

        drawOutlinedText(ctx, card.title, cx + cardW / 2, cardY + 120, {
          font: `800 13.5px ${GUNNY_FONT}`,
          fill: isWinnerPick ? '#B45309' : '#CBD5E1',
          stroke: isWinnerPick ? '#FFFBEB' : '#2B180A',
          lineWidth: 2.5,
          align: 'center'
        });

        if (isWinnerPick) {
          drawGlossyButton(ctx, cx + 14, cardY + 155, cardW - 28, 30, {
            theme: 'green',
            label: 'ĐÃ NHẬN',
            fontSize: 12,
            radius: 6
          });
        } else {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
          ctx.beginPath();
          ctx.roundRect(cx + 18, cardY + 158, cardW - 36, 24, 5);
          ctx.fill();
          ctx.font = `700 11px ${GUNNY_FONT}`;
          ctx.fillStyle = '#94A3B8';
          ctx.textAlign = 'center';
          ctx.fillText('LÁ BÀI KHÁC', cx + cardW / 2, cardY + 174);
        }
      }
      ctx.restore();
    });

    // Nút [ QUAY LẠI SẢNH CHỜ (R) ]
    const btnW = 340;
    const btnH = 52;
    const btnX = width / 2 - btnW / 2;
    const btnY = cardY + cardH + 35;

    drawGlossyButton(ctx, btnX, btnY, btnW, btnH, {
      theme: 'green',
      label: 'QUAY LẠI SẢNH CHỜ [R]',
      hovered: this.isHover(btnX, btnY, btnW, btnH),
      fontSize: 19,
      radius: 10
    });

    // Bảng Tổng Kết Phần Thưởng & Chiến Tích Trận Đấu
    if (this.lastBattleReward) {
      const rwW = 600;
      const rwH = 104;
      const rwX = width / 2 - rwW / 2;
      const rwY = btnY + btnH + 20;

      drawBeveledPanel(ctx, rwX, rwY, rwW, rwH, { theme: 'parchment', radius: 10, borderWidth: 4 });
      drawOutlinedText(ctx, 'TỔNG KẾT CHIẾN TÍCH & PHẦN THƯỞNG', width / 2, rwY + 23, {
        font: `800 13.5px ${GUNNY_FONT}`,
        fill: '#FEF08A',
        stroke: '#7C2D12',
        lineWidth: 3,
        align: 'center'
      });

      this.assetManager.drawIcon(ctx, 'gold_coin', rwX + 24, rwY + 35, 28, 28);
      drawOutlinedText(ctx, `+${this.lastBattleReward.gold.toLocaleString()} Vàng`, rwX + 58, rwY + 55, {
        font: `800 17px ${GUNNY_NUM_FONT}`,
        fill: '#B45309',
        stroke: '#FFFBEB',
        lineWidth: 2
      });

      const expGain = this.lastBattleReward.expEarned ?? 0;
      const lvUpNote =
        this.lastBattleReward.leveledUpCount && this.lastBattleReward.leveledUpCount > 0
          ? `  •  THĂNG CẤP! Lv.${this.lastBattleReward.oldLevel} ➔ Lv.${this.lastBattleReward.newLevel}`
          : '';
      const expLine = expGain > 0 ? `+${expGain} EXP${lvUpNote}` : '';

      const bonusStr =
        this.lastBattleReward.bonusItems.length > 0
          ? `Rơi thêm: ${this.lastBattleReward.bonusItems.join(', ')}`
          : 'Mở lá bài may mắn phía trên để nhận thêm quà!';
      ctx.font = `800 12px ${GUNNY_FONT}`;
      ctx.fillStyle = '#7C2D12';
      ctx.textAlign = 'left';
      if (expLine) {
        ctx.fillText(expLine, rwX + 205, rwY + 42);
      }
      ctx.font = `700 11.5px ${GUNNY_FONT}`;
      ctx.fillStyle = '#451A03';
      ctx.fillText(bonusStr, rwX + 205, rwY + 60);

      if (this.lastBattleStats) {
        const starPrefix =
          this.config.mode === 'pve_boss' && this.lastBattleStars > 0
            ? `Đánh giá Phó Bản: ${'★'.repeat(this.lastBattleStars)}${'☆'.repeat(3 - this.lastBattleStars)}  •  `
            : '';
        const stStr = `${starPrefix}Tổng Sát Thương: ${this.lastBattleStats.totalDamage.toLocaleString()}   •   Trúng: ${this.lastBattleStats.hits}   •   Chí Mạng: ${this.lastBattleStats.crits}`;
        ctx.font = `800 12px ${GUNNY_FONT}`;
        ctx.fillStyle = '#9A3412';
        ctx.textAlign = 'center';
        ctx.fillText(stStr, width / 2, rwY + 84);
      }
    }

    ctx.restore();
  }

  public handleClickGameOver(
    screenX: number,
    screenY: number,
    width: number = 1200,
    _height: number = 700
  ): 'lobby' | 'handled' | null {
    const cardW = 145;
    const cardH = 210;
    const gap = 20;
    const totalW = 4 * cardW + 3 * gap;
    const startX = width / 2 - totalW / 2;
    const cardY = 175;

    if (!this.hasFlippedCard) {
      for (let idx = 0; idx < this.battleCards.length; idx++) {
        const cx = startX + idx * (cardW + gap);
        if (screenX >= cx && screenX <= cx + cardW && screenY >= cardY && screenY <= cardY + cardH) {
          const card = this.battleCards[idx];
          card.isFlipped = true;
          card.isPicked = true;
          this.hasFlippedCard = true;
          this.cardFlipAt = Date.now();

          if (card.rewardType === 'gold') {
            this.store.profile.gold += card.count;
          } else if (card.rewardType === 'stone') {
            const stone = this.store.profile.inventoryConsumables.find((c) => c.type === 'enhance_stone');
            if (stone) stone.count += card.count;
          } else if (card.rewardType === 'charm') {
            const charm = this.store.profile.inventoryConsumables.find((c) => c.id === 'cons_lucky_25');
            if (charm) charm.count += card.count;
          } else if (card.rewardType === 'gem') {
            const gemTemplate = GEMS_CATALOG[1];
            if (gemTemplate) {
              this.store.profile.inventoryGems.push({
                ...gemTemplate,
                id: `gem_${Date.now()}`
              });
            }
          }
          this.store.save();

          this.battleCards.forEach((c) => (c.isFlipped = true));
          return 'handled';
        }
      }
    }

    const btnW = 340;
    const btnH = 52;
    const btnX = width / 2 - btnW / 2;
    const btnY = cardY + cardH + 35;

    if (screenX >= btnX && screenX <= btnX + btnW && screenY >= btnY && screenY <= btnY + btnH) {
      return 'lobby';
    }

    if (this.hasFlippedCard && screenY > cardY + cardH) {
      return 'lobby';
    }

    return null;
  }

  public handleClick(
    screenX: number,
    screenY: number,
    width: number = 1200
  ): 'start' | 'inventory' | 'blacksmith' | 'shop' | 'settings' | 'treasure' | 'card_game' | 'farm' | 'online_room' | 'rename' | 'logout' | 'mute' | 'handled' | null {
    // 0. Nút Đổi Tên, Âm thanh, Cài đặt, Kho Báu, Chơi Bài, Đổi TK & Phòng Chơi Chung trên Lobby
    if (isPointInRect(screenX, screenY, 88, 22, 148, 24)) {
      return 'rename';
    }
    if (screenX >= 384 && screenX <= 424 && screenY >= 24 && screenY <= 64) {
      return 'mute';
    }
    if (isPointInRect(screenX, screenY, 76, 94, 210, 38)) {
      return 'settings';
    }
    if (isPointInRect(screenX, screenY, LOBBY_HITBOX.ONLINE_ROOM_BTN.x, LOBBY_HITBOX.ONLINE_ROOM_BTN.y, LOBBY_HITBOX.ONLINE_ROOM_BTN.w, LOBBY_HITBOX.ONLINE_ROOM_BTN.h)) {
      return 'online_room';
    }
    if (isPointInRect(screenX, screenY, LOBBY_HITBOX.TREASURE_BTN.x, LOBBY_HITBOX.TREASURE_BTN.y, LOBBY_HITBOX.TREASURE_BTN.w, LOBBY_HITBOX.TREASURE_BTN.h)) {
      return 'treasure';
    }
    if (isPointInRect(screenX, screenY, LOBBY_HITBOX.CARD_GAME_BTN.x, LOBBY_HITBOX.CARD_GAME_BTN.y, LOBBY_HITBOX.CARD_GAME_BTN.w, LOBBY_HITBOX.CARD_GAME_BTN.h)) {
      return 'card_game';
    }
    if (isPointInRect(screenX, screenY, 842, 94, 96, 38)) {
      return 'logout';
    }
    if (isPointInRect(screenX, screenY, LOBBY_HITBOX.FARM_BTN.x, LOBBY_HITBOX.FARM_BTN.y, LOBBY_HITBOX.FARM_BTN.w, LOBBY_HITBOX.FARM_BTN.h)) {
      return 'farm';
    }
    if (this.config.mode === 'pvp_1v1' && isPointInRect(screenX, screenY, 948, 534, 136, 26)) {
      const weapons: WeaponId[] = ['brick', 'thunder', 'fridge', 'bazooka', 'boomerang'];
      const curIdx = weapons.indexOf(this.config.pvpOpponentWeapon);
      this.config.pvpOpponentWeapon = weapons[(curIdx + 1) % weapons.length];
      return 'handled';
    }

    // 1. Nút Túi đồ, Tiệm rèn & Cửa hàng
    if (screenX >= 768 && screenX <= 900 && screenY >= 20 && screenY <= 70) {
      return 'inventory';
    }
    if (screenX >= 908 && screenX <= 1056 && screenY >= 20 && screenY <= 70) {
      return 'blacksmith';
    }
    if (screenX >= 1064 && screenX <= 1182 && screenY >= 20 && screenY <= 70) {
      return 'shop';
    }

    // 2. Nút Bắt đầu trận đấu
    const startBtnX = width / 2 - 180;
    if (screenX >= startBtnX && screenX <= startBtnX + 360 && screenY >= 614 && screenY <= 670) {
      return 'start';
    }

    // 3. Chọn Chế độ chơi (Mode)
    const modes: GameMode[] = ['ai_1v1', 'pvp_1v1', 'ai_2v2'];
    for (let idx = 0; idx < modes.length; idx++) {
      const my = 195 + idx * 46;
      if (screenX >= 90 && screenX <= 352 && screenY >= my - 6 && screenY <= my + 32) {
        this.config.mode = modes[idx];
        return 'handled';
      }
    }
    // Chế độ Phó Bản Boss (PvE)
    if (isPointInRect(screenX, screenY, 90, 326, 262, 36)) {
      this.config.mode = 'pve_boss';
      return 'handled';
    }

    // 4. Chọn Độ khó AI
    const diffs: AIDifficulty[] = ['easy', 'normal', 'hard'];
    for (let idx = 0; idx < diffs.length; idx++) {
      const dy = 395 + idx * 42;
      if (screenX >= 90 && screenX <= 352 && screenY >= dy - 6 && screenY <= dy + 32) {
        this.config.difficulty = diffs[idx];
        return 'handled';
      }
    }

    // 5. Chọn Vũ khí
    const weapons: WeaponId[] = ['brick', 'thunder', 'fridge', 'bazooka', 'boomerang'];
    for (let idx = 0; idx < weapons.length; idx++) {
      const wy = 195 + idx * 70;
      if (screenX >= 405 && screenX <= 765 && screenY >= wy && screenY <= wy + 62) {
        this.config.weaponId = weapons[idx];

        const foundInInv = this.store.profile.inventoryEquipment.find((e) => e.weaponId === weapons[idx]);
        if (foundInInv) {
          this.store.equipItem(foundInInv);
        } else if (this.store.profile.equipped.weapon && this.store.profile.equipped.weapon.weaponId !== weapons[idx]) {
          this.store.profile.equipped.weapon.weaponId = weapons[idx];
          this.store.profile.equipped.weapon.name = WEAPONS_DATA[weapons[idx]].name;
          this.store.profile.equipped.weapon.baseStats.dmg = WEAPONS_DATA[weapons[idx]].baseDamage;
          this.store.save();
        }
        return 'handled';
      }
    }

    // 6. Chọn Bản đồ
    const maps: MapId[] = ['chicken_island', 'ancient_castle', 'windy_canyon'];
    for (let idx = 0; idx < maps.length; idx++) {
      const my = 186 + idx * 72;
      if (screenX >= 825 && screenX <= 1105 && screenY >= my && screenY <= my + 64) {
        this.config.mapId = maps[idx];
        return 'handled';
      }
    }

    return null;
  }
}
