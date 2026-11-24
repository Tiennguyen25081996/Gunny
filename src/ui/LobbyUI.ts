import { GameMode, MapId, WeaponId, AIDifficulty } from '../types/game';
import { WEAPONS_DATA } from '../data/weapons';
import { Character } from '../entities/Character';
import { PlayerStore } from '../systems/PlayerStore';
import { UIAssetManager } from './uiAssets';

export interface LobbyConfig {
  mode: GameMode;
  mapId: MapId;
  weaponId: WeaponId;
  difficulty: AIDifficulty;
}

export class LobbyUI {
  private store: PlayerStore;
  private assetManager: UIAssetManager;

  public config: LobbyConfig = {
    mode: 'ai_1v1',
    mapId: 'windy_canyon',
    weaponId: 'bazooka',
    difficulty: 'normal'
  };

  public lastBattleReward: { gold: number; bonusItems: string[] } | null = null;

  constructor() {
    this.store = PlayerStore.getInstance();
    this.assetManager = UIAssetManager.getInstance();
  }

  public renderLobby(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number
  ): void {
    ctx.save();

    // Nền tối hiện đại
    ctx.fillStyle = 'rgba(15, 23, 42, 0.96)';
    ctx.fillRect(0, 0, width, height);

    const stats = this.store.calculateStats();
    const prof = this.store.profile;

    // BANNER THÔNG TIN NGƯỜI CHƠI (Top Left & Top Right)
    this.renderTopProfileBanner(ctx, 30, 20, prof.name, prof.level, prof.gold, stats.cp);

    // HAI NÚT LỚN "TÚI ĐỒ" & "TIỆM RÈN" (Top Right)
    this.renderMenuButtons(ctx, width - 360, 20);

    // Tiêu đề Game Gunny Web chuẩn Flash
    ctx.font = 'bold 40px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 6;
    ctx.strokeText('GUNNY WEB (DDTANK CLASSIC)', width / 2, 88);
    ctx.fillStyle = '#FACC15';
    ctx.fillText('GUNNY WEB (DDTANK CLASSIC)', width / 2, 88);

    ctx.font = 'bold 14px sans-serif';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 3;
    ctx.strokeText('Hệ thống RPG 7 Chỉ số • Lực Chiến • Túi Đồ • Khảm Châu Báu • Tiệm Rèn +12', width / 2, 116);
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText('Hệ thống RPG 7 Chỉ số • Lực Chiến • Túi Đồ • Khảm Châu Báu • Tiệm Rèn +12', width / 2, 116);

    // Cột 1: Chọn Chế độ chơi & Độ khó
    this.renderSection(ctx, 80, 150, 280, 430, '1. CHẾ ĐỘ CHƠI & ĐỘ KHÓ');
    this.renderModeOptions(ctx, 100, 195);

    // Cột 2: Chọn 5 Vũ khí kinh điển
    this.renderSection(ctx, 390, 150, 390, 430, '2. CHỌN VŨ KHÍ');
    this.renderWeaponOptions(ctx, 405, 195);

    // Cột 3: Chọn Bản đồ
    this.renderSection(ctx, 810, 150, 310, 430, '3. CHỌN BẢN ĐỒ');
    this.renderMapOptions(ctx, 825, 195);

    // Nút Bắt đầu trận đấu
    const btnW = 340;
    const btnH = 54;
    const btnX = width / 2 - btnW / 2;
    const btnY = 615;

    ctx.fillStyle = '#22C55E';
    ctx.strokeStyle = '#86EFAC';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(btnX, btnY, btnW, btnH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 22px Impact, sans-serif';
    ctx.fillStyle = '#0F172A';
    ctx.textAlign = 'center';
    ctx.fillText('VÀO TRẬN CHIẾN (SPACE)', width / 2, btnY + 36);

    ctx.restore();
  }

  private renderTopProfileBanner(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    name: string,
    level: number,
    gold: number,
    cp: number
  ): void {
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(x, y, 420, 50, 8);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = 'bold 15px Impact, sans-serif';
    ctx.fillStyle = '#FACC15';
    ctx.textAlign = 'left';
    ctx.fillText(`${name} (Lv.${level})`, x + 16, y + 24);

    ctx.font = 'bold 13px Impact, sans-serif';
    ctx.fillStyle = '#38BDF8';
    ctx.fillText(`⚡ Lực chiến: ${cp.toLocaleString()}`, x + 16, y + 42);

    this.assetManager.drawIcon(ctx, 'gold_coin', x + 240, y + 12, 26, 26);
    ctx.font = 'bold 15px Impact, sans-serif';
    ctx.fillStyle = '#FDE047';
    ctx.fillText(`${gold.toLocaleString()} Vàng`, x + 274, y + 32);
  }

  private renderMenuButtons(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    // 1. Nút TÚI ĐỒ
    ctx.fillStyle = '#0284C7';
    ctx.beginPath();
    ctx.roundRect(x, y, 155, 50, 8);
    ctx.fill();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = 'bold 16px Impact, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText('🎒 TÚI ĐỒ', x + 77, y + 33);

    // 2. Nút TIỆM RÈN
    const forgeX = x + 175;
    ctx.fillStyle = '#D97706';
    ctx.beginPath();
    ctx.roundRect(forgeX, y, 155, 50, 8);
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = 'bold 16px Impact, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText('🔨 TIỆM RÈN', forgeX + 77, y + 33);
  }

  private renderSection(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    title: string
  ): void {
    ctx.fillStyle = 'rgba(30, 41, 59, 0.7)';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 14px Impact, sans-serif';
    ctx.fillStyle = '#38BDF8';
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 16, y + 26);
  }

