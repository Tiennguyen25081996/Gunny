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
import { HUDRenderer } from '../ui/HUDRenderer';
import { LobbyUI } from '../ui/LobbyUI';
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
  private hudRenderer: HUDRenderer;
  private lobbyUI: LobbyUI;

  private characters: Character[] = [];
  private activeProjectiles: Projectile[] = [];
  private projectileQueue: { type: ProjectileType; angleOffset: number; delayMs: number }[] = [];
  private isProcessingQueue: boolean = false;

  private phase: GamePhase = 'lobby';
  private chargingPower: number = 0;
  private isCharging: boolean = false;
  private chargeDirection: 1 | -1 = 1; // 1: tăng, -1: dội ngược khi chạm 100
  private lastTime: number = 0;
  private isRunning: boolean = false;
  private keysDown: Set<string> = new Set();
  private winner: Character | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Cannot get 2D context');
    this.ctx = ctx;

    this.terrain = new Terrain(MAP_WIDTH, MAP_HEIGHT);
    this.camera = new Camera();
    this.soundManager = new SoundManager();
    this.particleSystem = new ParticleSystem();
    this.itemSystem = new ItemSystem();
    this.hudRenderer = new HUDRenderer();
    this.lobbyUI = new LobbyUI();
    this.turnManager = new TurnManager([]);

    this.setupEventListeners();
  }

  public initGame(): void {
    const cfg = this.lobbyUI.config;
    MapGenerator.generate(this.terrain, cfg.mapId);
    this.particleSystem.clear();
    this.activeProjectiles = [];
    this.projectileQueue = [];
    this.winner = null;
    this.itemSystem.resetCombo();

    // Tạo các nhân vật theo chế độ chơi
    if (cfg.mode === 'ai_2v2') {
      const p1 = new Character('p1', 'Player 1', 1, '#ef4444', 350, cfg.weaponId, this.terrain);
      const p2 = new Character('p2', 'Đồng Đội AI', 1, '#f97316', 550, 'thunder', this.terrain);
      const b1 = new Character('b1', 'Boss AI 1', 2, '#3b82f6', 1450, 'brick', this.terrain);
      const b2 = new Character('b2', 'Boss AI 2', 2, '#06b6d4', 1650, 'fridge', this.terrain);
      this.characters = [p1, p2, b1, b2];
    } else {
      const p1 = new Character('p1', 'Player 1', 1, '#ef4444', 400, cfg.weaponId, this.terrain);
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
      this.characters = [p1, p2];
    }

    this.turnManager = new TurnManager(this.characters);
    this.phase = 'aiming';
    this.camera.setTarget(this.characters[0].x, this.characters[0].y);
  }

  private setupEventListeners(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    // Kéo chuột tự do trên canvas để pan camera
    this.canvas.addEventListener('mousedown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      // Kiểm tra click trên Minimap (220 x 110 px góc trên phải)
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
        this.initGame();
      }
      return;
    }

    if (this.phase === 'game_over') {
      if (e.code === 'KeyR') {
        this.phase = 'lobby';
      }
      return;
    }

    const cur = this.turnManager.getActiveCharacter();
    const isHumanTurn = cur.team === 1 || this.lobbyUI.config.mode === 'pvp_1v1';

    if (this.phase === 'aiming' && isHumanTurn) {
      // Phím tắt Đạo cụ: 1, 2, 3, 4, 5, 6, F, Z, X, C, B
      if (e.code === 'Digit1') this.itemSystem.activateItem(cur, 'plus_two');
      else if (e.code === 'Digit2') this.itemSystem.activateItem(cur, 'plus_one');
      else if (e.code === 'Digit3') this.itemSystem.activateItem(cur, 'three_way');
      else if (e.code === 'Digit4') this.itemSystem.activateItem(cur, 'dmg_50');
      else if (e.code === 'Digit5') this.itemSystem.activateItem(cur, 'dmg_30');
      else if (e.code === 'Digit6') this.itemSystem.activateItem(cur, 'dmg_10');
      else if (e.code === 'KeyF') this.itemSystem.activateItem(cur, 'airplane');
      else if (e.code === 'KeyZ') this.itemSystem.activateItem(cur, 'heal');
      else if (e.code === 'KeyX') this.itemSystem.activateItem(cur, 'freeze');
      else if (e.code === 'KeyC') this.itemSystem.activateItem(cur, 'invis');
      else if (e.code === 'KeyB') {
        const success = this.itemSystem.activateItem(cur, 'pow');
        if (success) this.soundManager.playPOW();
      } else if (e.code === 'KeyP') {
        // Bỏ lượt (Pass)
        this.turnManager.nextTurn(this.itemSystem.activeCombo, true);
        this.itemSystem.resetCombo();
      } else if (e.code === 'Space') {
        // Bắt đầu nạp lực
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
    cur.lastPower = finalPower; // Lưu lại Last Power Marker

    this.phase = 'firing';
    this.buildProjectileQueue();
    this.dispatchProjectileQueue();
  }

  /**
   * Xây dựng hàng đợi phát bắn theo combo đạo cụ:
   * +2: 3 lần bắn, mỗi lần 60% dmg (độ trễ 240ms)
   * +1: 2 lần bắn, mỗi lần 80% dmg
   * 3 Tia: 3 viên cùng lúc góc -4°, 0°, +4°
   */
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

        const isCrit = Math.random() < weaponDef.critChance;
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
        this.soundManager.playShoot();
      }, item.delayMs);
    });

    // Sau khi bắn xong toàn bộ đạn trong queue
    const totalDuration = (queue[queue.length - 1]?.delayMs ?? 0) + 150;
    setTimeout(() => {
      this.isProcessingQueue = false;
    }, totalDuration);
  }

  public start(): void {
    this.isRunning = true;
    this.lastTime = performance.now();
    requestAnimationFrame(this.loop);
  }

  public stop(): void {
    this.isRunning = false;
    this.soundManager.stopCharge();
  }

  private loop = (curTime: number): void => {
    if (!this.isRunning) return;

    // Fixed timestep 60Hz tách biệt khỏi render loop
    const dt = Math.min(0.04, (curTime - this.lastTime) / 1000);
    this.lastTime = curTime;

    this.update(dt);
    this.render();

    requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.camera.update(dt);

    if (this.phase === 'lobby' || this.phase === 'game_over') {
      return;
    }

    const cur = this.turnManager.getActiveCharacter();
    const isBot = cur.id.startsWith('bot') || cur.id === 'p2' && this.lobbyUI.config.mode === 'ai_1v1';

    // 1. Giai đoạn ngắm bắn
    if (this.phase === 'aiming') {
      this.camera.setTarget(cur.x, cur.y);

      if (!isBot) {
        // Người chơi điều khiển di chuyển & góc
        if (this.keysDown.has('ArrowLeft') || this.keysDown.has('KeyA')) {
          cur.move(-1, dt, this.terrain);
        } else if (this.keysDown.has('ArrowRight') || this.keysDown.has('KeyD')) {
          cur.move(1, dt, this.terrain);
        }

        if (this.keysDown.has('ArrowUp') || this.keysDown.has('KeyW')) {
          cur.adjustAngle(35 * dt, this.terrain);
        } else if (this.keysDown.has('ArrowDown') || this.keysDown.has('KeyS')) {
          cur.adjustAngle(-35 * dt, this.terrain);
        }

        // Đếm ngược 20s
        const isTimeout = this.turnManager.updateTimer(dt, this.soundManager);
        if (isTimeout) {
          this.turnManager.nextTurn(this.itemSystem.activeCombo, true);
          this.itemSystem.resetCombo();
        }
      } else {
        // AI Bot tự động ngắm và bắn
        this.handleAITurn(cur, dt);
      }
    }

    // 2. Giai đoạn gồng lực (Spacebar): Tăng lên 100 rồi dội ngược về 0 chuẩn Gunny
    if (this.phase === 'charging' && this.isCharging) {
      this.chargingPower += this.chargeDirection * 58 * dt;
      if (this.chargingPower >= 100) {
        this.chargingPower = 100;
        this.chargeDirection = -1; // Dội ngược lại
      } else if (this.chargingPower <= 0) {
        this.chargingPower = 0;
        this.chargeDirection = 1;
      }
    }

    // 3. Giai đoạn đạn bay & va chạm
    if (this.phase === 'firing') {
      if (this.activeProjectiles.length > 0) {
        // Camera theo dõi viên đạn đầu tiên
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
        // Toàn bộ đạn đã nổ xong, chuyển sang bước giải quyết lượt
        this.phase = 'resolving';
        setTimeout(() => {
          this.resolveTurn();
        }, 900);
      }
    }

    // 4. Cập nhật vật lý hạt và rơi tự do của nhân vật
    this.particleSystem.update(dt);
    for (const char of this.characters) {
      char.updateFalling(this.terrain, dt);
    }

    // 5. Kiểm tra kết thúc trận đấu
    const winChar = this.turnManager.checkWinner();
    if (winChar) {
      this.winner = winChar;
      this.phase = 'game_over';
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

      // Bot Cao Thủ biết kích hoạt POW hoặc +1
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
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

    if (this.phase === 'lobby') {
      this.lobbyUI.renderLobby(ctx, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
      return;
    }

    // Bắt đầu Render Camera không gian World
    ctx.save();
    const shake = this.camera.getShakeOffset();
    ctx.translate(-this.camera.x + shake.x, -this.camera.y + shake.y);

    // 1. Nền trời Parallax
    this.renderSky(ctx);

    // 2. Địa hình phá hủy (Terrain)
    this.terrain.getContext(); // Đảm bảo terrain sẵn sàng
    ctx.drawImage(this.terrain.getCanvas(), 0, 0);

    // 3. Hiệu ứng hạt nổ & bụi đất
    this.particleSystem.render(ctx);

    // 4. Vẽ các nhân vật
    const cur = this.turnManager.getActiveCharacter();
    for (const c of this.characters) {
      c.render(ctx, c.id === cur.id, true);
    }

    // 5. Vẽ các viên đạn đang bay
    for (const p of this.activeProjectiles) {
      p.render(ctx);
    }

    ctx.restore();
    // Kết thúc Render Camera

    // 6. Vẽ toàn bộ HUD phía trên cùng (Screen Space)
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
      this.camera
    );

    // 7. Màn hình chiến thắng khi kết thúc
    if (this.phase === 'game_over' && this.winner) {
      this.lobbyUI.renderGameOver(ctx, VIEWPORT_WIDTH, VIEWPORT_HEIGHT, this.winner);
    }
  }

  private renderSky(ctx: CanvasRenderingContext2D): void {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, MAP_HEIGHT);
    skyGrad.addColorStop(0, '#0284c7');
    skyGrad.addColorStop(0.65, '#38bdf8');
    skyGrad.addColorStop(1, '#bae6fd');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

    // Mây trôi Gunny
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.beginPath();
    ctx.arc(350, 160, 50, 0, Math.PI * 2);
    ctx.arc(410, 145, 68, 0, Math.PI * 2);
    ctx.arc(470, 160, 48, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(1250, 180, 55, 0, Math.PI * 2);
    ctx.arc(1320, 165, 75, 0, Math.PI * 2);
    ctx.arc(1390, 180, 52, 0, Math.PI * 2);
    ctx.fill();
  }
}
