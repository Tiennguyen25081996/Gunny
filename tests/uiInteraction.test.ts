import { describe, it, expect, beforeEach } from 'vitest';
import { LobbyUI } from '../src/ui/LobbyUI';
import { HUDRenderer } from '../src/ui/HUDRenderer';
import { InventoryUI, computeStageGlowProfile } from '../src/ui/InventoryUI';
import { BlacksmithUI } from '../src/ui/BlacksmithUI';
import { ShopUI } from '../src/ui/ShopUI';
import { PlayerStore } from '../src/systems/PlayerStore';
import { ItemSystem } from '../src/systems/ItemSystem';
import { UIAssetManager, SVG_ICONS } from '../src/ui/uiAssets';
import { SoundManager } from '../src/core/SoundManager';
import { ParticleSystem } from '../src/systems/ParticleSystem';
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

    it('nhận diện click nút Bắt đầu, Túi đồ, Tiệm rèn và Âm thanh', () => {
      expect(lobby.handleClick(600, 630, 1200)).toBe('start');
      expect(lobby.handleClick(880, 40, 1200)).toBe('inventory');
      expect(lobby.handleClick(1050, 40, 1200)).toBe('blacksmith');
      expect(lobby.handleClick(1120, 40, 1200)).toBe('blacksmith');
      expect(lobby.handleClick(120, 30, 1200)).toBe('rename');
      expect(lobby.handleClick(400, 44, 1200)).toBe('mute');
      expect(lobby.isPointInteractive(600, 630, 1200)).toBe(true);
      expect(lobby.isPointInteractive(400, 44, 1200)).toBe(true);
      expect(lobby.isPointInteractive(10, 10, 1200)).toBe(false);
    });
  });

  describe('InventoryUI & BlacksmithUI Hitboxes', () => {
    it('click đúng vào ô Vũ Khí bên phải trong InventoryUI (đã sửa lệch boxW)', () => {
      const inv = new InventoryUI();
      // px = (1200 - 960)/2 = 120, py = (700 - 580)/2 = 60
      // left column x = 140, y = 112, boxW = 390 => weapon slot sx = 140 + 390 - 64 = 466, sy = 112 + 60 = 172
      const open = inv.handleClick(480, 190);
      expect(open).toBe(true);
      expect(inv.selectedSlot).toBe('weapon');
      expect(inv.isPointInteractive(480, 190)).toBe(true);
      // Click nút đóng (X): closeX = 120 + 960 - 42 = 1038, closeY = 60 + 12 = 72
      expect(inv.handleClick(1050, 85)).toBe(false);
    });

    it('chuyển tab và kiểm tra hover trên BlacksmithUI', () => {
      const bm = new BlacksmithUI(new SoundManager());
      // Tab 2: px = 120, tx = 120 + 24 + 190 = 334, ty = 60 + 48 = 108
      expect(bm.handleClick(350, 120)).toBe(true);
      expect(bm.activeTab).toBe('socket');
      expect(bm.isPointInteractive(350, 120)).toBe(true);
      // Close button
      expect(bm.handleClick(1050, 85)).toBe(false);
    });
  });

  describe('HUDRenderer handleClickHUD', () => {
    it('nhận diện click các nút điều khiển Di chuyển và Góc trên màn hình', () => {
      // by = 700 - 96 = 604
      // Move Left: ctrlX: 110, by + 14 = 618
      const moveLeft = hud.handleClickHUD(120, 625, char);
      expect(moveLeft?.action).toBe('move_left');

      // Move Right: ctrlX + 52 = 162, by + 14 = 618
      const moveRight = hud.handleClickHUD(175, 625, char);
      expect(moveRight?.action).toBe('move_right');

      // Angle Up: ctrlX: 110, by + 50 = 654
      const angleUp = hud.handleClickHUD(120, 660, char);
      expect(angleUp?.action).toBe('angle_up');

      // Angle Down: ctrlX + 52 = 162, by + 50 = 654
      const angleDown = hud.handleClickHUD(175, 660, char);
      expect(angleDown?.action).toBe('angle_down');
    });

    it('nhận diện click nút Bắn và click chọn lực trên thanh lực', () => {
      // Shoot button: shootBtnX = 648, shootBtnY = by + 14 = 618
      const shoot = hud.handleClickHUD(680, 640, char);
      expect(shoot?.action).toBe('shoot');

      // Click thanh lực: barX = 226, barW = 410, barY = by + 34 = 638
      // Click tại 431 (chính giữa thanh lực) -> 50% lực
      const powerSet = hud.handleClickHUD(431, 650, char);
      expect(powerSet?.action).toBe('power_set');
      expect(powerSet?.powerValue).toBe(50);
    });

    it('nhận diện click đạo cụ, nút POW và PASS', () => {
      // Item grid: startX = 746, startY = 604 + 12 = 616
      // Ô đầu tiên: itemId = plus_two
      const item1 = hud.handleClickHUD(760, 625, char);
      expect(item1?.action).toBe('item');
      expect(item1?.itemId).toBe('plus_two');

      // POW: powX = 992, powY = 616, powW = 92
      const pow = hud.handleClickHUD(1020, 630, char);
      expect(pow?.action).toBe('pow');

      // PASS: passX = 992, passY = 604 + 56 = 660, passW = 92
      const pass = hud.handleClickHUD(1020, 670, char);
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

  describe('UI Asset Icon System for Equipment, Charms & Drills', () => {
    it('toàn bộ 55 SVG icons được khai báo hợp lệ', () => {
      const keys = [
        'equip_hat', 'equip_cloth', 'equip_wing', 'equip_ring', 'equip_bracelet', 'equip_necklace',
        'protection_charm', 'lucky_charm_15', 'lucky_charm_25', 'drill_1', 'drill_2',
        'enhance_stone', 'lucky_charm', 'gem_atk', 'gem_def', 'gem_stat',
        'weapon_bazooka', 'weapon_brick', 'weapon_thunder', 'weapon_fridge', 'weapon_boomerang'
      ];

      for (const k of keys) {
        expect(SVG_ICONS[k]).toBeDefined();
        expect(SVG_ICONS[k]).toContain('<svg');
        expect(SVG_ICONS[k]).toContain('</svg>');
      }
    });

    it('UIAssetManager.resolveKey chuyển đổi đúng tên key định danh', () => {
      const am = UIAssetManager.getInstance();
      expect(am.resolveKey('hat_knight')).toBe('equip_hat');
      expect(am.resolveKey('cloth_armor')).toBe('equip_cloth');
      expect(am.resolveKey('wing_demon')).toBe('equip_wing');
      expect(am.resolveKey('ring_love_1')).toBe('equip_ring');
      expect(am.resolveKey('bracelet_star_1')).toBe('equip_bracelet');
      expect(am.resolveKey('cons_enhance_stone')).toBe('enhance_stone');
      expect(am.resolveKey('cons_lucky_15')).toBe('lucky_charm_15');
      expect(am.resolveKey('cons_lucky_25')).toBe('lucky_charm_25');
      expect(am.resolveKey('cons_protect')).toBe('protection_charm');
      expect(am.resolveKey('cons_drill_1')).toBe('drill_1');
      expect(am.resolveKey('cons_drill_2')).toBe('drill_2');
    });

    it('InventoryUI và BlacksmithUI ánh xạ đúng icon trang bị và đạo cụ', () => {
      const inv = new InventoryUI();
      const bm = new BlacksmithUI(new SoundManager());

      const hatItem: any = { slot: 'hat', quality: 'rare', enhanceLevel: 6 };
      const clothItem: any = { slot: 'cloth', quality: 'epic', enhanceLevel: 8 };
      const weaponItem: any = { slot: 'weapon', weaponId: 'bazooka', quality: 'epic', enhanceLevel: 7 };
      const wingItem: any = { slot: 'wing', quality: 'legendary', enhanceLevel: 0 };
      const ringItem: any = { slot: 'ring1', quality: 'rare', enhanceLevel: 3 };
      const braceletItem: any = { slot: 'bracelet1', quality: 'rare', enhanceLevel: 3 };

      expect(inv.getEquipmentIcon(hatItem)).toBe('equip_hat');
      expect(inv.getEquipmentIcon(clothItem)).toBe('equip_cloth');
      expect(inv.getEquipmentIcon(weaponItem)).toBe('weapon_bazooka');
      expect(inv.getEquipmentIcon(wingItem)).toBe('equip_wing');
      expect(inv.getEquipmentIcon(ringItem)).toBe('equip_ring');
      expect(inv.getEquipmentIcon(braceletItem)).toBe('equip_bracelet');

      expect(bm.getEquipmentIcon(hatItem)).toBe('equip_hat');
      expect(bm.getEquipmentIcon(clothItem)).toBe('equip_cloth');
      expect(bm.getEquipmentIcon(weaponItem)).toBe('weapon_bazooka');

      expect(inv.getConsumableIcon({ id: 'c1', type: 'enhance_stone', count: 10, name: 'Đá', description: '' })).toBe('enhance_stone');
      expect(inv.getConsumableIcon({ id: 'c2', type: 'lucky_charm', rateBonus: 15, count: 5, name: 'Bùa 15%', description: '' })).toBe('lucky_charm_15');
      expect(inv.getConsumableIcon({ id: 'c3', type: 'lucky_charm', rateBonus: 25, count: 2, name: 'Bùa 25%', description: '' })).toBe('lucky_charm_25');
      expect(inv.getConsumableIcon({ id: 'c4', type: 'protection_charm', count: 5, name: 'Bùa BH', description: '' })).toBe('protection_charm');
      expect(inv.getConsumableIcon({ id: 'c5', type: 'drill', level: 1, count: 5, name: 'Khoan 1', description: '' })).toBe('drill_1');
      expect(inv.getConsumableIcon({ id: 'c6', type: 'drill', level: 2, count: 5, name: 'Khoan 2', description: '' })).toBe('drill_2');
    });
  });

  describe('SoundManager Procedural Web Audio System', () => {
    it('khởi tạo SoundManager an toàn và hỗ trợ đầy đủ các phương thức âm thanh Gunny', () => {
      const sm = new SoundManager();
      expect(sm.isMuted).toBe(false);

      // Kiểm tra bật/tắt mute
      expect(sm.toggleMute()).toBe(true);
      expect(sm.isMuted).toBe(true);
      expect(sm.toggleMute()).toBe(false);
      expect(sm.isMuted).toBe(false);

      // Kiểm tra gọi các phương thức âm thanh không ném lỗi dù không có Web Audio môi trường Node
      expect(() => {
        sm.startCharge();
        sm.updateCharge(25);
        sm.updateCharge(50);
        sm.updateCharge(100);
        sm.stopCharge();

        sm.playShoot('bazooka', false);
        sm.playShoot('brick', false);
        sm.playShoot('thunder', false);
        sm.playShoot('fridge', false);
        sm.playShoot('boomerang', false);
        sm.playShoot('bazooka', true); // POW shoot

        sm.playExplosion(40, false);
        sm.playExplosion(60, true);

        sm.playPOW();
        sm.playPOWReady();
        sm.playItemUse('plus_two');
        sm.playItemUse('heal');
        sm.playItemUse('freeze');
        sm.playItemUse('airplane');

        sm.playTurnStart(true);
        sm.playTurnStart(false);
        sm.playTimerBeep(4);
        sm.playTimerBeep(1);
        sm.playFootstep();
        sm.playAngleTick();
        sm.playHurt(false);
        sm.playHurt(true);
        sm.playCrit();
        sm.playCardFlip();
        sm.playClick();
        sm.playVictory();
        sm.playDefeat();

        sm.startLobbyMusic();
        sm.startBattleMusic();
        sm.stopMusic();
      }).not.toThrow();
    });
  });

  describe('ParticleSystem Explosion VFX', () => {
    it('sinh đầy đủ lớp hiệu ứng nổ theo vũ khí và tăng cường khi nổ POW', () => {
      const ps = new ParticleSystem();
      ps.createExplosion(500, 400, 45, { weaponId: 'bazooka', isPow: false });
      const normalCount = ps.getActiveParticleCount();
      expect(normalCount).toBeGreaterThan(30);

      ps.clear();
      ps.createExplosion(500, 400, 65, { weaponId: 'thunder', isPow: true, isCrit: true });
      const powCount = ps.getActiveParticleCount();
      expect(powCount).toBeGreaterThan(normalCount);

      ps.update(0.2);
      expect(ps.getActiveParticleCount()).toBeGreaterThan(0);
      ps.update(2.0);
      expect(ps.getActiveParticleCount()).toBe(0);
    });

    it('hỗ trợ hiệu ứng đóng băng, dịch chuyển và chống đè chữ sát thương', () => {
      const ps = new ParticleSystem();
      ps.createFreezeEffect(300, 300);
      expect(ps.getActiveParticleCount()).toBeGreaterThan(30);

      ps.createTeleportEffect(600, 350);
      expect(ps.getActiveParticleCount()).toBeGreaterThan(50);

      ps.addDamageNumber(400, 300, 'XUYÊN GIÁP!', '#F43F5E', true);
      ps.addDamageNumber(400, 300, 'CRITICAL! -420', '#FACC15', true);
      const nums = ps.getDamageNumbers();
      expect(nums.length).toBe(2);
      expect(nums[1].y).toBeLessThan(nums[0].y);
    });
  });

  describe('ShopUI, Pagination & Battle HUD Upgrades', () => {
    it('ShopUI mua vật phẩm trừ Vàng và cộng vào kho', () => {
      const store = PlayerStore.getInstance();
      const goldBefore = store.profile.gold;
      const shop = new ShopUI(new SoundManager());

      // Offer đầu tiên (shop_stone_5, giá 2200) tại px=150, py=80 => startX=174, startY=174, btn=(194, 314, 162, 34)
      const open = shop.handleClick(250, 330);
      expect(open).toBe(true);
      expect(store.profile.gold).toBe(goldBefore - 2200);
      expect(shop.feedbackMessage).toContain('Mua thành công');
      // Nút đóng shop: px + 900 - 42 = 1008, py + 12 = 92
      expect(shop.handleClick(1020, 105)).toBe(false);
    });

    it('HUDRenderer nhận diện nút Về Tâm [H] và Character hỗ trợ MuzzleFlash', () => {
      const focus = hud.handleClickHUD(1100, 140, char);
      expect(focus?.action).toBe('focus_active');
      expect(hud.isPointInteractive(1100, 140)).toBe(true);

      char.triggerMuzzleFlash();
      expect(char.muzzleFlashTimer).toBeGreaterThan(0);
    });

    it('BlacksmithUI đổi đồ nhanh trong Tab 2 và InventoryUI chuyển trang an toàn', () => {
      const bm = new BlacksmithUI(new SoundManager());
      bm.activeTab = 'socket';
      const firstEquipId = bm.selectedEquip?.id;
      // Nút ĐỔI TRANG BỊ ↻ tại px=120, contentW=912 => switchX = 120+24+912-155 = 901, switchY = 142+10 = 152
      bm.handleClick(950, 165);
      expect(bm.selectedEquip?.id).not.toBe(firstEquipId);

      const inv = new InventoryUI();
      expect(inv.gridPage).toBe(0);
      // Click trang trước khi đang ở trang 0 giữ nguyên 0
      inv.handleClick(120 + 440 + 370, 60 + 52 + 36 + 340 - 20);
      expect(inv.gridPage).toBe(0);
    });

    it('PlayerStore.setPlayerName và ItemSystem.getActivateFailureReason hoạt động chuẩn xác', () => {
      const store = PlayerStore.getInstance();
      expect(store.setPlayerName('A')).toBe(false);
      expect(store.setPlayerName('Gà Pro 2010')).toBe(true);
      expect(store.profile.name).toBe('Gà Pro 2010');

      const items = new ItemSystem();
      char.rage = 40;
      expect(items.getActivateFailureReason(char, 'pow')).toContain('100% Nộ');
      char.stamina = 30;
      expect(items.getActivateFailureReason(char, 'plus_two')).toContain('110 TL');
    });

    it('computeStageGlowProfile thay đổi hiệu ứng theo cấp bậc và loại phụ kiện đang mặc/chọn', () => {
      const commonGlow = computeStageGlowProfile({});
      expect(commonGlow.tier).toBe('common');
      expect(commonGlow.rayCount).toBe(8);
      expect(commonGlow.wingRgb).toBeNull();

      const epicAccessory: import('../src/types/game').EquipmentItem = {
        id: 'ring_epic',
        name: 'Nhẫn Sử Thi',
        slot: 'ring1',
        quality: 'epic',
        enhanceLevel: 4,
        baseStats: { atk: 40 },
        sockets: [],
        description: ''
      };
      const epicGlow = computeStageGlowProfile({ ring1: epicAccessory });
      expect(epicGlow.tier).toBe('epic');
      expect(epicGlow.rayCount).toBe(14);
      expect(epicGlow.ringCount).toBe(1);
      expect(epicGlow.ringRgb).toBe('192, 132, 252');

      const legWing: import('../src/types/game').EquipmentItem = {
        id: 'wing_leg',
        name: 'Cánh Huyền Thoại',
        slot: 'wing',
        quality: 'legendary',
        enhanceLevel: 10,
        baseStats: { agi: 60 },
        sockets: [],
        description: ''
      };
      const br1: import('../src/types/game').EquipmentItem = {
        id: 'br1',
        name: 'Vòng 1',
        slot: 'bracelet1',
        quality: 'rare',
        enhanceLevel: 2,
        baseStats: { def: 20 },
        sockets: [],
        description: ''
      };
      const br2: import('../src/types/game').EquipmentItem = { ...br1, id: 'br2', slot: 'bracelet2' };

      const legGlow = computeStageGlowProfile({ wing: legWing, bracelet1: br1, bracelet2: br2 });
      expect(legGlow.tier).toBe('legendary');
      expect(legGlow.rayCount).toBe(16);
      expect(legGlow.wingRgb).toBe('250, 204, 21');
      expect(legGlow.braceletOrbs).toBe(4);
      expect(legGlow.summaryLabel).toContain('HUYỀN THOẠI');
    });
  });
});
