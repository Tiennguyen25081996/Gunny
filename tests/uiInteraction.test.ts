import { describe, it, expect, beforeEach } from 'vitest';
import { LobbyUI } from '../src/ui/LobbyUI';
import { HUDRenderer } from '../src/ui/HUDRenderer';
import { Character } from '../src/entities/Character';
import { Terrain } from '../src/world/Terrain';

describe('UI Interaction & Click Handlers', () => {
  let lobby: LobbyUI;
  let hud: HUDRenderer;
  let char: Character;

  beforeEach(() => {
    lobby = new LobbyUI();
    hud = new HUDRenderer();
    const terrain = new Terrain(2000, 1000);
    char = new Character('p1', 'Player', 1, '#ef4444', 300, 'bazooka', terrain);
  });

  describe('LobbyUI handleClick', () => {
    it('chuyển đổi Chế độ chơi khi click', () => {
      // Click chế độ pvp_1v1 (y = 195 + 46 = 241)
      const res = lobby.handleClick(150, 241, 1200);
      expect(res).toBe('handled');
      expect(lobby.config.mode).toBe('pvp_1v1');

      // Click chế độ ai_2v2 (y = 195 + 92 = 287)
      lobby.handleClick(150, 287, 1200);
      expect(lobby.config.mode).toBe('ai_2v2');
    });

    it('chuyển đổi Độ khó AI khi click', () => {
      // Click độ khó hard (y = 395 + 84 = 479)
      const res = lobby.handleClick(150, 479, 1200);
      expect(res).toBe('handled');
      expect(lobby.config.difficulty).toBe('hard');
    });

    it('chuyển đổi Vũ khí và cập nhật trang bị khi click', () => {
      // Click Lu Gạch (y = 195)
      const res = lobby.handleClick(450, 205, 1200);
      expect(res).toBe('handled');
      expect(lobby.config.weaponId).toBe('brick');

      // Click Boomerang (y = 195 + 280 = 475)
      lobby.handleClick(450, 485, 1200);
      expect(lobby.config.weaponId).toBe('boomerang');
    });

    it('chuyển đổi Bản đồ khi click', () => {
      // Click Đảo Gà (y = 195)
      const res = lobby.handleClick(850, 210, 1200);
      expect(res).toBe('handled');
      expect(lobby.config.mapId).toBe('chicken_island');

      // Click Lâu Đài Cổ (y = 195 + 82 = 277)
      lobby.handleClick(850, 290, 1200);
      expect(lobby.config.mapId).toBe('ancient_castle');
    });

    it('nhận diện click nút Bắt đầu, Túi đồ và Tiệm rèn', () => {
      expect(lobby.handleClick(600, 630, 1200)).toBe('start');
      expect(lobby.handleClick(880, 40, 1200)).toBe('inventory');
      expect(lobby.handleClick(1050, 40, 1200)).toBe('blacksmith');
    });
  });

  describe('HUDRenderer handleClickHUD', () => {
    it('nhận diện click các nút điều khiển Di chuyển và Góc trên màn hình', () => {
      // by = 700 - 96 = 604
      // Move Left: ctrlX: 135, by + 14 = 618
      const moveLeft = hud.handleClickHUD(145, 625, char);
      expect(moveLeft?.action).toBe('move_left');

      // Move Right: ctrlX + 44 = 179, by + 14 = 618
      const moveRight = hud.handleClickHUD(185, 625, char);
      expect(moveRight?.action).toBe('move_right');

      // Angle Up: ctrlX: 135, by + 50 = 654
      const angleUp = hud.handleClickHUD(145, 660, char);
      expect(angleUp?.action).toBe('angle_up');

      // Angle Down: ctrlX + 44 = 179, by + 50 = 654
      const angleDown = hud.handleClickHUD(185, 660, char);
      expect(angleDown?.action).toBe('angle_down');
    });

    it('nhận diện click nút Bắn và click chọn lực trên thanh lực', () => {
      // Shoot button: shootBtnX = 600 + 210 = 810, by + 26 = 630
      const shoot = hud.handleClickHUD(820, 640, char);
      expect(shoot?.action).toBe('shoot');

      // Click thanh lực: barX = 400, barW = 400, barY = by + 40 = 644
      // Click tại 600 (chính giữa thanh lực) -> 50% lực
      const powerSet = hud.handleClickHUD(600, 650, char);
      expect(powerSet?.action).toBe('power_set');
      expect(powerSet?.powerValue).toBe(50);
    });

    it('nhận diện click đạo cụ, nút POW và PASS', () => {
      // Item grid: startX = 1200 - 460 = 740, startY = 604 + 12 = 616
      // Ô đầu tiên: itemId = plus_two
      const item1 = hud.handleClickHUD(750, 625, char);
      expect(item1?.action).toBe('item');
      expect(item1?.itemId).toBe('plus_two');

      // POW: powX = 740 + 5 * 44 + 4 = 964, powY = 616, powW = 48
      const pow = hud.handleClickHUD(980, 630, char);
      expect(pow?.action).toBe('pow');

      // PASS: passX = 964, passY = 616 + 54 = 670
      const pass = hud.handleClickHUD(980, 680, char);
      expect(pass?.action).toBe('pass');
    });

    it('nhận diện nút Thoát về sảnh và Bật/Tắt âm thanh', () => {
      // Exit: x: 16, y: 72, w: 96, h: 26
      const exit = hud.handleClickHUD(40, 80, char);
      expect(exit?.action).toBe('exit_lobby');

      // Mute: muteX = 1200 - 220 - 110 = 870, y: 72
      const mute = hud.handleClickHUD(890, 80, char);
      expect(mute?.action).toBe('mute');
    });
  });

  describe('Post-Battle 4-Card Flip System', () => {
    it('khởi tạo 4 lá bài may mắn chưa lật', () => {
      lobby.initBattleCards();
      expect(lobby.battleCards.length).toBe(4);
      expect(lobby.hasFlippedCard).toBe(false);
      expect(lobby.battleCards.every((c) => !c.isFlipped)).toBe(true);
    });

    it('lật lá bài khi click và tự động mở các lá còn lại', () => {
      lobby.initBattleCards();
      // startX = 600 - 320 = 280. Lá đầu tiên tại x: 280, y: 175, w: 145, h: 210
      const flipRes = lobby.handleClickGameOver(300, 200, 1200, 700);
      expect(flipRes).toBe('handled');
      expect(lobby.hasFlippedCard).toBe(true);
      expect(lobby.battleCards[0].isPicked).toBe(true);
      // Toàn bộ 4 lá bài đã được mở
      expect(lobby.battleCards.every((c) => c.isFlipped)).toBe(true);
    });

    it('nhận diện click nút Quay Lại Sảnh Chờ', () => {
      lobby.initBattleCards();
      // btnY = 175 + 210 + 35 = 420, btnX = 600 - 170 = 430
      const lobbyRes = lobby.handleClickGameOver(600, 440, 1200, 700);
      expect(lobbyRes).toBe('lobby');
    });
  });
});
