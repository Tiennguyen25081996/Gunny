import { GameMode, MapId, WeaponId, AIDifficulty } from '../types/game';
import { WEAPONS_DATA } from '../data/weapons';
import { Character } from '../entities/Character';

export interface LobbyConfig {
  mode: GameMode;
  mapId: MapId;
  weaponId: WeaponId;
  difficulty: AIDifficulty;
}

/**
 * Giao diện Lobby chọn Vũ khí, Bản đồ, Chế độ chơi và Màn hình Kết thúc trận đấu.
 */
export class LobbyUI {
  public config: LobbyConfig = {
    mode: 'ai_1v1',
    mapId: 'windy_canyon',
    weaponId: 'bazooka',
    difficulty: 'normal'
  };

  public renderLobby(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number
  ): void {
    ctx.save();

    // Nền tối hiện đại
    ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
    ctx.fillRect(0, 0, width, height);

    // Tiêu đề Game Gunny Web chuẩn Flash
    ctx.font = 'bold 44px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 6;
    ctx.strokeText('GUNNY WEB (DDTANK CLASSIC)', width / 2, 85);
    ctx.fillStyle = '#FACC15';
    ctx.fillText('GUNNY WEB (DDTANK CLASSIC)', width / 2, 85);

    ctx.font = 'bold 15px sans-serif';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 3;
    ctx.strokeText('Bản chuẩn đạn đạo, địa hình đào hố, delay chiến thuật & đạo cụ kinh điển', width / 2, 118);
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText('Bản chuẩn đạn đạo, địa hình đào hố, delay chiến thuật & đạo cụ kinh điển', width / 2, 118);

    // Cột 1: Chọn Chế độ chơi & Độ khó
    this.renderSection(ctx, 100, 160, 280, 420, '1. CHẾ ĐỘ CHƠI & ĐỘ KHÓ');
    this.renderModeOptions(ctx, 120, 205);

    // Cột 2: Chọn 5 Vũ khí kinh điển
    this.renderSection(ctx, 420, 160, 360, 420, '2. CHỌN VŨ KHÍ');
    this.renderWeaponOptions(ctx, 440, 205);

    // Cột 3: Chọn Bản đồ
    this.renderSection(ctx, 820, 160, 280, 420, '3. CHỌN BẢN ĐỒ');
    this.renderMapOptions(ctx, 840, 205);

    // Nút Bắt đầu trận đấu
    const btnW = 340;
    const btnH = 54;
    const btnX = width / 2 - btnW / 2;
    const btnY = 610;

    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#86efac';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(btnX, btnY, btnW, btnH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.fillText('VÀO TRẬN CHIẾN (SPACE)', width / 2, btnY + 34);

    ctx.restore();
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

    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = '#38bdf8';
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 16, y + 28);
  }

  private renderModeOptions(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const modes: { id: GameMode; label: string }[] = [
      { id: 'ai_1v1', label: '1 vs 1 (Đấu với AI Bot)' },
      { id: 'pvp_1v1', label: '1 vs 1 (Hai người chơi chung máy)' },
      { id: 'ai_2v2', label: '2 vs 2 (Team Đỏ vs Team Xanh)' }
    ];

    modes.forEach((m, idx) => {
      const isSelected = this.config.mode === m.id;
      this.renderRadio(ctx, x, y + idx * 46, m.label, isSelected);
    });

    // Độ khó AI
    ctx.font = 'bold 13px sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Độ khó AI Bot:', x, y + 170);

    const diffs: { id: AIDifficulty; label: string }[] = [
      { id: 'easy', label: 'Gà Con (Dễ)' },
      { id: 'normal', label: 'Trung Cấp (Vừa)' },
      { id: 'hard', label: 'Cao Thủ (Khó - Dùng Item)' }
    ];

    diffs.forEach((d, idx) => {
      const isSelected = this.config.difficulty === d.id;
      this.renderRadio(ctx, x, y + 195 + idx * 42, d.label, isSelected);
    });
  }

  private renderWeaponOptions(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const weapons = Object.values(WEAPONS_DATA);

    weapons.forEach((w, idx) => {
      const isSelected = this.config.weaponId === w.id;
      const cardY = y + idx * 68;

      ctx.fillStyle = isSelected ? 'rgba(56, 189, 248, 0.2)' : 'rgba(15, 23, 42, 0.6)';
      ctx.strokeStyle = isSelected ? '#38bdf8' : '#334155';
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.beginPath();
      ctx.roundRect(x, cardY, 320, 60, 6);
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 14px sans-serif';
      ctx.fillStyle = isSelected ? '#38bdf8' : '#f8fafc';
      ctx.textAlign = 'left';
      ctx.fillText(w.name, x + 12, cardY + 22);

      ctx.font = '11px sans-serif';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`Góc: ${w.minAngle}°-${w.maxAngle}° | Dame: ${w.baseDamage} | Đào: ${w.craterRadiusX}px`, x + 12, cardY + 40);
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
      const cardY = y + idx * 80;

      ctx.fillStyle = isSelected ? 'rgba(34, 197, 94, 0.2)' : 'rgba(15, 23, 42, 0.6)';
      ctx.strokeStyle = isSelected ? '#22c55e' : '#334155';
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.beginPath();
      ctx.roundRect(x, cardY, 240, 68, 6);
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 13px sans-serif';
      ctx.fillStyle = isSelected ? '#4ade80' : '#f8fafc';
      ctx.textAlign = 'left';
      ctx.fillText(m.name, x + 12, cardY + 26);

      ctx.font = '11px sans-serif';
      ctx.fillStyle = '#94a3b8';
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
    ctx.fillStyle = isSelected ? '#38bdf8' : '#1e293b';
    ctx.fill();
    ctx.strokeStyle = isSelected ? '#e0f2fe' : '#64748b';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = '13px sans-serif';
    ctx.fillStyle = isSelected ? '#f8fafc' : '#94a3b8';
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
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(0, 0, width, height);

    ctx.font = 'bold 46px sans-serif';
    ctx.fillStyle = '#facc15';
    ctx.textAlign = 'center';
    ctx.shadowColor = '#b45309';
    ctx.shadowBlur = 16;
    ctx.fillText('CHIẾN THẮNG HUYỀN THOẠI!', width / 2, height / 2 - 60);

    ctx.font = 'bold 26px sans-serif';
    ctx.fillStyle = winner.color;
    ctx.shadowBlur = 6;
    ctx.fillText(`Người chiến thắng: ${winner.name} (Đội ${winner.team === 1 ? 'Đỏ' : 'Xanh'})`, width / 2, height / 2);

    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('Nhấn phím [ R ] để quay lại Lobby hoặc bắt đầu ván mới', width / 2, height / 2 + 65);
    ctx.restore();
  }
}