  private renderModeOptions(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const modes: { id: GameMode; label: string }[] = [
      { id: 'ai_1v1', label: '1 vs 1 (Đấu với AI Bot)' },
      { id: 'pvp_1v1', label: '1 vs 1 (Hai người chung máy)' },
      { id: 'ai_2v2', label: '2 vs 2 (Team Đỏ vs Team Xanh)' }
    ];

    modes.forEach((m, idx) => {
      const isSelected = this.config.mode === m.id;
      this.renderRadio(ctx, x, y + idx * 46, m.label, isSelected);
    });

    ctx.font = 'bold 13px Impact, sans-serif';
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText('Độ khó AI Bot:', x, y + 175);

    const diffs: { id: AIDifficulty; label: string }[] = [
      { id: 'easy', label: 'Gà Con (Dễ - Sai số cao)' },
      { id: 'normal', label: 'Trung Cấp (Vừa - Dùng đạn)' },
      { id: 'hard', label: 'Cao Thủ (Khó - Combo + POW)' }
    ];

    diffs.forEach((d, idx) => {
      const isSelected = this.config.difficulty === d.id;
      this.renderRadio(ctx, x, y + 200 + idx * 42, d.label, isSelected);
    });
  }

  private renderWeaponOptions(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const weapons = Object.values(WEAPONS_DATA);

    weapons.forEach((w, idx) => {
      const isSelected = this.config.weaponId === w.id;
      const cardY = y + idx * 70;

      ctx.fillStyle = isSelected ? 'rgba(56, 189, 248, 0.25)' : 'rgba(15, 23, 42, 0.6)';
      ctx.strokeStyle = isSelected ? '#38BDF8' : '#334155';
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.beginPath();
      ctx.roundRect(x, cardY, 360, 62, 6);
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 14px Impact, sans-serif';
      ctx.fillStyle = isSelected ? '#38BDF8' : '#F8FAFC';
      ctx.textAlign = 'left';
      ctx.fillText(w.name, x + 12, cardY + 22);

      ctx.font = '11px sans-serif';
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(`Góc: ${w.minAngle}°-${w.maxAngle}° | Sát thương: ${w.baseDamage} | Đào: ${w.craterRadiusX}px`, x + 12, cardY + 40);
      ctx.fillText(w.description, x + 12, cardY + 54);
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
      const cardY = y + idx * 82;

      ctx.fillStyle = isSelected ? 'rgba(34, 197, 94, 0.25)' : 'rgba(15, 23, 42, 0.6)';
      ctx.strokeStyle = isSelected ? '#22C55E' : '#334155';
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.beginPath();
      ctx.roundRect(x, cardY, 280, 70, 6);
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 14px Impact, sans-serif';
      ctx.fillStyle = isSelected ? '#4ADE80' : '#F8FAFC';
      ctx.textAlign = 'left';
      ctx.fillText(m.name, x + 12, cardY + 26);

      ctx.font = '11px sans-serif';
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(m.desc, x + 12, cardY + 48);
    });
  }

