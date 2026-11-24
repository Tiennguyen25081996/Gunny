import { GameMode, MapId, WeaponId, AIDifficulty } from '../types/game';
import { WEAPONS_DATA } from '../data/weapons';
import { GEMS_CATALOG } from '../data/gemsData';
import { Character } from '../entities/Character';
import { PlayerStore } from '../systems/PlayerStore';
import { UIAssetManager } from './uiAssets';

export interface LobbyConfig {
  mode: GameMode;
  mapId: MapId;
  weaponId: WeaponId;
  difficulty: AIDifficulty;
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
    difficulty: 'normal'
  };

  public lastBattleReward: { gold: number; bonusItems: string[] } | null = null;
  public battleCards: PostBattleCard[] = [];
  public hasFlippedCard: boolean = false;

  constructor() {
    this.store = PlayerStore.getInstance();
    this.assetManager = UIAssetManager.getInstance();
    this.initBattleCards();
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

    // Cột 3: Chọn Bản đồ & Nhân vật
    this.renderSection(ctx, 810, 150, 310, 430, '3. BẢN ĐỒ & NHÂN VẬT');
    this.renderMapOptions(ctx, 825, 186);
    this.renderCharacterShowcase(ctx, 825, 410, 280, 155);

    // Nút Bắt đầu trận đấu - Glossy Animated Pulse Button
    const btnW = 360;
    const btnH = 56;
    const btnX = width / 2 - btnW / 2;
    const btnY = 614;

    const pulse = (Math.sin(Date.now() / 240) + 1) / 2; // 0..1
    const glowColor = `rgba(34, 197, 94, ${0.4 + 0.45 * pulse})`;

    // Hào quang tỏa ra từ nút
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 18 + 12 * pulse;

    // Viền ngoài đậm #2B180A
    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(btnX - 3, btnY - 3, btnW + 6, btnH + 6, 12);
    ctx.fill();

    // Khung kim loại vàng đồng
    const goldGrad = ctx.createLinearGradient(btnX, btnY, btnX, btnY + btnH);
    goldGrad.addColorStop(0, '#FEF08A');
    goldGrad.addColorStop(0.3, '#EAB308');
    goldGrad.addColorStop(0.7, '#CA8A04');
    goldGrad.addColorStop(1, '#78350F');
    ctx.fillStyle = goldGrad;
    ctx.beginPath();
    ctx.roundRect(btnX - 1, btnY - 1, btnW + 2, btnH + 2, 10);
    ctx.fill();

    // Lòng nút màu xanh lá bóng kính (3-stop gradient)
    const btnGrad = ctx.createLinearGradient(btnX, btnY, btnX, btnY + btnH);
    btnGrad.addColorStop(0, '#86EFAC');
    btnGrad.addColorStop(0.4, '#22C55E');
    btnGrad.addColorStop(1, '#15803D');
    ctx.fillStyle = btnGrad;
    ctx.beginPath();
    ctx.roundRect(btnX + 2, btnY + 2, btnW - 4, btnH - 4, 8);
    ctx.fill();

    // Bóng kính nửa trên (Glossy Top Highlight)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.roundRect(btnX + 2, btnY + 2, btnW - 4, (btnH - 4) / 2, [8, 8, 0, 0]);
    ctx.fill();

    ctx.shadowBlur = 0; // Tắt shadow

    // Chữ viền đen sắc nét
    ctx.font = 'bold 22px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 4;
    ctx.strokeText('VÀO TRẬN CHIẾN (SPACE)', width / 2, btnY + 36);
    ctx.fillStyle = '#FFFFFF';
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

    this.assetManager.drawIcon(ctx, 'icon_cp', x + 14, y + 28, 16, 16);
    ctx.font = 'bold 13px Impact, sans-serif';
    ctx.fillStyle = '#38BDF8';
    ctx.fillText(`Lực chiến: ${cp.toLocaleString()}`, x + 34, y + 42);

    this.assetManager.drawIcon(ctx, 'gold_coin', x + 240, y + 12, 26, 26);
    ctx.font = 'bold 15px Impact, sans-serif';
    ctx.fillStyle = '#FDE047';
    ctx.fillText(`${gold.toLocaleString()} Vàng`, x + 274, y + 32);
  }

  private renderMenuButtons(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    // 1. Nút TÚI ĐỒ (B)
    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(x - 2, y - 2, 159, 54, 10);
    ctx.fill();

    const bagGrad = ctx.createLinearGradient(x, y, x, y + 50);
    bagGrad.addColorStop(0, '#38BDF8');
    bagGrad.addColorStop(0.4, '#0284C7');
    bagGrad.addColorStop(1, '#075985');
    ctx.fillStyle = bagGrad;
    ctx.beginPath();
    ctx.roundRect(x, y, 155, 50, 8);
    ctx.fill();
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.roundRect(x, y, 155, 25, [8, 8, 0, 0]);
    ctx.fill();

    this.assetManager.drawIcon(ctx, 'icon_bag', x + 12, y + 10, 30, 30);
    ctx.font = 'bold 16px Impact, "Arial Black", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 3;
    ctx.strokeText('TÚI ĐỒ [B]', x + 50, y + 33);
    ctx.fillText('TÚI ĐỒ [B]', x + 50, y + 33);

    // 2. Nút TIỆM RÈN (R)
    const forgeX = x + 175;
    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(forgeX - 2, y - 2, 159, 54, 10);
    ctx.fill();

    const forgeGrad = ctx.createLinearGradient(forgeX, y, forgeX, y + 50);
    forgeGrad.addColorStop(0, '#F59E0B');
    forgeGrad.addColorStop(0.4, '#D97706');
    forgeGrad.addColorStop(1, '#78350F');
    ctx.fillStyle = forgeGrad;
    ctx.beginPath();
    ctx.roundRect(forgeX, y, 155, 50, 8);
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.roundRect(forgeX, y, 155, 25, [8, 8, 0, 0]);
    ctx.fill();

    this.assetManager.drawIcon(ctx, 'icon_anvil', forgeX + 12, y + 10, 30, 30);
    ctx.font = 'bold 16px Impact, "Arial Black", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 3;
    ctx.strokeText('TIỆM RÈN [R]', forgeX + 48, y + 33);
    ctx.fillText('TIỆM RÈN [R]', forgeX + 48, y + 33);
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

      // Nền thẻ vũ khí
      ctx.fillStyle = isSelected ? 'rgba(56, 189, 248, 0.22)' : 'rgba(15, 23, 42, 0.7)';
      ctx.strokeStyle = isSelected ? '#38BDF8' : '#334155';
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.beginPath();
      ctx.roundRect(x, cardY, 360, 62, 6);
      ctx.fill();
      ctx.stroke();

      // Vẽ Icon Vũ Khí SVG thủ công bóng kính
      this.assetManager.drawIcon(ctx, `weapon_${w.id}`, x + 360 - 58, cardY + 6, 50, 50);

      // Tên vũ khí
      ctx.font = 'bold 15px Impact, "Arial Black", sans-serif';
      ctx.fillStyle = isSelected ? '#38BDF8' : '#F8FAFC';
      ctx.textAlign = 'left';
      ctx.fillText(w.name, x + 12, cardY + 22);

      // Badge ĐÃ CHỌN khi được active
      if (isSelected) {
        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.roundRect(x + 220, cardY + 8, 76, 18, 4);
        ctx.fill();
        this.assetManager.drawIcon(ctx, 'icon_check', x + 223, cardY + 10, 14, 14);
        ctx.font = 'bold 10px sans-serif';
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.fillText('ĐÃ CHỌN', x + 260, cardY + 21);
      }

      ctx.font = '11px sans-serif';
      ctx.fillStyle = '#94A3B8';
      ctx.textAlign = 'left';
      ctx.fillText(`Góc: ${w.minAngle}°-${w.maxAngle}° | Dame: ${w.baseDamage} | Đào: ${w.craterRadiusX}px`, x + 12, cardY + 39);
      ctx.fillText(w.description, x + 12, cardY + 53);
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

      ctx.fillStyle = isSelected ? 'rgba(34, 197, 94, 0.25)' : 'rgba(15, 23, 42, 0.7)';
      ctx.strokeStyle = isSelected ? '#22C55E' : '#334155';
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.beginPath();
      ctx.roundRect(x, cardY, 280, 64, 6);
      ctx.fill();
      ctx.stroke();

      // Vẽ Thumbnail Bản đồ SVG thủ công
      this.assetManager.drawIcon(ctx, `map_${m.id}`, x + 280 - 64, cardY + 11, 56, 42);

      ctx.font = 'bold 13px Impact, sans-serif';
      ctx.fillStyle = isSelected ? '#4ADE80' : '#F8FAFC';
      ctx.textAlign = 'left';
      ctx.fillText(m.name, x + 10, cardY + 24);

      if (isSelected) {
        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.roundRect(x + 160, cardY + 11, 56, 16, 3);
        ctx.fill();
        this.assetManager.drawIcon(ctx, 'icon_check', x + 163, cardY + 12, 14, 14);
        ctx.font = 'bold 10.5px sans-serif';
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.fillText('CHỌN', x + 190, cardY + 23);
      }

      ctx.font = '11px sans-serif';
      ctx.fillStyle = '#94A3B8';
      ctx.textAlign = 'left';
      ctx.fillText(m.desc, x + 10, cardY + 46);
    });
  }

  /**
   * Xem trước nhân vật Chibi live holding vũ khí đã chọn + Vòng sáng cường hóa
   */
  private renderCharacterShowcase(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number
  ): void {
    ctx.fillStyle = '#090D16';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Tiêu đề khung
    ctx.font = 'bold 11px Impact, sans-serif';
    ctx.fillStyle = '#FACC15';
    ctx.textAlign = 'center';
    ctx.fillText('XEM TRƯỚC NHÂN VẬT & VŨ KHÍ', x + w / 2, y + 18);

    // Vị trí Chibi
    const cx = x + 70;
    const breath = Math.sin(Date.now() / 320) * 2;
    const cy = y + 84 + breath;

    // Vòng hào quang cường hóa quanh Chibi
    const enhanceLevel = this.store.profile.equipped.weapon?.enhanceLevel ?? 0;
    if (enhanceLevel >= 10) {
      const time = Date.now() / 350;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 12, 36, 16, time, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.8)';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (enhanceLevel >= 7) {
      ctx.beginPath();
      ctx.arc(cx, cy, 32, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Vẽ Chibi
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fillStyle = '#FED7AA';
    ctx.fill();
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Mũ Chibi đỏ
    ctx.beginPath();
    ctx.arc(cx, cy - 4, 20, Math.PI, 0, false);
    ctx.fillStyle = '#EF4444';
    ctx.fill();
    ctx.stroke();

    // Mắt to tròn Chibi
    ctx.beginPath();
    ctx.arc(cx + 5, cy, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 6, cy - 1, 1.2, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    // Vẽ Vũ khí trên tay Chibi
    this.assetManager.drawIcon(ctx, `weapon_${this.config.weaponId}`, cx + 18, cy - 20, 44, 44);

    // Thông số bên phải Chibi
    const infoX = x + 130;
    const currentWeaponDef = WEAPONS_DATA[this.config.weaponId];

    ctx.font = 'bold 14px Impact, sans-serif';
    ctx.fillStyle = '#38BDF8';
    ctx.textAlign = 'left';
    ctx.fillText(currentWeaponDef.name, infoX, y + 48);

    if (enhanceLevel > 0) {
      ctx.fillStyle = '#FACC15';
      ctx.fillText(`(+${enhanceLevel})`, infoX + 90, y + 48);
    }

    ctx.font = '11px sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(`Sát thương: ${currentWeaponDef.baseDamage}`, infoX, y + 72);
    ctx.fillText(`Góc bắn: ${currentWeaponDef.minAngle}° - ${currentWeaponDef.maxAngle}°`, infoX, y + 92);
    ctx.fillText(`Bán kính nổ: ${currentWeaponDef.craterRadiusX}px`, infoX, y + 112);

    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#22C55E';
    ctx.fillText('● Sẵn sàng xuất trận!', infoX, y + 136);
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
    if (this.battleCards.length === 0) {
      this.initBattleCards();
    }

    ctx.save();
    // Nền tối Gunny
    ctx.fillStyle = 'rgba(10, 15, 26, 0.94)';
    ctx.fillRect(0, 0, width, height);

    // Tiêu đề Chiến Thắng Cổ Điển
    ctx.font = 'bold 44px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 6;
    ctx.strokeText('CHIẾN THẮNG HUYỀN THOẠI!', width / 2, 75);
    ctx.fillStyle = '#FACC15';
    ctx.fillText('CHIẾN THẮNG HUYỀN THOẠI!', width / 2, 75);

    ctx.font = 'bold 20px Impact, sans-serif';
    ctx.fillStyle = winner.color;
    ctx.fillText(`Người chiến thắng: ${winner.name} (Đội ${winner.team === 1 ? 'Đỏ' : 'Xanh'})`, width / 2, 110);

    // Tiêu đề khu vực lật bài
    ctx.font = 'bold 16px Impact, "Arial Black", sans-serif';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 3;
    const bannerText = this.hasFlippedCard
      ? 'BẠN ĐÃ LẬT BÀI THÀNH CÔNG! HÃY XEM CÁC PHẦN THƯỞNG BÊN DƯỚI'
      : 'LẬT BÀI MAY MẮN: CHỌN 1 TRONG 4 LÁ BÀI DƯỚI ĐÂY ĐỂ NHẬN QUÀ';
    ctx.strokeText(bannerText, width / 2, 145);
    ctx.fillStyle = this.hasFlippedCard ? '#4ADE80' : '#FEF08A';
    ctx.fillText(bannerText, width / 2, 145);

    // 4 LÁ BÀI MAY MẮN (POST-BATTLE 4-CARD FLIP)
    const cardW = 145;
    const cardH = 210;
    const gap = 20;
    const totalW = 4 * cardW + 3 * gap;
    const startX = width / 2 - totalW / 2;
    const cardY = 175;

    this.battleCards.forEach((card, idx) => {
      const cx = startX + idx * (cardW + gap);

      // Viền bài ngoài #2B180A
      ctx.fillStyle = '#2B180A';
      ctx.beginPath();
      ctx.roundRect(cx - 3, cardY - 3, cardW + 6, cardH + 6, 12);
      ctx.fill();

      if (!card.isFlipped) {
        // --- MẶT ÚP CỦA LÁ BÀI (CARD BACK) ---
        // Khung kim loại vàng đồng beveled
        const cardGrad = ctx.createLinearGradient(cx, cardY, cx, cardY + cardH);
        cardGrad.addColorStop(0, '#FEF08A');
        cardGrad.addColorStop(0.3, '#EAB308');
        cardGrad.addColorStop(0.7, '#CA8A04');
        cardGrad.addColorStop(1, '#78350F');
        ctx.fillStyle = cardGrad;
        ctx.beginPath();
        ctx.roundRect(cx, cardY, cardW, cardH, 10);
        ctx.fill();

        // Lòng lá bài: Xanh hoàng gia Gunny
        const innerGrad = ctx.createLinearGradient(cx + 6, cardY + 6, cx + 6, cardY + cardH - 6);
        innerGrad.addColorStop(0, '#1E3A8A');
        innerGrad.addColorStop(0.5, '#0F172A');
        innerGrad.addColorStop(1, '#1E293B');
        ctx.fillStyle = innerGrad;
        ctx.beginPath();
        ctx.roundRect(cx + 6, cardY + 6, cardW - 12, cardH - 12, 8);
        ctx.fill();

        // Biểu tượng khiên vàng chính giữa
        this.assetManager.drawIcon(ctx, 'icon_shield', cx + cardW / 2 - 25, cardY + 45, 50, 50);

        ctx.font = 'bold 14px Impact, "Arial Black", sans-serif';
        ctx.fillStyle = '#FDE047';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#2B180A';
        ctx.lineWidth = 3;
        ctx.strokeText('GUNNY', cx + cardW / 2, cardY + 120);
        ctx.fillText('GUNNY', cx + cardW / 2, cardY + 120);
        ctx.strokeText('LUCKY', cx + cardW / 2, cardY + 138);
        ctx.fillText('LUCKY', cx + cardW / 2, cardY + 138);

        // Nhấp nháy "CLICK ĐỂ LẬT"
        const pulse = (Math.sin(Date.now() / 200) + 1) / 2;
        ctx.fillStyle = `rgba(34, 197, 94, ${0.7 + 0.3 * pulse})`;
        ctx.beginPath();
        ctx.roundRect(cx + 15, cardY + 162, cardW - 30, 26, 6);
        ctx.fill();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.font = 'bold 11px sans-serif';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText('CLICK LẬT BÀI', cx + cardW / 2, cardY + 179);
      } else {
        // --- MẶT MỞ CỦA LÁ BÀI (CARD FRONT) ---
        const isWinnerPick = card.isPicked;

        // Khung sáng rực nếu là lá bài người chơi đã chọn
        const openGrad = ctx.createLinearGradient(cx, cardY, cx, cardY + cardH);
        if (isWinnerPick) {
          openGrad.addColorStop(0, '#FEF08A');
          openGrad.addColorStop(0.4, '#FACC15');
          openGrad.addColorStop(1, '#D97706');
        } else {
          openGrad.addColorStop(0, '#CBD5E1');
          openGrad.addColorStop(0.5, '#64748B');
          openGrad.addColorStop(1, '#334155');
        }
        ctx.fillStyle = openGrad;
        ctx.beginPath();
        ctx.roundRect(cx, cardY, cardW, cardH, 10);
        ctx.fill();

        // Nền trong thẻ bài
        ctx.fillStyle = isWinnerPick ? '#0F172A' : '#18181B';
        ctx.beginPath();
        ctx.roundRect(cx + 6, cardY + 6, cardW - 12, cardH - 12, 8);
        ctx.fill();

        // Vẽ Icon SVG phần thưởng lớn
        this.assetManager.drawIcon(ctx, card.icon, cx + cardW / 2 - 27, cardY + 32, 54, 54);

        // Tên phần thưởng
        ctx.font = 'bold 14px Impact, "Arial Black", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#2B180A';
        ctx.lineWidth = 3;
        ctx.strokeText(card.title, cx + cardW / 2, cardY + 118);
        ctx.fillStyle = isWinnerPick ? '#FDE047' : '#E2E8F0';
        ctx.fillText(card.title, cx + cardW / 2, cardY + 118);

        // Huy hiệu nhận thưởng
        if (isWinnerPick) {
          ctx.fillStyle = '#22C55E';
          ctx.beginPath();
          ctx.roundRect(cx + 12, cardY + 155, cardW - 24, 28, 6);
          ctx.fill();
          ctx.strokeStyle = '#86EFAC';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.font = 'bold 11px sans-serif';
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText('BẠN NHẬN ĐƯỢC', cx + cardW / 2, cardY + 173);
        } else {
          ctx.fillStyle = '#334155';
          ctx.beginPath();
          ctx.roundRect(cx + 15, cardY + 158, cardW - 30, 24, 4);
          ctx.fill();

          ctx.font = '10px sans-serif';
          ctx.fillStyle = '#94A3B8';
          ctx.fillText('LÁ BÀI KHÁC', cx + cardW / 2, cardY + 174);
        }
      }
    });

    // Nút [ QUAY LẠI SẢNH CHỜ (R) ]
    const btnW = 340;
    const btnH = 52;
    const btnX = width / 2 - btnW / 2;
    const btnY = cardY + cardH + 35;

    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(btnX - 2, btnY - 2, btnW + 4, btnH + 4, 10);
    ctx.fill();

    const btnGrad = ctx.createLinearGradient(btnX, btnY, btnX, btnY + btnH);
    btnGrad.addColorStop(0, '#86EFAC');
    btnGrad.addColorStop(0.4, '#22C55E');
    btnGrad.addColorStop(1, '#15803D');
    ctx.fillStyle = btnGrad;
    ctx.beginPath();
    ctx.roundRect(btnX, btnY, btnW, btnH, 8);
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = 'bold 20px Impact, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 4;
    ctx.strokeText('QUAY LẠI SẢNH CHỜ (R)', width / 2, btnY + 34);
    ctx.fillText('QUAY LẠI SẢNH CHỜ (R)', width / 2, btnY + 34);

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

    // 1. Kiểm tra click vào 4 lá bài
    if (!this.hasFlippedCard) {
      for (let idx = 0; idx < this.battleCards.length; idx++) {
        const cx = startX + idx * (cardW + gap);
        if (screenX >= cx && screenX <= cx + cardW && screenY >= cardY && screenY <= cardY + cardH) {
          const card = this.battleCards[idx];
          card.isFlipped = true;
          card.isPicked = true;
          this.hasFlippedCard = true;

          // Trao phần thưởng vào PlayerStore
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

          // Tự động lật mở 3 lá bài còn lại để hiển thị
          this.battleCards.forEach((c) => (c.isFlipped = true));
          return 'handled';
        }
      }
    }

    // 2. Kiểm tra click vào nút [ QUAY LẠI SẢNH CHỜ (R) ]
    const btnW = 340;
    const btnH = 52;
    const btnX = width / 2 - btnW / 2;
    const btnY = cardY + cardH + 35;

    if (screenX >= btnX && screenX <= btnX + btnW && screenY >= btnY && screenY <= btnY + btnH) {
      return 'lobby';
    }

    // Nếu đã lật bài rồi và click ra vùng ngoài cũng quay về sảnh
    if (this.hasFlippedCard && screenY > cardY + cardH) {
      return 'lobby';
    }

    return null;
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
      const my = 186 + idx * 72;
      if (screenX >= 825 && screenX <= 1105 && screenY >= my && screenY <= my + 64) {
        this.config.mapId = maps[idx];
        return 'handled';
      }
    }

    return null;
  }
}
