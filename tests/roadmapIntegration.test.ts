import { describe, it, expect, beforeEach } from 'vitest';
import { computeTrajectoryPreview } from '../src/physics/trajectory';
import { Character } from '../src/entities/Character';
import { Terrain } from '../src/world/Terrain';
import { AIController } from '../src/systems/AIController';
import { PlayerStore } from '../src/systems/PlayerStore';
import { SoundManager } from '../src/core/SoundManager';
import { SettingsUI } from '../src/ui/SettingsUI';
import { LobbyUI } from '../src/ui/LobbyUI';
import { InventoryUI } from '../src/ui/InventoryUI';
import { CombatSystem } from '../src/systems/CombatSystem';
import { ParticleSystem } from '../src/systems/ParticleSystem';
import { Projectile } from '../src/entities/Projectile';
import { SeededRNG } from '../src/physics/rng';

describe('Roadmap Upgrades Integration (P0 / P1 / P2)', () => {
  let terrain: Terrain;

  beforeEach(() => {
    terrain = new Terrain(2000, 1000);
  });

  it('P0.1: computeTrajectoryPreview dừng đúng khi gặp terrain hoặc mục tiêu', () => {
    const shooter = { id: 'p1', team: 1 as const, x: 300, y: 600 };
    const enemy = { id: 'b1', team: 2 as const, x: 750, y: 500, radius: 22, isAlive: true };

    // Terrain ở y >= 700
    const isSolid = (_x: number, y: number) => y >= 700;
    const terrainStop = computeTrajectoryPreview(
      { x: 320, y: 580 },
      shooter,
      (45 * Math.PI) / 180,
      55,
      1,
      { speed: 0, direction: 1 },
      1.0,
      52,
      isSolid,
      [enemy]
    );
    expect(terrainStop.points.length).toBeGreaterThan(3);
    expect(terrainStop.landingPoint.y).toBeGreaterThanOrEqual(698);
    expect(terrainStop.flightTimeSec).toBeGreaterThan(0);

    // Trường hợp bắn trúng trực tiếp vào tâm enemy gần
    const directEnemy = { id: 'b2', team: 2 as const, x: 380, y: 550, radius: 28, isAlive: true };
    const hitRes = computeTrajectoryPreview(
      { x: 330, y: 580 },
      shooter,
      (35 * Math.PI) / 180,
      30,
      1,
      { speed: 0, direction: 1 },
      1.0,
      52,
      () => false,
      [directEnemy]
    );
    expect(hitRes.hitCharacterId).toBe('b2');
    expect(hitRes.status).toBe('hit');
  });

  it('P0.2: Character hỗ trợ recoil, knockback trong biên và phát hiện mép vực', () => {
    const ch = new Character('p1', 'Hero', 1, '#ef4444', 300, 'bazooka', terrain);
    ch.triggerMuzzleFlash();
    expect(ch.muzzleFlashTimer).toBeGreaterThan(0);
    expect(ch.recoilTimer).toBeGreaterThan(0);

    ch.applyKnockback(280, 15, terrain);
    expect(ch.x).toBe(315);

    // Ở terrain headless mặc định (toàn vực sâu), isNearPitEdge luôn true khi isGrounded
    expect(ch.isNearPitEdge(terrain)).toBe(true);
  });

  it('P1.4: AIController tránh mục tiêu sát đồng đội và đề xuất item chiến thuật', () => {
    const bot = new Character('b1', 'Boss', 2, '#3b82f6', 1400, 'bazooka', terrain);
    const ally = new Character('b2', 'Ally', 2, '#06b6d4', 520, 'fridge', terrain);
    const enemyNearAlly = new Character('p1', 'P1', 1, '#ef4444', 530, 'bazooka', terrain);
    const enemySafe = new Character('p2', 'P2', 1, '#f97316', 900, 'thunder', terrain);

    bot.hp = 300;
    bot.maxHp = 1000;
    bot.rage = 100;

    const decision = AIController.calculateShot(
      bot,
      [bot, ally, enemyNearAlly, enemySafe],
      { speed: 1.5, direction: 1 },
      terrain,
      'hard'
    );
    expect(decision.power).toBeGreaterThanOrEqual(10);
    expect(decision.power).toBeLessThanOrEqual(100);
    expect(decision.recommendedItems).toContain('heal');
    expect(decision.recommendedItems).toContain('pow');
  });

  it('P1.5: LobbyUI cấu hình chế độ PVP 1v1 và xoay vũ khí Player 2', () => {
    const lobby = new LobbyUI();
    lobby.handleClick(150, 241, 1200); // pvp_1v1
    expect(lobby.config.mode).toBe('pvp_1v1');
    const prevWp = lobby.config.pvpOpponentWeapon;
    // Nút đổi vũ khí P2 tại x: 948..1084, y: 534..560
    lobby.handleClick(1000, 545, 1200);
    expect(lobby.config.pvpOpponentWeapon).not.toBe(prevWp);
  });

  it('P1.6 & P1.7: Migration profile cũ, Quest/Achievement và SettingsUI hoạt động chuẩn xác', () => {
    const store = PlayerStore.getInstance();
    store.profile = store.createStarterProfile();

    // Test migration từ v1 không có settings/quests/achievements
    const migrated = store.migrateProfile({
      name: 'OldGunner',
      level: 10,
      gold: 5000,
      equipped: {},
      inventoryEquipment: [],
      inventoryGems: [],
      inventoryConsumables: []
    });
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.settings?.trajectoryPreview).toBe(true);
    expect(migrated.quests?.length).toBe(3);

    // Test Quest & Achievement
    for (let i = 0; i < 5; i++) store.recordBattleHit(250, i === 0);
    const ach = store.getAchievements();
    expect(ach.totalHits).toBe(5);
    expect(ach.maxCritDamage).toBe(250);

    const goldBefore = store.profile.gold;
    const claim = store.claimQuestReward('hit_5');
    expect(claim.success).toBe(true);
    expect(store.profile.gold).toBe(goldBefore + 800);

    // Test SettingsUI & SoundManager volumes
    const sm = new SoundManager();
    const settingsUI = new SettingsUI(sm);
    // Slider master tại px=160, py=80, cx=184, cy=164, barX=204, barW=340, sy=222, barY=228..254
    settingsUI.handleClick(374, 240);
    expect(sm.masterVolume).toBeCloseTo(0.5, 1);

    expect(() => {
      sm.setBgmVolume(0.4);
      sm.setSfxVolume(0.8);
      sm.playTerrainImpact('dirt');
      sm.playTerrainImpact('stone');
      sm.playTerrainImpact('ice');
    }).not.toThrow();

    // Reset profile cần 2 lần click xác nhận: defBtnY = cy + ch - 62 = 164 + 434 - 62 = 536
    const defBtnY = 164 + 434 - 62;
    settingsUI.handleClick(184 + 220, defBtnY + 10);
    expect(settingsUI.confirmResetArmed).toBe(true);
    settingsUI.handleClick(184 + 220, defBtnY + 10);
    expect(settingsUI.confirmResetArmed).toBe(false);
    expect(store.profile.gold).toBe(25000);
  });

  it('G1.2, G1.4, G2.1 & G6.1: Airplane clamp biên, Boss shield, Lock/Filter kho đồ và SeededRNG tất định', () => {
    // SeededRNG tất định
    const rngA = new SeededRNG(424242);
    const rngB = new SeededRNG(424242);
    expect([rngA.next(), rngA.next(), rngA.next()]).toEqual([rngB.next(), rngB.next(), rngB.next()]);

    // Airplane teleport vượt biên phải vẫn bị kẹp trong terrain
    const p1 = new Character('p1', 'Flyer', 1, '#ef4444', 500, 'bazooka', terrain);
    const planeProj = new Projectile('p1', 'airplane', { x: 500, y: 500 }, { x: 100, y: -100 }, 'bazooka', 1.0, false);
    CombatSystem.handleExplosion(
      planeProj,
      { x: 2500, y: 400 },
      [p1],
      terrain,
      new ParticleSystem(),
      new SoundManager()
    );
    expect(p1.x).toBeLessThanOrEqual(terrain.width - p1.radius - 8);

    // Boss ở < 50% HP chịu ít sát thương hơn Boss > 50% HP
    const bossFull = new Character('b1', 'Boss', 2, '#2563eb', 1000, 'brick', terrain);
    bossFull.isBoss = true;
    bossFull.maxHp = 2000;
    bossFull.hp = 1900;

    const bossLow = new Character('b2', 'BossLow', 2, '#2563eb', 1000, 'brick', terrain);
    bossLow.isBoss = true;
    bossLow.maxHp = 2000;
    bossLow.hp = 800;

    const shot1 = new Projectile('p1', 'normal', { x: 1000, y: 500 }, { x: 0, y: 0 }, 'bazooka', 1.0, false);
    const shot2 = new Projectile('p1', 'normal', { x: 1000, y: 500 }, { x: 0, y: 0 }, 'bazooka', 1.0, false);
    CombatSystem.handleExplosion(shot1, { x: bossFull.x, y: bossFull.y }, [p1, bossFull], terrain, new ParticleSystem(), new SoundManager());
    CombatSystem.handleExplosion(shot2, { x: bossLow.x, y: bossLow.y }, [p1, bossLow], terrain, new ParticleSystem(), new SoundManager());
    const dmgFull = 1900 - bossFull.hp;
    const dmgLow = 800 - bossLow.hp;
    expect(dmgLow).toBeLessThan(dmgFull);

    // LobbyUI chọn pve_boss
    const lobby = new LobbyUI();
    lobby.handleClick(150, 340, 1200);
    expect(lobby.config.mode).toBe('pve_boss');

    // InventoryUI filter & PlayerStore lock
    const store = PlayerStore.getInstance();
    store.profile = store.createStarterProfile();
    const inv = new InventoryUI();
    const firstId = store.profile.inventoryEquipment[0].id;
    expect(store.toggleItemLock(firstId)).toBe(true);
    // Click nút filter Giáp (index 2 tại fx = 560 + 14 + 2*56 = 686, pgY = 60 + 52 + 36 + 340 - 28 = 460)
    inv.handleClick(690, 470);
    expect(inv.equipFilter).toBe('armor');

    // Boss & Minion Phó Bản đặt ở x = 1360 và x = 1660 tính shot hợp lệ với AIController
    const minion = new Character('minion1', 'Gà Con', 2, '#06b6d4', 1360, 'boomerang', terrain);
    const boss = new Character('boss_king', 'Vua Gà', 2, '#2563eb', 1660, 'brick', terrain);
    boss.isBoss = true;
    const bossShot = AIController.calculateShot(boss, [p1, minion, boss], { speed: 1, direction: 1 }, terrain, 'normal');
    expect(bossShot.power).toBeGreaterThanOrEqual(10);
    expect(bossShot.power).toBeLessThanOrEqual(100);
  });
});