  private renderRadio(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    label: string,
    isSelected: boolean
  ): void {
    ctx.beginPath();
    ctx.arc(x + 10, y + 10, 7, 0, Math.PI * 2);
    ctx.fillStyle = isSelected ? '#38BDF8' : '#1E293B';
    ctx.fill();
    ctx.strokeStyle = isSelected ? '#E0F2FE' : '#64748B';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = '13px sans-serif';
    ctx.fillStyle = isSelected ? '#F8FAFC' : '#94A3B8';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 26, y + 14);
  }

  public renderGameOver(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    winner: Character
  ): void {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 15, 26, 0.92)';
    ctx.fillRect(0, 0, width, height);

    ctx.font = 'bold 46px Impact, sans-serif';
    ctx.fillStyle = '#FACC15';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 6;
    ctx.strokeText('CHIẾN THẮNG HUYỀN THOẠI!', width / 2, height / 2 - 110);
    ctx.fillText('CHIẾN THẮNG HUYỀN THOẠI!', width / 2, height / 2 - 110);

    ctx.font = 'bold 24px Impact, sans-serif';
    ctx.fillStyle = winner.color;
    ctx.fillText(`Người chiến thắng: ${winner.name} (Đội ${winner.team === 1 ? 'Đỏ' : 'Xanh'})`, width / 2, height / 2 - 60);

    // BẢNG PHẦN THƯỞNG SAU TRẬN ĐẤU (Mục 4.5)
    if (this.lastBattleReward) {
      const rwW = 420;
      const rwH = 130;
      const rx = width / 2 - rwW / 2;
      const ry = height / 2 - 25;

      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(rx, ry, rwW, rwH, 10);
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = 'bold 15px Impact, sans-serif';
      ctx.fillStyle = '#FDE047';
      ctx.fillText('🎁 PHẦN THƯỞNG CHIẾN TRƯỜNG', width / 2, ry + 28);

      ctx.font = 'bold 18px Impact, sans-serif';
      ctx.fillStyle = '#22C55E';
      ctx.fillText(`+${this.lastBattleReward.gold.toLocaleString()} Vàng`, width / 2, ry + 60);

      if (this.lastBattleReward.bonusItems.length > 0) {
        ctx.font = '13px sans-serif';
        ctx.fillStyle = '#38BDF8';
        ctx.fillText(`Nhặt được: ${this.lastBattleReward.bonusItems.join(', ')}`, width / 2, ry + 92);
      }
    }

    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText('Nhấn phím [ R ] hoặc Click chuột để quay lại Sảnh Chờ (Lobby)', width / 2, height / 2 + 150);

    ctx.restore();
  }

  public handleClick(
    screenX: number,
    screenY: number,
    width: number = 1200
  ): 'start' | 'inventory' | 'blacksmith' | 'mute' | 'handled' | null {
    // 1. Nút Túi đồ & Tiệm rèn
    const btnStartX = width - 360;
    if (screenX >= btnStartX && screenX <= btnStartX + 155 && screenY >= 20 && screenY <= 70) {
      return 'inventory';
    }
    if (screenX >= btnStartX + 175 && screenX <= btnStartX + 330 && screenY >= 20 && screenY <= 70) {
      return 'blacksmith';
    }

    // 2. Nút Bắt đầu trận đấu
    const startBtnX = width / 2 - 170;
    if (screenX >= startBtnX && screenX <= startBtnX + 340 && screenY >= 615 && screenY <= 669) {
      return 'start';
    }

    // 3. Chọn Chế độ chơi (Mode)
    const modes: GameMode[] = ['ai_1v1', 'pvp_1v1', 'ai_2v2'];
    for (let idx = 0; idx < modes.length; idx++) {
      const my = 195 + idx * 46;
      if (screenX >= 90 && screenX <= 350 && screenY >= my - 6 && screenY <= my + 30) {
        this.config.mode = modes[idx];
        return 'handled';
      }
    }

    // 4. Chọn Độ khó AI
    const diffs: AIDifficulty[] = ['easy', 'normal', 'hard'];
    for (let idx = 0; idx < diffs.length; idx++) {
      const dy = 395 + idx * 42;
      if (screenX >= 90 && screenX <= 350 && screenY >= dy - 6 && screenY <= dy + 30) {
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

        // Đồng bộ với PlayerStore trang bị đang mặc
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
      const my = 195 + idx * 82;
      if (screenX >= 825 && screenX <= 1105 && screenY >= my && screenY <= my + 70) {
        this.config.mapId = maps[idx];
        return 'handled';
      }
    }

    return null;
  }
}
