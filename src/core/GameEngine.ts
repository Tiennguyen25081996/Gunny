import { GamePhase, ProjectileType } from '../types/game';
import {
  VIEWPORT_WIDTH,
  VIEWPORT_HEIGHT,
  MAP_WIDTH,
  MAP_HEIGHT
} from '../physics/constants';
import { Terrain } from '../world/Terrain';
import { MapGenerator } from '../world/MapGenerator';
import { Character } from '../entities/Character';
import { Projectile } from '../entities/Projectile';
import { Camera } from './Camera';
import { SoundManager } from './SoundManager';
import { ParticleSystem } from '../systems/ParticleSystem';
import { TurnManager } from '../systems/TurnManager';
import { ItemSystem } from '../systems/ItemSystem';
import { CombatSystem } from '../systems/CombatSystem';
import { AIController } from '../systems/AIController';
import { PlayerStore } from '../systems/PlayerStore';
import { HUDRenderer, BattleLogEntry } from '../ui/HUDRenderer';
import { LobbyUI } from '../ui/LobbyUI';
import { InventoryUI } from '../ui/InventoryUI';
import { BlacksmithUI } from '../ui/BlacksmithUI';
import { calculateLaunchVelocity } from '../physics/trajectory';
import { WEAPONS_DATA } from '../data/weapons';

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private terrain: Terrain;
  private camera: Camera;
  private soundManager: SoundManager;
  private particleSystem: ParticleSystem;
  private turnManager: TurnManager;
  private itemSystem: ItemSystem;
  private playerStore: PlayerStore;
  private hudRenderer: HUDRenderer;
  private lobbyUI: LobbyUI;
  private inventoryUI: InventoryUI;
  private blacksmithUI: BlacksmithUI;

  private characters: Character[] = [];
  private activeProjectiles: Projectile[] = [];
  private projectileQueue: { type: ProjectileType; angleOffset: number; delayMs: number }[] = [];
  private isProcessingQueue: boolean = false;

  private phase: GamePhase = 'lobby';
  private chargingPower: number = 0;
  private isCharging: boolean = false;
  private chargeDirection: 1 | -1 = 1;
  private lastTime: number = 0;
  private isRunning: boolean = false;
  private keysDown: Set<string> = new Set();
  private winner: Character | null = null;
  private battleLogs: BattleLogEntry[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const dpr = typeof window !== 'undefined' ? Math.max(1, window.devicePixelRatio || 1) : 1;
    this.canvas.width = VIEWPORT_WIDTH * dpr;
    this.canvas.height = VIEWPORT_HEIGHT * dpr;
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Cannot get 2D context');
    this.ctx = ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.terrain = new Terrain(MAP_WIDTH, MAP_HEIGHT);
    this.camera = new Camera();
    this.soundManager = new SoundManager();
    this.particleSystem = new ParticleSystem();
    this.itemSystem = new ItemSystem();
    this.playerStore = PlayerStore.getInstance();
    this.hudRenderer = new HUDRenderer();
    this.lobbyUI = new LobbyUI();
    this.inventoryUI = new InventoryUI();
    this.blacksmithUI = new BlacksmithUI(this.soundManager);
    this.turnManager = new TurnManager([]);

    this.setupEventListeners();
  }

  public addBattleLog(tag: string, text: string, color: string = '#FACC15'): void {
    this.battleLogs.push({ tag, text, color, time: Date.now() });
    if (this.battleLogs.length > 8) {
      this.battleLogs.shift();
    }
  }

  public initGame(): void {
    const cfg = this.lobbyUI.config;
    MapGenerator.generate(this.terrain, cfg.mapId);
    this.particleSystem.clear();
    this.activeProjectiles = [];
    this.projectileQueue = [];
    this.winner = null;
    this.itemSystem.resetCombo();

    // Lấy chỉ số RPG thực tế từ PlayerStore
    const playerStats = this.playerStore.calculateStats();
    const equippedWeapon = this.playerStore.profile.equipped.weapon;
    const weaponId = equippedWeapon?.weaponId ?? cfg.weaponId;
    const enhanceLevel = equippedWeapon?.enhanceLevel ?? 0;

    // Tạo các nhân vật theo chế độ chơi
    if (cfg.mode === 'ai_2v2') {
      const p1 = new Character('p1', this.playerStore.profile.name, 1, '#ef4444', 350, weaponId, this.terrain);
      p1.enhanceLevel = enhanceLevel;
      p1.stats = playerStats;
      p1.hp = playerStats.hp;
      p1.maxHp = playerStats.hp;
      p1.maxStamina = 240 + Math.floor(playerStats.agi / 30);
      p1.stamina = p1.maxStamina;

      const p2 = new Character('p2', 'Đồng Đội AI', 1, '#f97316', 550, 'thunder', this.terrain);
      p2.enhanceLevel = 5;

      const b1 = new Character('b1', 'Boss AI 1', 2, '#3b82f6', 1450, 'brick', this.terrain);
      b1.enhanceLevel = 7;

      const b2 = new Character('b2', 'Boss AI 2', 2, '#06b6d4', 1650, 'fridge', this.terrain);
      b2.enhanceLevel = 6;

      this.characters = [p1, p2, b1, b2];
    } else {
      const p1 = new Character('p1', this.playerStore.profile.name, 1, '#ef4444', 400, weaponId, this.terrain);
      p1.enhanceLevel = enhanceLevel;
      p1.stats = playerStats;
      p1.hp = playerStats.hp;
      p1.maxHp = playerStats.hp;
      p1.maxStamina = 240 + Math.floor(playerStats.agi / 30);
      p1.stamina = p1.maxStamina;

      const isBot = cfg.mode === 'ai_1v1';
      const p2 = new Character(
        isBot ? 'bot1' : 'p2',
        isBot ? 'Gunner AI' : 'Player 2',
        2,
        '#3b82f6',
        1600,
        isBot ? 'thunder' : 'boomerang',
        this.terrain
      );
      p2.enhanceLevel = isBot ? (cfg.difficulty === 'hard' ? 8 : cfg.difficulty === 'normal' ? 5 : 2) : 5;

      this.characters = [p1, p2];
    }

    this.turnManager = new TurnManager(this.characters);
    this.phase = 'aiming';
    this.camera.setTarget(this.characters[0].x, this.characters[0].y);
    this.soundManager.startBattleMusic();
    this.soundManager.playTurnStart(this.characters[0].team === 1);

    this.battleLogs = [];
    this.addBattleLog('HỆ THỐNG', 'Trận đấu bắt đầu! Chúc xạ thủ bắn bách phát bách trúng!', '#38BDF8');
    const initWind = this.turnManager.wind;
    this.addBattleLog(
      'GIÓ',
      `${initWind.speed.toFixed(1)} m/s hướng ${initWind.direction === 1 ? 'Phải' : 'Trái'}`,
      '#FACC15'
    );
  }

  private setupEventListeners(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    this.canvas.addEventListener('mousedown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = rect.width > 0 ? VIEWPORT_WIDTH / rect.width : 1;
      const scaleY = rect.height > 0 ? VIEWPORT_HEIGHT / rect.height : 1;
      const sx = (e.clientX - rect.left) * scaleX;
      const sy = (e.clientY - rect.top) * scaleY;

      // Xử lý click trong màn hình Túi Đồ
      if (this.phase === 'inventory') {
        this.soundManager.playClick();
        const stillOpen = this.inventoryUI.handleClick(sx, sy);
        if (!stillOpen) {
          this.phase = 'lobby';
          this.soundManager.startLobbyMusic();
        }
        return;
      }

      // Xử lý click trong màn hình Tiệm Rèn
      if (this.phase === 'blacksmith') {
        this.soundManager.playClick();
        const stillOpen = this.blacksmithUI.handleClick(sx, sy);
        if (!stillOpen) {
          this.phase = 'lobby';
          this.soundManager.startLobbyMusic();
        }
        return;
      }

      // Xử lý click trong Lobby
      if (this.phase === 'lobby') {
        const action = this.lobbyUI.handleClick(sx, sy, VIEWPORT_WIDTH);
        if (action === 'start') {
          this.soundManager.playClick();
          this.initGame();
        } else if (action === 'inventory') {
          this.soundManager.playClick();
          this.phase = 'inventory';
        } else if (action === 'blacksmith') {
          this.soundManager.playClick();
          this.phase = 'blacksmith';
        } else if (action === 'handled') {
          this.soundManager.playClick();
        }
        return;
      }

      // Xử lý click khi Game Over (Lật bài 4 lá & Về sảnh)
      if (this.phase === 'game_over') {
        const goAction = this.lobbyUI.handleClickGameOver(sx, sy, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
        if (goAction === 'handled') {
          this.soundManager.playCardFlip();
        } else if (goAction === 'lobby') {
          this.soundManager.playClick();
          this.phase = 'lobby';
          this.soundManager.startLobbyMusic();
        }
        return;
      }

      // Xử lý click HUD khi đang trong trận
      const cur = this.turnManager.getActiveCharacter();
      const isHumanTurn = cur && (cur.team === 1 || this.lobbyUI.config.mode === 'pvp_1v1');

      const hudResult = this.hudRenderer.handleClickHUD(sx, sy, cur);
      if (hudResult) {
        this.soundManager.playClick();
        if (hudResult.action === 'exit_lobby') {
          this.phase = 'lobby';
          this.soundManager.startLobbyMusic();
          return;
        }
        if (hudResult.action === 'mute') {
          this.soundManager.toggleMute();
          return;
        }

        if (this.phase === 'aiming' && isHumanTurn) {
          if (hudResult.action === 'item' && hudResult.itemId) {
            const ok = this.itemSystem.activateItem(cur, hudResult.itemId);
            if (ok) {
              if (hudResult.itemId === 'heal') this.soundManager.playHeal();
              else this.soundManager.playItemUse(hudResult.itemId);
            }
          } else if (hudResult.action === 'pow') {
            const success = this.itemSystem.activateItem(cur, 'pow');
            if (success) this.soundManager.playPOW();
          } else if (hudResult.action === 'pass') {
            this.turnManager.nextTurn(this.itemSystem.activeCombo, true);
            this.itemSystem.resetCombo();
            const nextCur = this.turnManager.getActiveCharacter();
            this.soundManager.playTurnStart(nextCur.team === 1);
          } else if (hudResult.action === 'move_left') {
            cur.move(-1, 0.25, this.terrain);
            this.soundManager.playFootstep();
          } else if (hudResult.action === 'move_right') {
            cur.move(1, 0.25, this.terrain);
            this.soundManager.playFootstep();
          } else if (hudResult.action === 'angle_up') {
            cur.adjustAngle(2, this.terrain);
            this.soundManager.playAngleTick();
          } else if (hudResult.action === 'angle_down') {
            cur.adjustAngle(-2, this.terrain);
            this.soundManager.playAngleTick();
          } else if (hudResult.action === 'shoot') {
            if (cur.power <= 0) cur.power = cur.lastPower ?? 50;
            this.chargingPower = cur.power;
            this.fireActiveShot();
          } else if (hudResult.action === 'power_set' && hudResult.powerValue !== undefined) {
            this.chargingPower = hudResult.powerValue;
            this.fireActiveShot();
          }
        }
        return;
      }

      // Kiểm tra click trên Minimap khi đang trong trận
      const mmW = 220;
      const mmH = 110;
      const mmX = VIEWPORT_WIDTH - mmW - 14;
      const mmY = 14;

      if (sx >= mmX && sx <= mmX + mmW && sy >= mmY && sy <= mmY + mmH) {
        const targetWorldX = ((sx - mmX) / mmW) * MAP_WIDTH;
        const targetWorldY = ((sy - mmY) / mmH) * MAP_HEIGHT;
        this.camera.setTarget(targetWorldX, targetWorldY);
        return;
      }

      this.camera.startDrag(sx, sy);
    });

    window.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      this.camera.onDrag(sx, sy);
    });

    window.addEventListener('mouseup', () => {
      this.camera.endDrag();
    });
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }

    this.keysDown.add(e.code);

    if (this.phase === 'lobby') {
      if (e.code === 'Space') {
        this.soundManager.playClick();
        this.initGame();
      } else if (e.code === 'KeyI' || e.code === 'KeyB') {
        this.soundManager.playClick();
        this.phase = 'inventory';
      } else if (e.code === 'KeyK' || e.code === 'KeyR') {
        this.soundManager.playClick();
        this.phase = 'blacksmith';
      }
      return;
    }

    if (this.phase === 'inventory' || this.phase === 'blacksmith') {
      if (e.code === 'Escape') {
        this.soundManager.playClick();
        this.phase = 'lobby';
        this.soundManager.startLobbyMusic();
      }
      return;
    }

    if (this.phase === 'game_over') {
      if (e.code === 'KeyR' || e.code === 'Space') {
        this.soundManager.playClick();
        this.phase = 'lobby';
        this.soundManager.startLobbyMusic();
      }
      return;
    }

    const cur = this.turnManager.getActiveCharacter();
    const isHumanTurn = cur.team === 1 || this.lobbyUI.config.mode === 'pvp_1v1';

    if (this.phase === 'aiming' && isHumanTurn) {
      if (e.code === 'Digit1') {
        if (this.itemSystem.activateItem(cur, 'plus_two')) {
          this.soundManager.playItemUse('plus_two');
          this.addBattleLog('ĐẠO CỤ', `${cur.name} kích hoạt Đạn +2`, '#F59E0B');
        }
      } else if (e.code === 'Digit2') {
        if (this.itemSystem.activateItem(cur, 'plus_one')) {
          this.soundManager.playItemUse('plus_one');
          this.addBattleLog('ĐẠO CỤ', `${cur.name} kích hoạt Đạn +1`, '#3B82F6');
        }
      } else if (e.code === 'Digit3') {
        if (this.itemSystem.activateItem(cur, 'three_way')) {
          this.soundManager.playItemUse('three_way');
          this.addBattleLog('ĐẠO CỤ', `${cur.name} kích hoạt 3 Tia`, '#06B6D4');
        }
      } else if (e.code === 'Digit4') {
        if (this.itemSystem.activateItem(cur, 'dmg_50')) {
          this.soundManager.playItemUse('dmg_50');
          this.addBattleLog('ĐẠO CỤ', `${cur.name} kích hoạt +50% Sát thương`, '#EF4444');
        }
      } else if (e.code === 'Digit5') {
        if (this.itemSystem.activateItem(cur, 'dmg_30')) {
          this.soundManager.playItemUse('dmg_30');
          this.addBattleLog('ĐẠO CỤ', `${cur.name} kích hoạt +30% Sát thương`, '#F59E0B');
        }
      } else if (e.code === 'Digit6') {
        if (this.itemSystem.activateItem(cur, 'dmg_10')) {
          this.soundManager.playItemUse('dmg_10');
          this.addBattleLog('ĐẠO CỤ', `${cur.name} kích hoạt +10% Sát thương`, '#10B981');
        }
      } else if (e.code === 'KeyF') {
        if (this.itemSystem.activateItem(cur, 'airplane')) {
          this.soundManager.playItemUse('airplane');
          this.addBattleLog('ĐẠO CỤ', `${cur.name} kích hoạt Máy bay giấy`, '#3B82F6');
        }
      } else if (e.code === 'KeyZ') {
        if (this.itemSystem.activateItem(cur, 'heal')) {
          this.soundManager.playHeal();
          this.addBattleLog('ĐẠO CỤ', `${cur.name} hồi 300 HP`, '#22C55E');
        }
      } else if (e.code === 'KeyX') {
        if (this.itemSystem.activateItem(cur, 'freeze')) {
          this.soundManager.playItemUse('freeze');
          this.addBattleLog('ĐẠO CỤ', `${cur.name} nạp Đạn Băng`, '#06B6D4');
        }
      } else if (e.code === 'KeyC') {
        if (this.itemSystem.activateItem(cur, 'invis')) {
          this.soundManager.playItemUse('invis');
          this.addBattleLog('ĐẠO CỤ', `${cur.name} tàng hình 3 lượt`, '#8B5CF6');
        }
      } else if (e.code === 'KeyB') {
        const success = this.itemSystem.activateItem(cur, 'pow');
        if (success) {
          this.soundManager.playPOW();
          this.addBattleLog('POW', `${cur.name} BẬT NỘ KHÍ TỐI THƯỢNG!`, '#EF4444');
        }
      } else if (e.code === 'KeyP') {
        this.addBattleLog('BỎ LƯỢT', `${cur.name} chọn bỏ qua lượt bắn`, '#94A3B8');
        this.turnManager.nextTurn(this.itemSystem.activeCombo, true);
        this.itemSystem.resetCombo();
        const nextCur = this.turnManager.getActiveCharacter();
        this.soundManager.playTurnStart(nextCur.team === 1);
      } else if (e.code === 'Space') {
        this.phase = 'charging';
        this.isCharging = true;
        this.chargingPower = 0;
        this.chargeDirection = 1;
        this.soundManager.startCharge();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);

    if (this.phase === 'charging' && e.code === 'Space' && this.isCharging) {
      this.isCharging = false;
      this.soundManager.stopCharge();
      this.fireActiveShot();
    }
  };

  private fireActiveShot(): void {
    const cur = this.turnManager.getActiveCharacter();
    const finalPower = Math.max(5, Math.min(100, Math.round(this.chargingPower)));
    cur.power = finalPower;
    cur.lastPower = finalPower;

    this.addBattleLog('BẮN', `${cur.name} khai hỏa góc ${Math.round(cur.weaponAngle)}° lực ${finalPower}`, '#FDE047');
    this.phase = 'firing';
    this.buildProjectileQueue();
    this.dispatchProjectileQueue();
  }

  private buildProjectileQueue(): void {
    const combo = this.itemSystem.activeCombo;
    this.projectileQueue = [];

    let count = 1;
    if (combo.isPlusTwo) count = 3;
    else if (combo.isPlusOne) count = 2;

    let baseType: ProjectileType = 'normal';
    if (combo.isPOW) baseType = 'pow';
    else if (combo.isAirplane) baseType = 'airplane';
    else if (combo.isFreeze) baseType = 'freeze';

    for (let i = 0; i < count; i++) {
      const delayMs = i * 240;

      if (combo.isThreeWay) {
        this.projectileQueue.push(
          { type: baseType, angleOffset: -4, delayMs },
          { type: baseType, angleOffset: 0, delayMs },
          { type: baseType, angleOffset: 4, delayMs }
        );
      } else {
        this.projectileQueue.push({ type: baseType, angleOffset: 0, delayMs });
      }
    }
  }

  private dispatchProjectileQueue(): void {
    if (this.isProcessingQueue) return;
    this.isProcessingQueue = true;

    const cur = this.turnManager.getActiveCharacter();
    const combo = this.itemSystem.activeCombo;
    const weaponDef = WEAPONS_DATA[cur.weaponId];

    let dmgMult = 1.0;
    if (combo.isPlusTwo) dmgMult *= 0.6;
    else if (combo.isPlusOne) dmgMult *= 0.8;
    if (combo.isThreeWay) dmgMult *= 0.45;
    if (combo.dmgBonusPercent > 0) dmgMult *= 1 + combo.dmgBonusPercent / 100;

    const barrel = cur.getBarrelPosition();
    const baseAngle = cur.trueAngle;
    const power = cur.power;
    const facing = cur.facing;

    const queue = [...this.projectileQueue];

    queue.forEach((item) => {
      setTimeout(() => {
        const finalAngleRad = ((baseAngle + item.angleOffset) * Math.PI) / 180;
        const vel = calculateLaunchVelocity(finalAngleRad, power, facing);

        // Tính chí mạng theo chỉ số May Mắn (LUK)
        const luk = cur.stats?.luk ?? 100;
        const critChance = Math.min(0.6, weaponDef.critChance + luk / 2500);
        const isCrit = Math.random() < critChance;

        const proj = new Projectile(
          cur.id,
          item.type,
          barrel,
          vel,
          cur.weaponId,
          dmgMult,
          isCrit
        );

        this.activeProjectiles.push(proj);
        this.soundManager.playShoot(cur.weaponId, item.type === 'pow');
      }, item.delayMs);
    });

    const totalDuration = (queue[queue.length - 1]?.delayMs ?? 0) + 150;
    setTimeout(() => {
      this.isProcessingQueue = false;
    }, totalDuration);
  }

  public start(): void {
    this.isRunning = true;
    this.lastTime = performance.now();
    if (this.phase === 'lobby') {
      this.soundManager.startLobbyMusic();
    }
    requestAnimationFrame(this.loop);
  }

  public stop(): void {
    this.isRunning = false;
    this.soundManager.stopCharge();
    this.soundManager.stopMusic();
  }

  private loop = (curTime: number): void => {
    if (!this.isRunning) return;

    const dt = Math.min(0.04, (curTime - this.lastTime) / 1000);
    this.lastTime = curTime;

    this.update(dt);
    this.render();

    requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.camera.update(dt);

    if (this.phase === 'lobby' || this.phase === 'inventory' || this.phase === 'blacksmith' || this.phase === 'game_over') {
      return;
    }

    const cur = this.turnManager.getActiveCharacter();
    const isBot = cur.id.startsWith('bot') || cur.id === 'p2' && this.lobbyUI.config.mode === 'ai_1v1';

    // 1. Giai đoạn ngắm bắn
    if (this.phase === 'aiming') {
      this.camera.setTarget(cur.x, cur.y);

      if (!isBot) {
        if (this.keysDown.has('ArrowLeft') || this.keysDown.has('KeyA')) {
          cur.move(-1, dt, this.terrain);
          this.soundManager.playFootstep();
        } else if (this.keysDown.has('ArrowRight') || this.keysDown.has('KeyD')) {
          cur.move(1, dt, this.terrain);
          this.soundManager.playFootstep();
        }

        if (this.keysDown.has('ArrowUp') || this.keysDown.has('KeyW')) {
          cur.adjustAngle(35 * dt, this.terrain);
          this.soundManager.playAngleTick();
        } else if (this.keysDown.has('ArrowDown') || this.keysDown.has('KeyS')) {
          cur.adjustAngle(-35 * dt, this.terrain);
          this.soundManager.playAngleTick();
        }

        const isTimeout = this.turnManager.updateTimer(dt, this.soundManager);
        if (isTimeout) {
          this.turnManager.nextTurn(this.itemSystem.activeCombo, true);
          this.itemSystem.resetCombo();
        }
      } else {
        this.handleAITurn(cur, dt);
      }
    }

    // 2. Giai đoạn gồng lực
    if (this.phase === 'charging' && this.isCharging) {
      this.chargingPower += this.chargeDirection * 58 * dt;
      if (this.chargingPower >= 100) {
        this.chargingPower = 100;
        this.chargeDirection = -1;
      } else if (this.chargingPower <= 0) {
        this.chargingPower = 0;
        this.chargeDirection = 1;
      }
      this.soundManager.updateCharge(this.chargingPower);
    }

    // 3. Giai đoạn đạn bay & va chạm
    if (this.phase === 'firing') {
      if (this.activeProjectiles.length > 0) {
        const leadProj = this.activeProjectiles[0];
        this.camera.setTarget(leadProj.x, leadProj.y);

        for (let i = this.activeProjectiles.length - 1; i >= 0; i--) {
          const proj = this.activeProjectiles[i];
          proj.update(
            this.turnManager.wind,
            dt,
            this.terrain,
            this.characters,
            (hitPos) => {
              this.camera.triggerShake(proj.craterRadiusX * 0.25);
              CombatSystem.handleExplosion(
                proj,
                hitPos,
                this.characters,
                this.terrain,
                this.particleSystem,
                this.soundManager
              );
            }
          );

          if (!proj.isActive) {
            this.activeProjectiles.splice(i, 1);
          }
        }
      } else if (!this.isProcessingQueue) {
        this.phase = 'resolving';
        setTimeout(() => {
          this.resolveTurn();
        }, 900);
      }
    }

    // 4. Cập nhật hạt & rơi hố
    this.particleSystem.update(dt);
    for (const char of this.characters) {
      char.updateFalling(this.terrain, dt);
    }

    // 5. Kiểm tra kết thúc trận đấu & Thưởng sau trận
    const winChar = this.turnManager.checkWinner();
    if (winChar) {
      this.winner = winChar;
      this.phase = 'game_over';
      this.soundManager.stopMusic();
      if (winChar.team === 1) {
        this.soundManager.playVictory();
      } else {
        this.soundManager.playDefeat();
      }
      this.lobbyUI.initBattleCards();

      // Thưởng sau trận vào PlayerStore
      const rewards = this.playerStore.addBattleRewards(winChar.team === 1);
      this.lobbyUI.lastBattleReward = rewards;
    }
  }

  private aiTimer: number = 0;
  private handleAITurn(bot: Character, dt: number): void {
    this.aiTimer += dt;
    if (this.aiTimer > 1.2) {
      this.aiTimer = 0;
      const shot = AIController.calculateShot(
        bot,
        this.characters,
        this.turnManager.wind,
        this.terrain,
        this.lobbyUI.config.difficulty
      );

      bot.weaponAngle = shot.angle;
      bot.updateAngles(this.terrain);
      bot.power = shot.power;
      bot.lastPower = shot.power;

      if (this.lobbyUI.config.difficulty === 'hard') {
        if (bot.rage >= 100) {
          this.itemSystem.activateItem(bot, 'pow');
          this.soundManager.playPOW();
        } else if (bot.stamina >= 80) {
          this.itemSystem.activateItem(bot, 'plus_one');
        }
      }

      this.phase = 'firing';
      this.buildProjectileQueue();
      this.dispatchProjectileQueue();
    }
  }

  private resolveTurn(): void {
    if (this.phase === 'game_over') return;

    this.turnManager.nextTurn(this.itemSystem.activeCombo, false);
    this.itemSystem.resetCombo();
    this.chargingPower = 0;
    this.phase = 'aiming';

    const cur = this.turnManager.getActiveCharacter();
    this.soundManager.playTurnStart(cur.team === 1);
    const wind = this.turnManager.wind;
    this.addBattleLog(
      'LƯỢT',
      `Tới lượt ${cur.name} | Gió: ${wind.speed.toFixed(1)} m/s (${wind.direction === 1 ? 'Phải' : 'Trái'})`,
      cur.team === 1 ? '#EF4444' : '#38BDF8'
    );
  }

  private render(): void {
    const ctx = this.ctx;
    const dpr = typeof window !== 'undefined' ? Math.max(1, window.devicePixelRatio || 1) : 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

    if (this.phase === 'lobby') {
      this.lobbyUI.renderLobby(ctx, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
      return;
    }

    if (this.phase === 'inventory') {
      this.inventoryUI.render(ctx);
      return;
    }

    if (this.phase === 'blacksmith') {
      this.blacksmithUI.render(ctx);
      return;
    }

    // Render Camera World
    ctx.save();
    const shake = this.camera.getShakeOffset();
    ctx.translate(-this.camera.x + shake.x, -this.camera.y + shake.y);

    this.renderMapBackground(ctx, this.lobbyUI.config.mapId);
    this.terrain.getContext();
    ctx.drawImage(this.terrain.getCanvas(), 0, 0);
    this.particleSystem.render(ctx);

    const cur = this.turnManager.getActiveCharacter();
    for (const c of this.characters) {
      c.render(ctx, c.id === cur.id, true);
    }

    for (const p of this.activeProjectiles) {
      p.render(ctx);
    }

    // Vẽ biển nước / vực sâu tử thần ở đáy bản đồ (Water / Abyss Hazard)
    this.renderBottomHazard(ctx, this.lobbyUI.config.mapId);

    ctx.restore();

    // Render HUD
    this.hudRenderer.render(
      ctx,
      cur,
      this.characters,
      this.turnManager.getTurnOrder(),
      this.turnManager.wind,
      this.turnManager.turnTimer,
      this.phase,
      this.chargingPower,
      this.itemSystem.activeCombo,
      this.terrain,
      this.camera,
      this.turnManager.turnBannerTimer,
      this.battleLogs
    );

    if (this.phase === 'game_over' && this.winner) {
      this.lobbyUI.renderGameOver(ctx, VIEWPORT_WIDTH, VIEWPORT_HEIGHT, this.winner);
    }
  }

  private renderMapBackground(ctx: CanvasRenderingContext2D, mapId: string): void {
    if (mapId === 'chicken_island') {
      // 1. ĐẢO GÀ: Trời xanh trong vắt, mây bồng bềnh & đảo lơ lửng phía xa
      const skyGrad = ctx.createLinearGradient(0, 0, 0, MAP_HEIGHT);
      skyGrad.addColorStop(0, '#0284c7');
      skyGrad.addColorStop(0.55, '#38bdf8');
      skyGrad.addColorStop(1, '#bae6fd');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

      // Đảo đá lơ lửng phía xa (Parallax Floating Islands)
      ctx.fillStyle = 'rgba(14, 116, 144, 0.28)';
      ctx.beginPath();
      ctx.ellipse(550, 320, 180, 50, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(1450, 280, 160, 45, 0, 0, Math.PI * 2);
      ctx.fill();

      // Mây trôi Gunny
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      this.drawCloud(ctx, 320, 150, 60);
      this.drawCloud(ctx, 1150, 180, 75);
      this.drawCloud(ctx, 1750, 140, 55);
    } else if (mapId === 'ancient_castle') {
      // 2. LÂU ĐÀI CỔ: Trời đêm Gothic tím thẫm, Trăng tròn huyền bí & tháp lâu đài
      const nightGrad = ctx.createLinearGradient(0, 0, 0, MAP_HEIGHT);
      nightGrad.addColorStop(0, '#090d16');
      nightGrad.addColorStop(0.5, '#1e1b4b');
      nightGrad.addColorStop(1, '#312e81');
      ctx.fillStyle = nightGrad;
      ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

      // Hào quang Mặt Trăng tròn
      const moonX = 1450;
      const moonY = 160;
      const moonHalo = ctx.createRadialGradient(moonX, moonY, 30, moonX, moonY, 110);
      moonHalo.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
      moonHalo.addColorStop(0.6, 'rgba(250, 204, 21, 0.15)');
      moonHalo.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = moonHalo;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 110, 0, Math.PI * 2);
      ctx.fill();

      // Mặt Trăng tròn vàng Gunny
      ctx.beginPath();
      ctx.arc(moonX, moonY, 65, 0, Math.PI * 2);
      ctx.fillStyle = '#FEF08A';
      ctx.fill();

      // Bóng tháp lâu đài Gothic phía xa (Distant Castle Spires)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.6)';
      ctx.beginPath();
      ctx.moveTo(350, MAP_HEIGHT);
      ctx.lineTo(350, 360);
      ctx.lineTo(380, 290);
      ctx.lineTo(410, 360);
      ctx.lineTo(410, MAP_HEIGHT);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(750, MAP_HEIGHT);
      ctx.lineTo(750, 380);
      ctx.lineTo(780, 310);
      ctx.lineTo(810, 380);
      ctx.lineTo(810, MAP_HEIGHT);
      ctx.fill();
    } else {
      // 3. HẺM NÚI GIÓ: Hoàng hôn sa mạc đỏ rực, Mặt trời lặn & đỉnh núi Canyon
      const sunsetGrad = ctx.createLinearGradient(0, 0, 0, MAP_HEIGHT);
      sunsetGrad.addColorStop(0, '#c2410c');
      sunsetGrad.addColorStop(0.4, '#ea580c');
      sunsetGrad.addColorStop(0.75, '#f59e0b');
      sunsetGrad.addColorStop(1, '#fef08a');
      ctx.fillStyle = sunsetGrad;
      ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

      // Mặt trời lặn đỏ cam khổng lồ
      const sunX = 850;
      const sunY = 360;
      const sunHalo = ctx.createRadialGradient(sunX, sunY, 30, sunX, sunY, 140);
      sunHalo.addColorStop(0, 'rgba(254, 240, 138, 0.6)');
      sunHalo.addColorStop(0.5, 'rgba(249, 115, 22, 0.3)');
      sunHalo.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = sunHalo;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 140, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(sunX, sunY, 80, 0, Math.PI * 2);
      ctx.fillStyle = '#FEF08A';
      ctx.fill();

      // Dãy núi sa mạc đồi thoai thoải phía xa
      ctx.fillStyle = 'rgba(120, 53, 15, 0.35)';
      ctx.beginPath();
      ctx.moveTo(0, MAP_HEIGHT);
      ctx.lineTo(0, 480);
      ctx.quadraticCurveTo(450, 380, 900, 450);
      ctx.quadraticCurveTo(1450, 390, MAP_WIDTH, 460);
      ctx.lineTo(MAP_WIDTH, MAP_HEIGHT);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    ctx.beginPath();
    ctx.arc(x - r * 0.7, y + r * 0.1, r * 0.6, 0, Math.PI * 2);
    ctx.arc(x, y, r * 0.85, 0, Math.PI * 2);
    ctx.arc(x + r * 0.8, y + r * 0.1, r * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * Biển nước / Vực sâu tử thần ở đáy bản đồ (Water Hazard Zone)
   */
  private renderBottomHazard(ctx: CanvasRenderingContext2D, mapId: string): void {
    const hazardY = MAP_HEIGHT - 55;
    const waveOffset = Math.sin(Date.now() / 250) * 8;

    if (mapId === 'chicken_island') {
      // Biển xanh sóng bọt trắng
      const oceanGrad = ctx.createLinearGradient(0, hazardY, 0, MAP_HEIGHT);
      oceanGrad.addColorStop(0, 'rgba(56, 189, 248, 0.75)');
      oceanGrad.addColorStop(0.3, '#0284c7');
      oceanGrad.addColorStop(1, '#0c4a6e');
      ctx.fillStyle = oceanGrad;

      ctx.beginPath();
      ctx.moveTo(0, MAP_HEIGHT);
      ctx.lineTo(0, hazardY + waveOffset);
      for (let x = 0; x <= MAP_WIDTH; x += 80) {
        ctx.quadraticCurveTo(x + 40, hazardY + waveOffset - 12, x + 80, hazardY + waveOffset);
      }
      ctx.lineTo(MAP_WIDTH, MAP_HEIGHT);
      ctx.closePath();
      ctx.fill();

      // Bọt sóng trắng
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else {
      // Khói sương vực sâu đen huyền bí
      const abyssGrad = ctx.createLinearGradient(0, hazardY, 0, MAP_HEIGHT);
      abyssGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
      abyssGrad.addColorStop(0.5, 'rgba(15, 23, 42, 0.85)');
      abyssGrad.addColorStop(1, '#020617');
      ctx.fillStyle = abyssGrad;
      ctx.fillRect(0, hazardY, MAP_WIDTH, 55);
    }
  }
}
