import { GamePhase } from '../types/game';
import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../physics/constants';
import { Terrain } from '../terrain/Terrain';
import { Player } from '../entities/Player';
import { Projectile } from '../entities/Projectile';
import { WEAPONS } from '../entities/Weapon';
import { calculateLaunchVelocity } from '../physics/trajectory';
import { checkCircleCircleCollision, distance, isOutOfBounds } from '../physics/collision';
import { ParticleSystem } from '../systems/ParticleSystem';
import { TurnManager } from '../systems/TurnManager';
import { InputManager } from '../systems/InputManager';
import { HUD } from '../ui/HUD';

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private terrain: Terrain;
  private players: Player[] = [];
  private activeProjectile: Projectile | null = null;
  private particleSystem: ParticleSystem;
  private turnManager: TurnManager;
  private inputManager: InputManager;
  private hud: HUD;

  private phase: GamePhase = 'aiming';
  private chargingPower: number = 0;
  private isSpaceHeld: boolean = false;
  private lastTime: number = 0;
  private isRunning: boolean = false;
  private winner: Player | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Failed to get 2D context from canvas');
    }
    this.ctx = context;

    this.terrain = new Terrain(CANVAS_WIDTH, CANVAS_HEIGHT);
    this.particleSystem = new ParticleSystem();
    this.hud = new HUD();

    // Khởi tạo 2 người chơi đại diện 2 phe
    const p1 = new Player('p1', 'Gunner Đỏ', 1, '#ef4444', 200, this.terrain);
    const p2 = new Player('p2', 'Gunner Xanh', 2, '#3b82f6', 1000, this.terrain);
    this.players = [p1, p2];

    this.turnManager = new TurnManager(this.players);
    this.inputManager = new InputManager();

    this.setupInputHandlers();
  }

  private setupInputHandlers(): void {
    this.inputManager.onSpaceDown = () => {
      if (this.phase === 'aiming' && !this.winner) {
        this.phase = 'charging';
        this.isSpaceHeld = true;
        this.chargingPower = 0;
      }
    };

    this.inputManager.onSpaceUp = () => {
      if (this.phase === 'charging' && this.isSpaceHeld) {
        this.isSpaceHeld = false;
        this.fireProjectile();
      }
    };

    this.inputManager.onSkipTurn = () => {
      if ((this.phase === 'aiming' || this.phase === 'charging') && !this.winner) {
        this.isSpaceHeld = false;
        this.chargingPower = 0;
        this.turnManager.nextTurn(300); // Bỏ lượt tốn 300 delay
        this.phase = 'aiming';
      }
    };

    this.inputManager.onRestart = () => {
      if (this.phase === 'game_over') {
        this.restartGame();
      }
    };
  }

  private fireProjectile(): void {
    const activePlayer = this.turnManager.getCurrentPlayer();
    const finalPower = Math.max(10, Math.min(100, this.chargingPower));
    activePlayer.setPower(finalPower);

    const barrelPos = activePlayer.getBarrelPosition();
    const vel = calculateLaunchVelocity(activePlayer.angle, finalPower, activePlayer.facing);

    // Mặc định bắn Pháo Thần Công
    const weapon = WEAPONS.cannon;

    this.activeProjectile = new Projectile(
      activePlayer.id,
      barrelPos,
      vel,
      weapon.projectileRadius,
      weapon.craterRadius,
      weapon.damage,
      weapon.projectileColor
    );

    this.phase = 'projectile_flying';
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  public start(): void {
    this.isRunning = true;
    this.lastTime = performance.now();
    requestAnimationFrame(this.gameLoop);
  }

  public stop(): void {
    this.isRunning = false;
    this.inputManager.cleanup();
  }

  private gameLoop = (currentTime: number): void => {
    if (!this.isRunning) return;

    const dt = Math.min(0.05, (currentTime - this.lastTime) / 1000);
    this.lastTime = currentTime;

    this.update(dt);
    this.render();

    requestAnimationFrame(this.gameLoop);
  };

  private update(dt: number): void {
    const activePlayer = this.turnManager.getCurrentPlayer();

    // 1. Xử lý di chuyển & chỉnh góc khi đang ngắm
    if (this.phase === 'aiming') {
      if (this.inputManager.isKeyDown('ArrowLeft')) {
        activePlayer.move(-1, dt, this.terrain);
      } else if (this.inputManager.isKeyDown('ArrowRight')) {
        activePlayer.move(1, dt, this.terrain);
      }

      if (this.inputManager.isKeyDown('ArrowUp')) {
        activePlayer.adjustAngle(40 * dt);
      } else if (this.inputManager.isKeyDown('ArrowDown')) {
        activePlayer.adjustAngle(-40 * dt);
      }

      // Đếm ngược thời gian lượt
      const isTimeOut = this.turnManager.updateTimer(dt);
      if (isTimeOut) {
        this.turnManager.nextTurn(400);
      }
    }

    // 2. Tăng lực khi đang giữ phím Space
    if (this.phase === 'charging' && this.isSpaceHeld) {
      this.chargingPower += 55 * dt;
      if (this.chargingPower >= 100) {
        this.chargingPower = 100;
        this.isSpaceHeld = false;
        this.fireProjectile();
      }
    }

    // 3. Cập nhật vị trí đạn bay & va chạm
    if (this.phase === 'projectile_flying' && this.activeProjectile) {
      const proj = this.activeProjectile;
      proj.update(this.turnManager.wind, dt);

      // Kiểm tra đạn bay khỏi màn hình
      if (isOutOfBounds(proj.x, proj.y, CANVAS_WIDTH, CANVAS_HEIGHT)) {
        this.handleProjectileExplosion(proj.x, proj.y, false);
      } else {
        // Kiểm tra va chạm với địa hình (đất)
        const hitTerrain = this.terrain.isSolid(proj.x, proj.y);

        // Kiểm tra va chạm với người chơi
        let hitPlayer: Player | null = null;
        for (const player of this.players) {
          if (!player.isAlive) continue;
          if (
            checkCircleCircleCollision(
              { x: proj.x, y: proj.y },
              proj.radius,
              { x: player.x, y: player.y },
              player.radius
            )
          ) {
            hitPlayer = player;
            break;
          }
        }

        if (hitTerrain || hitPlayer) {
          this.handleProjectileExplosion(proj.x, proj.y, true);
        }
      }
    }

    // 4. Cập nhật hiệu ứng hạt nổ & bụi đất
    this.particleSystem.update(dt);

    // 5. Cập nhật trạng thái rơi tự do của nhân vật nếu đất dưới chân bị đào hố
    for (const player of this.players) {
      player.updateFalling(this.terrain, dt);
    }

    // 6. Kiểm tra điều kiện thắng trận
    const winner = this.turnManager.checkWinner();
    if (winner && this.phase !== 'game_over') {
      this.winner = winner;
      this.phase = 'game_over';
    }
  }

  private handleProjectileExplosion(x: number, y: number, hasImpact: boolean): void {
    if (!this.activeProjectile) return;

    const proj = this.activeProjectile;
    proj.isActive = false;

    if (hasImpact) {
      // 1. Đào hố trên địa hình
      this.terrain.carveCrater(x, y, proj.craterRadius);

      // 2. Tạo hiệu ứng hạt nổ văng tung tóe
      this.particleSystem.createExplosion(x, y, proj.craterRadius);

      // 3. Tính toán sát thương lan (Splash Damage)
      for (const player of this.players) {
        if (!player.isAlive) continue;

        const dist = distance({ x, y }, { x: player.x, y: player.y });
        const blastRadius = proj.craterRadius + player.radius + 10;

        if (dist <= blastRadius) {
          // Càng gần tâm nổ càng nhận nhiều sát thương
          const damageFactor = Math.max(0.2, 1 - dist / blastRadius);
          const finalDamage = Math.round(proj.damage * damageFactor);
          player.takeDamage(finalDamage);
        }
      }
    }

    this.activeProjectile = null;

    // Chuyển sang lượt tiếp theo sau 0.8 giây để người chơi quan sát vụ nổ
    setTimeout(() => {
      if (this.phase !== 'game_over') {
        const weaponDelay = WEAPONS.cannon.delayCost;
        const powerDelay = Math.round(this.chargingPower * 3);
        this.turnManager.nextTurn(weaponDelay + powerDelay);
        this.chargingPower = 0;
        this.phase = 'aiming';
      }
    }, 800);
  }

  private restartGame(): void {
    this.terrain.generateMap();
    this.particleSystem.clear();
    this.winner = null;

    // Reset lại 2 người chơi
    this.players[0] = new Player('p1', 'Gunner Đỏ', 1, '#ef4444', 200, this.terrain);
    this.players[1] = new Player('p2', 'Gunner Xanh', 2, '#3b82f6', 1000, this.terrain);

    this.turnManager = new TurnManager(this.players);
    this.phase = 'aiming';
    this.chargingPower = 0;
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // 1. Vẽ mây trời Gunny trôi nhẹ
    this.renderClouds(ctx);

    // 2. Vẽ địa hình
    this.terrain.render(ctx);

    // 3. Vẽ các hiệu ứng hạt vụn đất & lửa nổ
    this.particleSystem.render(ctx);

    // 4. Vẽ người chơi
    const activePlayer = this.turnManager.getCurrentPlayer();
    for (const player of this.players) {
      player.render(ctx, player.id === activePlayer.id && this.phase !== 'game_over');
    }

    // 5. Vẽ đạn đang bay
    if (this.activeProjectile) {
      this.activeProjectile.render(ctx);
    }

    // 6. Vẽ toàn bộ HUD
    this.hud.render(
      ctx,
      activePlayer,
      this.players,
      this.turnManager.wind,
      this.turnManager.turnTimer,
      this.phase,
      this.chargingPower,
      this.terrain,
      this.winner
    );
  }

  private renderClouds(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';

    // Đám mây 1
    ctx.beginPath();
    ctx.arc(220, 110, 36, 0, Math.PI * 2);
    ctx.arc(260, 100, 48, 0, Math.PI * 2);
    ctx.arc(300, 110, 34, 0, Math.PI * 2);
    ctx.fill();

    // Đám mây 2
    ctx.beginPath();
    ctx.arc(880, 140, 32, 0, Math.PI * 2);
    ctx.arc(920, 130, 44, 0, Math.PI * 2);
    ctx.arc(960, 140, 32, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
