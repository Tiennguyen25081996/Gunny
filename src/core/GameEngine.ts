import { GamePhase, ItemId, ProjectileType } from '../types/game';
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
import { MobileLobbyUI } from '../ui/mobile/MobileLobbyUI';
import { MobileHUDRenderer } from '../ui/mobile/MobileHUDRenderer';
import { LoginUI } from '../ui/LoginUI';
import { resolveActiveUIMode } from '../ui/DeviceProfile';
import { InventoryUI } from '../ui/InventoryUI';
import { BlacksmithUI } from '../ui/BlacksmithUI';
import { ShopUI } from '../ui/ShopUI';
import { SettingsUI } from '../ui/SettingsUI';
import { TreasureUI } from '../ui/TreasureUI';
import { CardGameUI } from '../ui/CardGameUI';
import type { FarmUI } from '../ui/FarmUI';
import { RoomLobbyUI } from '../ui/RoomLobbyUI';
import { RoomClient } from '../network/RoomClient';
import { AuthClient } from '../network/AuthClient';
import { RoomMatchAction, RoomPlayerSnapshot, RoomState } from '../network/roomProtocol';
import { drawBeveledPanel, drawOutlinedText, GUNNY_FONT } from '../ui/GunnyTheme';
import { calculateLaunchVelocity, computeTrajectoryPreview } from '../physics/trajectory';
import { SeededRNG, MatchReplayEntry } from '../physics/rng';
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
  private mobileHudRenderer: MobileHUDRenderer;
  private mobileLobbyUI: MobileLobbyUI;
  private loginUI: LoginUI;
  private localPlayerId: string = 'p1';
  private inventoryUI: InventoryUI;
  private blacksmithUI: BlacksmithUI;
  private shopUI: ShopUI;
  private settingsUI: SettingsUI;
  private treasureUI: TreasureUI;
  private cardGameUI: CardGameUI;
  private farmUI: FarmUI | null = null;
  private farmLoadingPromise: Promise<FarmUI | null> | null = null;
  private roomClient: RoomClient;
  private roomLobbyUI: RoomLobbyUI;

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
  private battleStats = { totalDamage: 0, hits: 0, crits: 0 };
  private isDraggingMinimap: boolean = false;
  private heldHudAction: 'move_left' | 'move_right' | 'angle_up' | 'angle_down' | null = null;
  private isMouseChargingShoot: boolean = false;
  private shootMouseDownAt: number = 0;
  private hitStopTimer: number = 0;
  private powZoomTimer: number = 0;
  private flyoverTimer: number = 0;
  private reportedFallDeathIds: Set<string> = new Set();
  private matchRng: SeededRNG = new SeededRNG(Date.now());
  public replayLog: MatchReplayEntry[] = [];
  private pendingTimeouts: number[] = [];
  private lastPoseSyncAt: number = 0;
  private pendingFireCrits: boolean[] = [];
  // Pinch zoom chỉ dùng trong Nông Trại 3D; lưu tọa độ đã chuẩn hóa theo canvas.
  private farmTouchPointers: Map<number, { x: number; y: number }> = new Map();
  private farmPinchDistance: number = 0;
  private farmWasPinching: boolean = false;
  private rafId: number | null = null;
  private isPageHidden: boolean = false;
  private lastRenderTime: number = 0;
  private needsImmediateRender: boolean = true;
  private mapBgCache: { mapId: string; canvas: HTMLCanvasElement } | null = null;
  private aimPreviewCache: {
    key: string;
    entries: { offsetDeg: number; preview: ReturnType<typeof computeTrajectoryPreview> }[];
  } | null = null;

  private isBotControlled(char: Character | undefined): boolean {
    if (!char) return false;
    const mode = this.lobbyUI.config.mode;
    if (mode === 'pvp_1v1' || mode === 'online_pvp') return false;
    if (char.team === 2) return true;
    return mode === 'ai_2v2' && char.id === 'p2';
  }

  private isLocalControlAllowed(char: Character | undefined): boolean {
    if (!char) return false;
    if (this.lobbyUI.config.mode === 'online_pvp') {
      return char.id === this.roomClient.playerId;
    }
    return !this.isBotControlled(char);
  }

  private levelUpBannerTimer: number = 0;
  private levelUpBannerText: string = '';

  private clearPendingTimeouts(): void {
    for (const tid of this.pendingTimeouts) {
      clearTimeout(tid);
    }
    this.pendingTimeouts = [];
    this.isProcessingQueue = false;
  }

  private clearFarmTouchPointers(): void {
    this.farmTouchPointers.clear();
    this.farmPinchDistance = 0;
    this.farmWasPinching = false;
  }

  private toCanvasCoords(clientX: number, clientY: number): { sx: number; sy: number } {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? VIEWPORT_WIDTH / rect.width : 1;
    const scaleY = rect.height > 0 ? VIEWPORT_HEIGHT / rect.height : 1;
    return {
      sx: (clientX - rect.left) * scaleX,
      sy: (clientY - rect.top) * scaleY
    };
  }

  private openFarmPhase(): void {
    this.phase = 'farm';
    if (this.farmUI || this.farmLoadingPromise) return;
    this.farmLoadingPromise = import('../ui/FarmUI')
      .then(({ FarmUI }) => {
        const ui = new FarmUI(this.soundManager, (delta) => {
          void AuthClient.syncFarmGoldDelta(delta);
        });
        this.farmUI = ui;
        return ui;
      })
      .catch(() => {
        if (this.phase === 'farm') this.phase = 'lobby';
        return null;
      })
      .finally(() => {
        this.farmLoadingPromise = null;
      });
  }

  private getEffectiveDpr(): number {
    if (typeof window === 'undefined') return 1;
    return Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  }

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const dpr = this.getEffectiveDpr();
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
    this.playerStore.onExpEarned = (summary) => {
      void AuthClient.addExp(summary.expAdded);
    };
    this.playerStore.onLevelUp = (summary) => {
      this.soundManager.playVictory();
      const extraKey = summary.rewardKeys > 0 ? ` +${summary.rewardKeys} Chìa khóa` : '';
      const msg = `THĂNG CẤP! Lv.${summary.oldLevel} ➔ Lv.${summary.newLevel} (+${summary.rewardGold.toLocaleString()} Vàng, +${summary.rewardStones} Đá${extraKey})`;
      this.levelUpBannerTimer = 4.2;
      this.levelUpBannerText = msg;
      this.addBattleLog('THĂNG CẤP', msg, '#FACC15');
      this.announceAria(msg);
      if (this.lobbyUI.lastBattleReward) {
        this.lobbyUI.lastBattleReward.oldLevel = summary.oldLevel;
        this.lobbyUI.lastBattleReward.newLevel = summary.newLevel;
        this.lobbyUI.lastBattleReward.leveledUpCount = summary.leveledUpCount;
      }
    };
    this.hudRenderer = new HUDRenderer();
    this.lobbyUI = new LobbyUI();
    this.mobileHudRenderer = new MobileHUDRenderer();
    this.mobileLobbyUI = new MobileLobbyUI(this.lobbyUI.config);
    this.loginUI = new LoginUI();
    this.loginUI.onRequestNameModal = () => this.openRenameModal();
    this.loginUI.onLoginSuccess = (_team, weaponId) => {
      this.lobbyUI.config.weaponId = weaponId;
      this.loginUI.errorMessage = '';
      this.phase = 'lobby';
      this.soundManager.startLobbyMusic();
      if (this.playerStore.hasActiveSession()) {
        this.roomClient.connect();
      }
      this.roomClient.syncProfile();
      this.syncDomAccessibility();
    };
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const oauthCode = params.get('oauth_code');
      const authError = params.get('auth_error');
      if (oauthCode || authError) {
        window.history.replaceState({}, '', window.location.pathname);
      }
      if (oauthCode) {
        this.phase = 'login';
        void AuthClient.exchangeGoogleCode(oauthCode).then((res) => {
          if (res.ok && res.user) {
            this.soundManager.playGemProc();
            this.loginUI.draftName = this.playerStore.profile.name;
            this.loginUI.onLoginSuccess?.(this.playerStore.profile.preferredTeam ?? 1, res.user.weaponId);
          } else {
            this.loginUI.errorMessage = res.message || 'Đăng nhập Google thất bại!';
          }
        });
      } else if (authError) {
        this.phase = 'login';
        this.loginUI.errorMessage =
          authError === 'access_denied'
            ? 'Bạn đã hủy đăng nhập Google.'
            : `Lỗi xác thực Google (${authError}).`;
      } else if (!this.playerStore.hasActiveSession()) {
        this.phase = 'login';
      } else {
        void AuthClient.restoreSession().then((user) => {
          if (!user && this.phase !== 'login') {
            this.phase = 'login';
            this.syncDomAccessibility();
          } else if (user && this.playerStore.hasActiveSession()) {
            this.roomClient.connect();
          }
        });
      }
    }
    this.inventoryUI = new InventoryUI();
    this.blacksmithUI = new BlacksmithUI(this.soundManager);
    this.shopUI = new ShopUI(this.soundManager);
    this.settingsUI = new SettingsUI(this.soundManager);
    this.settingsUI.onTouchModeChanged = () => this.syncDomAccessibility();
    this.settingsUI.syncSoundVolumes();
    this.treasureUI = new TreasureUI(this.soundManager);
    this.roomClient = new RoomClient();
    this.cardGameUI = new CardGameUI(this.soundManager, this.roomClient);
    this.roomLobbyUI = new RoomLobbyUI(this.roomClient);
    this.setupRoomCallbacks();
    this.turnManager = new TurnManager([]);

    this.setupEventListeners();
    this.setupDomBindings();
    this.syncDomAccessibility();

    if (typeof window !== 'undefined') {
      const handleViewportResize = () => this.syncDomAccessibility();
      window.addEventListener('resize', handleViewportResize);
      window.addEventListener('orientationchange', handleViewportResize);

      let lastSessionCheckAt = 0;
      const revalidateActiveSession = () => {
        if (this.phase === 'login' || !this.playerStore.hasActiveSession()) return;
        const now = Date.now();
        if (now - lastSessionCheckAt < 2000) return;
        lastSessionCheckAt = now;
        void AuthClient.checkSession().then((valid) => {
          if (valid && this.roomClient.status === 'disconnected' && this.playerStore.hasActiveSession()) {
            this.roomClient.connect();
          }
        });
      };
      window.addEventListener('focus', revalidateActiveSession);
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) {
            this.isPageHidden = true;
            if (this.rafId !== null) {
              cancelAnimationFrame(this.rafId);
              this.rafId = null;
            }
            this.soundManager.setBackgroundPaused(true);
          } else {
            this.isPageHidden = false;
            this.soundManager.setBackgroundPaused(false);
            this.lastTime = performance.now();
            this.needsImmediateRender = true;
            if (this.isRunning && this.rafId === null) {
              this.rafId = requestAnimationFrame(this.loop);
            }
            revalidateActiveSession();
          }
        });
      }
    }
  }

  private collectOnlineSnapshots(): RoomPlayerSnapshot[] {
    return this.characters.map((c) => ({
      id: c.id,
      x: Math.round(c.x * 10) / 10,
      y: Math.round(c.y * 10) / 10,
      hp: Math.round(c.hp),
      isAlive: c.isAlive,
      facing: c.facing,
      weaponAngle: Math.round(c.weaponAngle * 10) / 10,
      delay: Math.round(c.delay)
    }));
  }

  private applyOnlineSnapshots(snapshots: RoomPlayerSnapshot[] | undefined): void {
    if (!snapshots) return;
    for (const snap of snapshots) {
      const target = this.characters.find((c) => c.id === snap.id);
      if (!target) continue;
      target.x = snap.x;
      target.y = snap.y;
      target.hp = snap.hp;
      target.isAlive = snap.isAlive;
      target.facing = snap.facing;
      target.weaponAngle = snap.weaponAngle;
      if (typeof snap.delay === 'number') {
        target.delay = snap.delay;
      }
      target.updateAngles(this.terrain);
    }
  }

  private finishOnlineMatchByForfeit(winnerTeam: 1 | 2, leftPlayerName: string): void {
    if (this.lobbyUI.config.mode !== 'online_pvp') return;
    if (this.phase === 'lobby' || this.phase === 'online_room' || this.phase === 'game_over') return;

    this.clearPendingTimeouts();
    this.isCharging = false;
    this.isMouseChargingShoot = false;
    this.soundManager.stopCharge();

    // Đánh dấu thành viên phe thua là đã rời trận
    for (const c of this.characters) {
      if (c.team !== winnerTeam) {
        c.hp = 0;
        c.isAlive = false;
      }
    }

    const winnerChar = this.characters.find((c) => c.team === winnerTeam && c.isAlive) ?? this.characters[0];
    if (!winnerChar) return;

    this.winner = winnerChar;
    this.phase = 'game_over';
    this.syncDomAccessibility();
    this.soundManager.stopMusic();

    const myTeam = this.characters.find((c) => c.id === this.roomClient.playerId)?.team ?? winnerTeam;
    const didWin = myTeam === winnerTeam;
    if (didWin) this.soundManager.playVictory();
    else this.soundManager.playDefeat();

    this.lobbyUI.initBattleCards();
    const rewards = this.playerStore.addBattleRewards(didWin, 'online_pvp');
    this.playerStore.recordBattleResult(didWin);
    this.lobbyUI.lastBattleReward = rewards;
    this.lobbyUI.lastBattleStats = { ...this.battleStats };
    this.addBattleLog('XỬ THẮNG', `${leftPlayerName} đã thoát trận! Đội ${winnerTeam === 1 ? 'Đỏ' : 'Xanh'} thắng ngay!`, '#4ADE80');
    this.announceAria(`${leftPlayerName} đã thoát! Bạn được xử thắng trận đấu!`);
  }

  public getLocalCharacter(): Character | undefined {
    const exact = this.characters.find((c) => c.id === this.localPlayerId);
    if (exact) return exact;
    if (this.lobbyUI.config.mode === 'pvp_1v1') {
      return this.turnManager.getActiveCharacter();
    }
    return this.characters[0];
  }

  public getViewerTeam(): 1 | 2 {
    if (this.lobbyUI.config.mode === 'pvp_1v1') {
      return this.turnManager.getActiveCharacter()?.team ?? 1;
    }
    const mine = this.getLocalCharacter();
    if (mine) return mine.team;
    return this.playerStore.profile.preferredTeam ?? 1;
  }

  private getCameraTargetForAiming(cur: Character): Character {
    if (this.lobbyUI.config.mode === 'online_pvp') {
      const mine = this.getLocalCharacter();
      if (mine && cur.id !== mine.id && mine.isAlive) {
        return mine;
      }
    }
    return cur;
  }

  private focusOnMyCharacter(immediate: boolean = false): void {
    const mine = this.getLocalCharacter();
    const target = mine && mine.isAlive ? mine : this.turnManager.getActiveCharacter();
    if (!target) return;
    if (immediate) this.camera.centerImmediately(target.x, target.y);
    else this.camera.setTarget(target.x, target.y);
  }

  private handleForcedLogout(reasonMessage?: string): void {
    this.clearPendingTimeouts();
    this.clearFarmTouchPointers();
    this.isCharging = false;
    this.isMouseChargingShoot = false;
    this.soundManager.stopCharge();
    this.soundManager.stopMusic();
    this.roomClient.disconnect();
    this.playerStore.logoutSession();
    this.phase = 'login';
    this.loginUI.errorMessage = reasonMessage || 'Tài khoản đã đăng nhập ở thiết bị khác, bạn đã bị đăng xuất!';
    this.announceAria(this.loginUI.errorMessage);
    this.syncDomAccessibility();
  }

  private setupRoomCallbacks(): void {
    AuthClient.onSessionInvalidated = (message) => {
      if (this.phase !== 'login') {
        this.handleForcedLogout(message);
      }
    };
    this.roomClient.onSessionKicked = (message) => {
      this.handleForcedLogout(message);
    };
    this.roomClient.onAuthRequired = (message) => {
      this.handleForcedLogout(message);
    };
    this.roomClient.onMatchStarted = (room) => {
      this.initOnlineMatch(room);
    };
    this.roomClient.onMatchAction = (actorId, action) => {
      if (actorId === this.roomClient.playerId) return;
      this.handleRemoteMatchAction(actorId, action);
    };
    this.roomClient.onTurnSynced = (nextActorId, wind, snapshots) => {
      if (this.lobbyUI.config.mode !== 'online_pvp') return;
      if (this.phase === 'game_over' || this.phase === 'lobby' || this.phase === 'online_room') return;

      this.clearPendingTimeouts();
      this.activeProjectiles = [];
      this.projectileQueue = [];
      this.pendingFireCrits = [];
      this.itemSystem.resetCombo();
      this.chargingPower = 0;
      this.isCharging = false;

      this.applyOnlineSnapshots(snapshots);
      const nextChar = this.turnManager.applySyncedTurn(nextActorId, wind);
      this.phase = 'aiming';

      if (nextChar) {
        this.soundManager.playTurnStart(nextChar.team === 1);
        this.hudRenderer.notifyWindChanged();
        const isMine = nextChar.id === this.localPlayerId;
        if (isMine) {
          this.camera.setTarget(nextChar.x, nextChar.y);
        }
        this.addBattleLog(
          'LƯỢT',
          isMine
            ? `Tới lượt BẠN (${nextChar.name})! Gió: ${wind.speed.toFixed(1)} m/s`
            : `Tới lượt ${nextChar.name} | Gió: ${wind.speed.toFixed(1)} m/s`,
          isMine ? '#4ADE80' : '#FCA5A5'
        );
        this.announceAria(`Tới lượt ${nextChar.name}, gió ${wind.speed.toFixed(1)}`);
      }
    };
    this.roomClient.onMatchForfeitWin = (winnerTeam, leftPlayerName) => {
      this.finishOnlineMatchByForfeit(winnerTeam, leftPlayerName);
    };
    this.roomClient.onRoomForfeitLose = (_penaltyGold, message) => {
      this.playerStore.recordBattleResult(false);
      this.soundManager.playDefeat();
      this.announceAria(message);
    };
    this.roomClient.onMatchPlayerLeft = (leftPlayerId, leftPlayerName, nextActorId) => {
      if (this.lobbyUI.config.mode !== 'online_pvp') return;
      const leftChar = this.characters.find((c) => c.id === leftPlayerId);
      if (leftChar) {
        leftChar.hp = 0;
        leftChar.isAlive = false;
      }
      if (nextActorId) {
        const nextIdx = this.characters.findIndex((c) => c.id === nextActorId);
        if (nextIdx >= 0) this.turnManager.activeCharIndex = nextIdx;
      }
      this.addBattleLog('THOÁT TRẬN', `${leftPlayerName} đã rời phòng giữa trận.`, '#FCA5A5');
    };
  }

  private initOnlineMatch(room: RoomState): void {
    this.clearPendingTimeouts();
    this.aiTimer = 0;
    this.lobbyUI.config.mode = 'online_pvp';
    this.lobbyUI.config.mapId = room.mapId;
    this.localPlayerId = this.roomClient.playerId ?? room.players[0]?.id ?? 'p1';
    MapGenerator.generate(this.terrain, room.mapId);
    this.particleSystem.clear();
    this.activeProjectiles = [];
    this.projectileQueue = [];
    this.winner = null;
    this.itemSystem.resetCombo();
    this.matchRng = new SeededRNG(room.matchSeed);
    this.replayLog = [];
    this.lobbyUI.lastBattleStars = 0;

    const team1Spawns = [340, 520];
    const team2Spawns = [1640, 1440];
    let t1Idx = 0;
    let t2Idx = 0;

    this.characters = room.players.map((p) => {
      const fallbackX = p.team === 1 ? team1Spawns[t1Idx++ % 2] : team2Spawns[t2Idx++ % 2];
      const spawnX = p.spawnX ?? fallbackX;
      const color = p.team === 1 ? '#ef4444' : '#3b82f6';
      const c = new Character(p.id, p.name, p.team, color, spawnX, p.weaponId, this.terrain);
      if (p.facing) c.facing = p.facing;
      c.updateAngles(this.terrain);
      c.enhanceLevel = p.enhanceLevel;
      c.hatStyle = p.hatStyle;
      c.clothStyle = p.clothStyle;
      c.wingStyle = p.wingStyle;
      c.stats = p.stats;
      c.hp = p.stats.hp;
      c.maxHp = p.stats.hp;
      c.maxStamina = 240 + Math.floor(p.stats.agi / 30);
      c.stamina = c.maxStamina;
      return c;
    });

    this.turnManager = new TurnManager(this.characters);
    this.turnManager.wind = room.wind;
    this.phase = 'aiming';
    this.reportedFallDeathIds.clear();
    this.hitStopTimer = 0;
    this.powZoomTimer = 0;
    this.flyoverTimer = 0;
    const first = this.turnManager.getActiveCharacter();
    const myChar = this.getLocalCharacter() ?? first;
    this.camera.centerImmediately(myChar.x, myChar.y);
    this.soundManager.startBattleMusic();
    this.soundManager.playTurnStart(first.team === 1);

    this.battleLogs = [];
    this.battleStats = { totalDamage: 0, hits: 0, crits: 0 };
    this.addBattleLog('PHÒNG CHUNG', `Phòng #${room.roomId} khai chiến! (${room.players.length} xạ thủ)`, '#38BDF8');
    const myTeam = myChar.team;
    for (const p of room.players) {
      const charObj = this.characters.find((c) => c.id === p.id);
      const locStr = p.location ? ` [${p.location}]` : '';
      let sideTag = 'ĐỊCH';
      if (p.id === myChar.id) sideTag = 'BẠN';
      else if (p.team === myTeam) sideTag = 'TA';
      this.addBattleLog(sideTag, `${p.name}${locStr} • X=${Math.round(charObj?.x ?? 0)}`, sideTag === 'ĐỊCH' ? '#FCA5A5' : '#4ADE80');
    }
    this.announceAria(`Trận đấu phòng ${room.name} bắt đầu! Lượt của ${first.name}`);
    this.syncDomAccessibility();
  }

  private handleRemoteMatchAction(actorId: string, action: RoomMatchAction): void {
    const actor = this.characters.find((c) => c.id === actorId);
    if (!actor) return;

    if (action.kind === 'sync_pose') {
      actor.x = action.x;
      actor.y = action.y;
      actor.facing = action.facing;
      actor.weaponAngle = action.weaponAngle;
      actor.trueAngle = action.trueAngle;
      return;
    }

    if (action.kind === 'use_item') {
      this.tryActivateItem(actor, action.itemId, `dùng ${action.itemId}`, '#38BDF8', true);
      return;
    }

    if (action.kind === 'pass') {
      this.performPass(actor, true);
      return;
    }

    if (action.kind === 'fire') {
      actor.x = action.x;
      actor.y = action.y;
      actor.facing = action.facing;
      actor.weaponAngle = action.angle;
      actor.trueAngle = action.trueAngle;
      this.chargingPower = action.power;
      this.pendingFireCrits = [...action.isCrits];
      this.fireActiveShot(true);
    }
  }

  private syncPoseThrottled(cur: Character): void {
    if (this.lobbyUI.config.mode !== 'online_pvp') return;
    if (cur.id !== this.roomClient.playerId) return;
    const now = Date.now();
    if (now - this.lastPoseSyncAt < 75) return;
    this.lastPoseSyncAt = now;
    this.roomClient.sendMatchAction({
      kind: 'sync_pose',
      x: cur.x,
      y: cur.y,
      facing: cur.facing,
      weaponAngle: cur.weaponAngle,
      trueAngle: cur.trueAngle
    });
  }

  public isMobileUI(): boolean {
    return resolveActiveUIMode(this.playerStore.getSettings().uiMode) === 'mobile';
  }

  private announceAria(message: string): void {
    if (typeof document === 'undefined') return;
    const el = document.getElementById('aria-announcer');
    if (el) el.textContent = message;
  }

  private syncDomAccessibility(): void {
    if (typeof document === 'undefined') return;
    const settings = this.playerStore.getSettings();
    this.hudRenderer.setHighContrast(settings.highContrast);

    const touchHud = document.getElementById('touch-hud');
    if (touchHud) {
      const inBattle =
        this.phase === 'aiming' ||
        this.phase === 'charging' ||
        this.phase === 'firing' ||
        this.phase === 'resolving';
      const isCoarse =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse)').matches;
      const showTouch =
        inBattle &&
        !this.isMobileUI() &&
        (settings.touchControls === 'on' || (settings.touchControls === 'auto' && isCoarse));
      touchHud.classList.toggle('visible', showTouch);
    }
  }

  private setupDomBindings(): void {
    if (typeof document === 'undefined') return;

    const renameModal = document.getElementById('rename-modal');
    const renameInput = document.getElementById('rename-input') as HTMLInputElement | null;
    const renameSave = document.getElementById('btn-rename-save');
    const renameCancel = document.getElementById('btn-rename-cancel');

    const closeRename = () => renameModal?.classList.remove('open');
    renameCancel?.addEventListener('click', closeRename);
    renameModal?.addEventListener('click', (ev) => {
      if (ev.target === renameModal) closeRename();
    });
    renameSave?.addEventListener('click', () => {
      if (renameInput) {
        const trimmed = renameInput.value.trim();
        if (this.phase === 'login') {
          if (trimmed.length >= 2 && trimmed.length <= 16) {
            this.loginUI.draftName = trimmed;
            this.soundManager.playGemProc();
            closeRename();
          }
          return;
        }
        if (this.playerStore.setPlayerName(trimmed)) {
          this.soundManager.playGemProc();
          this.roomClient.syncProfile();
          this.announceAria(`Đã đổi tên thành ${this.playerStore.profile.name}`);
          closeRename();
        }
      }
    });

    // Modal nhập thông tin Phòng Chơi Chung (tạo phòng / tìm phòng / chat / đổi server URL)
    const roomModal = document.getElementById('room-input-modal');
    const roomModalTitle = document.getElementById('room-modal-title');
    const roomModalInput = document.getElementById('room-modal-input') as HTMLInputElement | null;
    const roomModalOk = document.getElementById('btn-room-modal-ok');
    const roomModalCancel = document.getElementById('btn-room-modal-cancel');
    let roomModalKind: 'create_name' | 'chat' | 'search' | 'ws_url' = 'create_name';

    const closeRoomModal = () => roomModal?.classList.remove('open');
    roomModalCancel?.addEventListener('click', closeRoomModal);
    roomModal?.addEventListener('click', (ev) => {
      if (ev.target === roomModal) closeRoomModal();
    });
    const submitRoomModal = () => {
      const val = roomModalInput?.value ?? '';
      if (roomModalKind === 'create_name') {
        this.roomClient.createRoom(val.trim() || undefined, this.lobbyUI.config.mapId, '1v1');
      } else if (roomModalKind === 'search') {
        this.roomLobbyUI.searchFilter = val.trim();
      } else if (roomModalKind === 'chat') {
        this.roomClient.sendChat(val);
      } else if (roomModalKind === 'ws_url' && val.trim()) {
        this.roomClient.disconnect();
        this.roomClient.connect(val.trim());
      }
      this.soundManager.playClick();
      closeRoomModal();
    };
    roomModalOk?.addEventListener('click', submitRoomModal);
    roomModalInput?.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') submitRoomModal();
      else if (ev.key === 'Escape') closeRoomModal();
    });

    this.roomLobbyUI.onRequestRoomModal = (kind) => {
      roomModalKind = kind;
      if (!roomModal || !roomModalTitle || !roomModalInput) return;
      if (kind === 'create_name') {
        roomModalTitle.textContent = 'TẠO PHÒNG CHƠI CHUNG MỚI';
        roomModalInput.placeholder = 'Tên phòng (VD: Phòng Gà Chiến)';
        roomModalInput.value = `Phòng ${this.playerStore.profile.name}`;
      } else if (kind === 'search') {
        roomModalTitle.textContent = 'TÌM PHÒNG THEO MÃ HOẶC TÊN';
        roomModalInput.placeholder = 'Nhập mã phòng (VD: 1001) hoặc tên chủ phòng (trống = hiện tất cả)';
        roomModalInput.value = this.roomLobbyUI.searchFilter;
      } else if (kind === 'chat') {
        roomModalTitle.textContent = 'NHẮN TIN TRONG PHÒNG';
        roomModalInput.placeholder = 'Nhập lời nhắn gửi đồng đội / đối thủ...';
        roomModalInput.value = '';
      } else {
        roomModalTitle.textContent = 'ĐỊA CHỈ MÁY CHỦ WEBSOCKET';
        roomModalInput.placeholder = 'VD: ws://192.168.1.10:3001/ws';
        roomModalInput.value = this.roomClient.getDefaultWsUrl();
      }
      roomModal.classList.add('open');
      roomModalInput.focus();
      roomModalInput.select();
    };

    // Modal Đăng Nhập / Tạo Tài Khoản Bảo Mật (#auth-modal)
    const authModal = document.getElementById('auth-modal');
    const authForm = document.getElementById('auth-form') as HTMLFormElement | null;
    const authTabLogin = document.getElementById('auth-tab-login');
    const authTabRegister = document.getElementById('auth-tab-register');
    const authUsername = document.getElementById('auth-username') as HTMLInputElement | null;
    const authDisplayName = document.getElementById('auth-displayname') as HTMLInputElement | null;
    const authDisplayGroup = document.getElementById('auth-displayname-group');
    const authPassword = document.getElementById('auth-password') as HTMLInputElement | null;
    const authCaptchaGroup = document.getElementById('auth-captcha-group');
    const authCaptchaQ = document.getElementById('auth-captcha-question');
    const authCaptchaAns = document.getElementById('auth-captcha-answer') as HTMLInputElement | null;
    const authRefreshCap = document.getElementById('btn-auth-refresh-captcha');
    const authErrBox = document.getElementById('auth-error');
    const authSubmitBtn = document.getElementById('btn-auth-submit') as HTMLButtonElement | null;
    const authGoogleBtn = document.getElementById('btn-auth-google') as HTMLButtonElement | null;
    const authCloseBtn = document.getElementById('btn-auth-close');
    const authTitle = document.getElementById('auth-modal-title');
    let authMode: 'login' | 'register' = 'login';
    let currentCaptchaToken = '';

    const showAuthError = (msg: string) => {
      if (!authErrBox) return;
      authErrBox.textContent = msg;
      authErrBox.classList.toggle('visible', Boolean(msg));
    };

    const loadCaptchaChallenge = async () => {
      const cap = await AuthClient.fetchCaptcha();
      if (cap && authCaptchaQ) {
        currentCaptchaToken = cap.captchaToken;
        authCaptchaQ.textContent = cap.question;
      } else if (authCaptchaQ) {
        currentCaptchaToken = '';
        authCaptchaQ.textContent = 'Lỗi tải mã';
      }
      if (authCaptchaAns) authCaptchaAns.value = '';
    };

    const setAuthMode = (mode: 'login' | 'register') => {
      authMode = mode;
      showAuthError('');
      authTabLogin?.classList.toggle('active', mode === 'login');
      authTabRegister?.classList.toggle('active', mode === 'register');
      authTabLogin?.setAttribute('aria-selected', mode === 'login' ? 'true' : 'false');
      authTabRegister?.setAttribute('aria-selected', mode === 'register' ? 'true' : 'false');
      if (authDisplayGroup) authDisplayGroup.style.display = mode === 'register' ? 'block' : 'none';
      if (authCaptchaGroup) authCaptchaGroup.style.display = mode === 'register' ? 'block' : 'none';
      if (authPassword) authPassword.autocomplete = mode === 'register' ? 'new-password' : 'current-password';
      if (authTitle) authTitle.textContent = mode === 'register' ? 'TẠO TÀI KHOẢN XẠ THỦ MỚI' : 'ĐĂNG NHẬP XẠ THỦ BẢO MẬT';
      if (authSubmitBtn) {
        authSubmitBtn.textContent = mode === 'register' ? 'ĐĂNG KÝ & VÀO GAME' : 'ĐĂNG NHẬP & VÀO GAME';
      }
      if (mode === 'register') {
        void loadCaptchaChallenge();
      }
    };

    const closeAuthModal = () => authModal?.classList.remove('open');
    authCloseBtn?.addEventListener('click', closeAuthModal);
    authModal?.addEventListener('click', (ev) => {
      if (ev.target === authModal) closeAuthModal();
    });
    authTabLogin?.addEventListener('click', () => setAuthMode('login'));
    authTabRegister?.addEventListener('click', () => setAuthMode('register'));
    authRefreshCap?.addEventListener('click', () => {
      void loadCaptchaChallenge();
    });

    this.loginUI.onRequestAuthModal = (mode) => {
      if (!authModal) return;
      setAuthMode(mode);
      if (authDisplayName && this.loginUI.draftName) {
        authDisplayName.value = this.loginUI.draftName;
      }
      if (authPassword) authPassword.value = '';
      authModal.classList.add('open');
      authUsername?.focus();
    };

    const startGoogleFlow = async () => {
      const providers = await AuthClient.fetchProviders();
      if (!providers.googleEnabled) {
        const msg = `Chưa cấu hình Google OAuth! Hãy đặt biến môi trường GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET (Callback: ${providers.googleCallbackUrl || `${window.location.origin}/api/auth/google/callback`}).`;
        this.loginUI.errorMessage = msg;
        if (authModal) {
          authModal.classList.add('open');
          showAuthError(msg);
        }
        this.soundManager.playTimerBeep();
        return;
      }
      const target = `/api/auth/google/start?team=${this.loginUI.selectedTeam}&weapon=${encodeURIComponent(this.loginUI.selectedWeapon)}`;
      window.location.assign(target);
    };

    this.loginUI.onRequestGoogleAuth = () => {
      void startGoogleFlow();
    };
    authGoogleBtn?.addEventListener('click', () => {
      void startGoogleFlow();
    });

    authForm?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (!authUsername || !authPassword) return;
      const username = authUsername.value.trim();
      const password = authPassword.value;
      showAuthError('');
      if (authSubmitBtn) authSubmitBtn.disabled = true;

      const runAuth = async () => {
        if (authMode === 'login') {
          const res = await AuthClient.login({
            username,
            password,
            preferredTeam: this.loginUI.selectedTeam
          });
          if (!res.ok) {
            showAuthError(res.message || 'Đăng nhập thất bại!');
            this.soundManager.playTimerBeep();
            return;
          }
        } else {
          const displayName = (authDisplayName?.value || this.loginUI.draftName || username).trim();
          const res = await AuthClient.register({
            username,
            displayName,
            password,
            preferredTeam: this.loginUI.selectedTeam,
            starterWeaponId: this.loginUI.selectedWeapon,
            captchaToken: currentCaptchaToken,
            captchaAnswer: authCaptchaAns?.value || ''
          });
          if (!res.ok) {
            showAuthError(res.message || 'Đăng ký thất bại!');
            this.soundManager.playTimerBeep();
            void loadCaptchaChallenge();
            return;
          }
        }
        this.soundManager.playGemProc();
        closeAuthModal();
        this.loginUI.draftName = this.playerStore.profile.name;
        this.loginUI.onLoginSuccess?.(this.loginUI.selectedTeam, this.loginUI.selectedWeapon);
      };

      void runAuth().finally(() => {
        if (authSubmitBtn) authSubmitBtn.disabled = false;
      });
    });

    // Touch HUD button bindings
    const bindHold = (id: string, action: 'move_left' | 'move_right' | 'angle_up' | 'angle_down') => {
      const btn = document.getElementById(id);
      if (!btn) return;
      const start = (ev: Event) => {
        ev.preventDefault();
        if (this.phase === 'aiming') this.heldHudAction = action;
      };
      const end = () => {
        if (this.heldHudAction === action) this.heldHudAction = null;
      };
      btn.addEventListener('pointerdown', start);
      btn.addEventListener('pointerup', end);
      btn.addEventListener('pointercancel', end);
      btn.addEventListener('pointerleave', end);
    };

    bindHold('touch-left', 'move_left');
    bindHold('touch-right', 'move_right');
    bindHold('touch-up', 'angle_up');
    bindHold('touch-down', 'angle_down');

    const touchShoot = document.getElementById('touch-shoot');
    if (touchShoot) {
      touchShoot.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        if (this.phase === 'aiming') {
          this.phase = 'charging';
          this.isCharging = true;
          this.isMouseChargingShoot = true;
          this.shootMouseDownAt = Date.now();
          this.chargingPower = 0;
          this.chargeDirection = 1;
          this.soundManager.startCharge();
        }
      });
      const releaseShoot = () => {
        if (this.phase === 'charging' && this.isMouseChargingShoot && this.isCharging) {
          this.isCharging = false;
          this.isMouseChargingShoot = false;
          this.soundManager.stopCharge();
          this.fireActiveShot();
        }
      };
      touchShoot.addEventListener('pointerup', releaseShoot);
      touchShoot.addEventListener('pointercancel', releaseShoot);
    }

    document.getElementById('touch-pass')?.addEventListener('click', () => {
      if (this.phase === 'aiming') {
        this.turnManager.nextTurn(this.itemSystem.activeCombo, true);
        this.itemSystem.resetCombo();
        this.soundManager.playTurnStart(this.turnManager.getActiveCharacter().team === 1);
      }
    });
    document.getElementById('touch-pow')?.addEventListener('click', () => {
      if (this.phase === 'aiming') {
        const cur = this.turnManager.getActiveCharacter();
        this.tryActivateItem(cur, 'pow', 'BẬT NỘ KHÍ TỐI THƯỢNG!', '#EF4444');
      }
    });

    const itemBtns = document.querySelectorAll<HTMLButtonElement>('[data-touch-item]');
    itemBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.phase !== 'aiming') return;
        const itemId = btn.dataset.touchItem as ItemId | undefined;
        if (!itemId) return;
        const cur = this.turnManager.getActiveCharacter();
        this.tryActivateItem(cur, itemId, `kích hoạt ${itemId}`, '#FACC15');
      });
    });
  }

  private openRenameModal(): void {
    if (typeof document === 'undefined') return;
    const renameModal = document.getElementById('rename-modal');
    const renameInput = document.getElementById('rename-input') as HTMLInputElement | null;
    if (renameModal && renameInput) {
      renameInput.value = this.phase === 'login' ? this.loginUI.draftName : this.playerStore.profile.name;
      renameModal.classList.add('open');
      renameInput.focus();
      renameInput.select();
    }
  }

  public addBattleLog(tag: string, text: string, color: string = '#FACC15'): void {
    this.battleLogs.push({ tag, text, color, time: Date.now() });
    if (this.battleLogs.length > 8) {
      this.battleLogs.shift();
    }
  }

  public initGame(): void {
    this.clearPendingTimeouts();
    this.aiTimer = 0;
    this.localPlayerId = 'p1';
    const cfg = this.lobbyUI.config;
    MapGenerator.generate(this.terrain, cfg.mapId);
    this.particleSystem.clear();
    this.activeProjectiles = [];
    this.projectileQueue = [];
    this.winner = null;
    this.itemSystem.resetCombo();

    // Lấy chỉ số RPG thực tế từ PlayerStore & Cosmetics
    const playerStats = this.playerStore.calculateStats();
    const equippedWeapon = this.playerStore.profile.equipped.weapon;
    const weaponId = equippedWeapon?.weaponId ?? cfg.weaponId;
    const enhanceLevel = equippedWeapon?.enhanceLevel ?? 0;
    const hatStyle = this.playerStore.profile.equipped.hat?.cosmeticStyle;
    const clothStyle = this.playerStore.profile.equipped.cloth?.cosmeticStyle;
    const wingStyle = this.playerStore.profile.equipped.wing?.cosmeticStyle;

    this.matchRng = new SeededRNG(Date.now());
    this.replayLog = [];
    this.lobbyUI.lastBattleStars = 0;

    // Tạo các nhân vật theo chế độ chơi
    if (cfg.mode === 'ai_2v2') {
      const p1 = new Character('p1', this.playerStore.profile.name, 1, '#ef4444', 350, weaponId, this.terrain);
      p1.enhanceLevel = enhanceLevel;
      p1.hatStyle = hatStyle;
      p1.clothStyle = clothStyle;
      p1.wingStyle = wingStyle;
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
    } else if (cfg.mode === 'pve_boss') {
      const p1 = new Character('p1', this.playerStore.profile.name, 1, '#ef4444', 340, weaponId, this.terrain);
      p1.enhanceLevel = enhanceLevel;
      p1.hatStyle = hatStyle;
      p1.clothStyle = clothStyle;
      p1.wingStyle = wingStyle;
      p1.stats = playerStats;
      p1.hp = playerStats.hp;
      p1.maxHp = playerStats.hp;
      p1.maxStamina = 240 + Math.floor(playerStats.agi / 30);
      p1.stamina = p1.maxStamina;

      const minion = new Character('minion1', 'Gà Con Cảm Tử', 2, '#06b6d4', 1360, 'boomerang', this.terrain);
      minion.enhanceLevel = 4;
      minion.hp = 600;
      minion.maxHp = 600;
      minion.stats = { atk: 120, def: 80, agi: 140, luk: 120, dmg: 180, arm: 25, hp: 600, cp: 1400 };

      const boss = new Character('boss_king', 'Vua Gà Bạo Chúa', 2, '#2563eb', 1660, 'brick', this.terrain);
      boss.isBoss = true;
      boss.radius = 28;
      boss.y = this.terrain.getSurfaceY(boss.x) - boss.radius;
      boss.updateAngles(this.terrain);
      boss.hatStyle = 'royal';
      boss.clothStyle = 'dragon';
      boss.enhanceLevel = 10;
      boss.hp = 2200;
      boss.maxHp = 2200;
      boss.stats = { atk: 180, def: 130, agi: 110, luk: 140, dmg: 220, arm: 45, hp: 2200, cp: 3200 };

      this.characters = [p1, minion, boss];
    } else {
      const p1 = new Character('p1', this.playerStore.profile.name, 1, '#ef4444', 400, weaponId, this.terrain);
      p1.enhanceLevel = enhanceLevel;
      p1.hatStyle = hatStyle;
      p1.clothStyle = clothStyle;
      p1.wingStyle = wingStyle;
      p1.stats = playerStats;
      p1.hp = playerStats.hp;
      p1.maxHp = playerStats.hp;
      p1.maxStamina = 240 + Math.floor(playerStats.agi / 30);
      p1.stamina = p1.maxStamina;

      const isBot = cfg.mode === 'ai_1v1';
      const p2 = new Character(
        isBot ? 'bot1' : 'p2',
        isBot ? 'Gunner AI' : cfg.pvpOpponentName,
        2,
        '#3b82f6',
        1600,
        isBot ? 'thunder' : cfg.pvpOpponentWeapon,
        this.terrain
      );
      let p2Enhance = 5;
      if (isBot) {
        if (cfg.difficulty === 'hard') p2Enhance = 8;
        else if (cfg.difficulty === 'normal') p2Enhance = 5;
        else p2Enhance = 2;
      }
      p2.enhanceLevel = p2Enhance;

      this.characters = [p1, p2];
    }

    this.turnManager = new TurnManager(this.characters);
    this.phase = 'aiming';
    this.reportedFallDeathIds.clear();
    this.hitStopTimer = 0;
    this.powZoomTimer = 0;
    const settings = this.playerStore.getSettings();
    this.flyoverTimer = settings.reducedMotion ? 0 : 1.1;
    if (this.flyoverTimer > 0) {
      const targetEnd = this.characters[this.characters.length - 1];
      this.camera.setTarget(targetEnd.x, targetEnd.y);
    } else {
      const myChar = this.getLocalCharacter() ?? this.characters[0];
      this.camera.centerImmediately(myChar.x, myChar.y);
    }
    this.soundManager.startBattleMusic();
    this.soundManager.playTurnStart(this.characters[0].team === 1);

    this.battleLogs = [];
    this.battleStats = { totalDamage: 0, hits: 0, crits: 0 };
    this.addBattleLog('HỆ THỐNG', 'Trận đấu bắt đầu! Chúc xạ thủ bắn bách phát bách trúng!', '#38BDF8');
    const initWind = this.turnManager.wind;
    this.addBattleLog(
      'GIÓ',
      `${initWind.speed.toFixed(1)} m/s hướng ${initWind.direction === 1 ? 'Phải' : 'Trái'}`,
      '#FACC15'
    );
    this.announceAria(`Trận đấu bắt đầu! Lượt đầu tiên của ${this.characters[0].name}`);
    this.syncDomAccessibility();
  }

  private setupEventListeners(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    this.canvas.addEventListener('pointerdown', (e) => {
      this.needsImmediateRender = true;
      const { sx, sy } = this.toCanvasCoords(e.clientX, e.clientY);

      // Xử lý click ở màn Đăng Nhập
      if (this.phase === 'login') {
        this.soundManager.playClick();
        this.loginUI.handleClick(sx, sy);
        return;
      }

      // Các màn hình phụ có cùng cơ chế: click -> đóng thì về Lobby
      const modalScreens: Partial<Record<GamePhase, { handleClick: (x: number, y: number) => boolean }>> = {
        inventory: this.inventoryUI,
        blacksmith: this.blacksmithUI,
        shop: this.shopUI,
        settings: this.settingsUI,
        treasure: this.treasureUI,
        card_game: this.cardGameUI,
        online_room: this.roomLobbyUI
      };
      const modalScreen = modalScreens[this.phase];
      if (modalScreen) {
        this.soundManager.playClick();
        if (!modalScreen.handleClick(sx, sy)) {
          this.phase = 'lobby';
          this.soundManager.startLobbyMusic();
        }
        return;
      }

      // Nông Trại: 1 ngón kéo camera, 2 ngón pinch zoom trong khung 3D; chuột phải/Shift xoay 3D.
      if (this.phase === 'farm') {
        if (!this.farmUI) return;
        if (e.pointerType === 'touch') {
          const allowTouchTrack =
            this.farmTouchPointers.size === 0
              ? this.farmUI.isPointIn3DViewport(sx, sy, true)
              : this.farmUI.isPointIn3DViewport(sx, sy, false);
          if (allowTouchTrack) {
            this.canvas.setPointerCapture?.(e.pointerId);
            this.farmTouchPointers.set(e.pointerId, { x: sx, y: sy });
            if (this.farmTouchPointers.size >= 2) {
              const points = [...this.farmTouchPointers.values()];
              this.farmPinchDistance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
              this.farmWasPinching = true;
              this.farmUI.endDrag();
              return;
            }
          }
        }
        const dragMode = e.button === 2 || e.button === 1 || e.shiftKey ? 'orbit' : 'pan';
        if (this.farmUI.startDrag(sx, sy, dragMode)) {
          return;
        }
        const stillOpen = this.farmUI.handleClick(sx, sy);
        if (!stillOpen) {
          this.clearFarmTouchPointers();
          this.farmUI.endDrag();
          this.soundManager.playClick();
          this.phase = 'lobby';
          this.soundManager.startLobbyMusic();
        }
        return;
      }

      if (this.flyoverTimer > 0) {
        this.flyoverTimer = 0;
      }

      // Xử lý click trong Lobby (tách riêng Mobile vs PC)
      if (this.phase === 'lobby') {
        const action = this.isMobileUI()
          ? this.mobileLobbyUI.handleClick(sx, sy, VIEWPORT_WIDTH)
          : this.lobbyUI.handleClick(sx, sy, VIEWPORT_WIDTH);
        if (action === 'start') {
          this.soundManager.playClick();
          this.initGame();
        } else if (action === 'inventory') {
          this.soundManager.playClick();
          this.phase = 'inventory';
        } else if (action === 'blacksmith') {
          this.soundManager.playClick();
          this.phase = 'blacksmith';
        } else if (action === 'shop') {
          this.soundManager.playClick();
          this.phase = 'shop';
        } else if (action === 'settings') {
          this.soundManager.playClick();
          this.phase = 'settings';
        } else if (action === 'treasure') {
          this.soundManager.playClick();
          this.phase = 'treasure';
        } else if (action === 'card_game') {
          this.soundManager.playClick();
          this.phase = 'card_game';
          this.roomClient.connect();
          this.roomClient.tlmnListRooms();
        } else if (action === 'farm') {
          this.soundManager.playClick();
          this.openFarmPhase();
        } else if (action === 'online_room') {
          this.soundManager.playClick();
          this.phase = 'online_room';
          this.roomClient.connect();
          this.roomClient.syncProfile();
        } else if (action === 'rename') {
          this.soundManager.playClick();
          this.openRenameModal();
        } else if (action === 'logout') {
          this.soundManager.playClick();
          this.roomClient.disconnect();
          void AuthClient.logout();
          this.loginUI.draftName = this.playerStore.profile.name;
          this.loginUI.selectedTeam = this.playerStore.profile.preferredTeam ?? 1;
          this.phase = 'login';
          this.syncDomAccessibility();
        } else if (action === 'mute') {
          this.soundManager.toggleMute();
          this.soundManager.playClick();
        } else if (action === 'handled') {
          this.soundManager.playClick();
        }
        return;
      }

      // Xử lý click khi Game Over (Lật bài 4 lá & Về sảnh / Về phòng chung)
      if (this.phase === 'game_over') {
        const goAction = this.lobbyUI.handleClickGameOver(sx, sy, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
        if (goAction === 'handled') {
          this.soundManager.playCardFlip();
        } else if (goAction === 'lobby') {
          this.soundManager.playClick();
          if (this.lobbyUI.config.mode === 'online_pvp' && this.roomClient.currentRoom) {
            this.roomClient.returnToRoomAfterMatch();
            this.lobbyUI.config.mode = 'ai_1v1';
            this.phase = 'online_room';
          } else {
            this.phase = 'lobby';
            this.soundManager.startLobbyMusic();
          }
        }
        return;
      }

      // Xử lý click HUD khi đang trong trận (tách riêng Mobile vs PC)
      const cur = this.turnManager.getActiveCharacter();
      const isHumanTurn = this.isLocalControlAllowed(cur);

      const hudResult = this.isMobileUI()
        ? this.mobileHudRenderer.handleClickHUD(sx, sy, cur)
        : this.hudRenderer.handleClickHUD(sx, sy, cur);
      if (hudResult) {
        this.soundManager.playClick();
        if (hudResult.action === 'exit_lobby') {
          this.clearPendingTimeouts();
          if (this.lobbyUI.config.mode === 'online_pvp' && this.roomClient.currentRoom) {
            this.roomClient.leaveRoom();
            this.lobbyUI.config.mode = 'ai_1v1';
            this.phase = 'online_room';
          } else {
            this.phase = 'lobby';
          }
          this.syncDomAccessibility();
          this.soundManager.startLobbyMusic();
          return;
        }
        if (hudResult.action === 'mute') {
          this.soundManager.toggleMute();
          return;
        }
        if (hudResult.action === 'focus_active' && cur) {
          this.focusOnMyCharacter(false);
          return;
        }

        if (this.phase === 'aiming' && isHumanTurn) {
          if (hudResult.action === 'item' && hudResult.itemId) {
            this.tryActivateItem(cur, hudResult.itemId);
          } else if (hudResult.action === 'pow') {
            this.tryActivateItem(cur, 'pow');
          } else if (hudResult.action === 'pass') {
            this.performPass(cur);
          } else if (hudResult.action === 'move_left') {
            this.heldHudAction = 'move_left';
            cur.move(-1, 0.08, this.terrain);
            this.soundManager.playFootstep();
            this.syncPoseThrottled(cur);
          } else if (hudResult.action === 'move_right') {
            this.heldHudAction = 'move_right';
            cur.move(1, 0.08, this.terrain);
            this.soundManager.playFootstep();
            this.syncPoseThrottled(cur);
          } else if (hudResult.action === 'angle_up') {
            this.heldHudAction = 'angle_up';
            cur.adjustAngle(1.5, this.terrain);
            this.soundManager.playAngleTick();
            this.syncPoseThrottled(cur);
          } else if (hudResult.action === 'angle_down') {
            this.heldHudAction = 'angle_down';
            cur.adjustAngle(-1.5, this.terrain);
            this.soundManager.playAngleTick();
            this.syncPoseThrottled(cur);
          } else if (hudResult.action === 'shoot') {
            this.phase = 'charging';
            this.isCharging = true;
            this.isMouseChargingShoot = true;
            this.shootMouseDownAt = Date.now();
            this.chargingPower = 0;
            this.chargeDirection = 1;
            this.soundManager.startCharge();
          } else if (hudResult.action === 'power_set' && hudResult.powerValue !== undefined) {
            this.chargingPower = hudResult.powerValue;
            this.fireActiveShot();
          }
        }
        return;
      }

      // Kiểm tra click/kéo trên Minimap khi đang trong trận (khác kích thước giữa Mobile & PC)
      const isMob = this.isMobileUI();
      const mmW = isMob ? 186 : 220;
      const mmH = isMob ? 92 : 110;
      const mmX = VIEWPORT_WIDTH - mmW - 14;
      const mmY = isMob ? 12 : 14;

      if (sx >= mmX && sx <= mmX + mmW && sy >= mmY && sy <= mmY + mmH) {
        this.isDraggingMinimap = true;
        const targetWorldX = ((sx - mmX) / mmW) * MAP_WIDTH;
        const targetWorldY = ((sy - mmY) / mmH) * MAP_HEIGHT;
        this.camera.setTarget(targetWorldX, targetWorldY);
        return;
      }

      this.camera.startDrag(sx, sy);
    });

    window.addEventListener('pointermove', (e) => {
      this.needsImmediateRender = true;
      const { sx, sy } = this.toCanvasCoords(e.clientX, e.clientY);
      const isMob = this.isMobileUI();

      // Chỉ cập nhật hover & raycaster 3D cho đúng màn hình đang mở
      let pointer = false;
      if (this.phase === 'login') {
        this.loginUI.setHover(sx, sy);
        pointer = this.loginUI.isPointInteractive(sx, sy);
      } else if (this.phase === 'lobby') {
        if (isMob) {
          this.mobileLobbyUI.setHover(sx, sy);
          pointer = this.mobileLobbyUI.isPointInteractive(sx, sy, VIEWPORT_WIDTH);
        } else {
          this.lobbyUI.setHover(sx, sy);
          pointer = this.lobbyUI.isPointInteractive(sx, sy, VIEWPORT_WIDTH);
        }
      } else if (this.phase === 'inventory') {
        this.inventoryUI.setHover(sx, sy);
        pointer = this.inventoryUI.isPointInteractive(sx, sy);
      } else if (this.phase === 'blacksmith') {
        this.blacksmithUI.setHover(sx, sy);
        pointer = this.blacksmithUI.isPointInteractive(sx, sy);
      } else if (this.phase === 'shop') {
        this.shopUI.setHover(sx, sy);
        pointer = this.shopUI.isPointInteractive(sx, sy);
      } else if (this.phase === 'settings') {
        this.settingsUI.setHover(sx, sy);
        pointer = this.settingsUI.isPointInteractive(sx, sy);
      } else if (this.phase === 'treasure') {
        this.treasureUI.setHover(sx, sy);
        pointer = this.treasureUI.isPointInteractive(sx, sy);
      } else if (this.phase === 'card_game') {
        this.cardGameUI.setHover(sx, sy);
        pointer = this.cardGameUI.isPointInteractive(sx, sy);
      } else if (this.phase === 'farm') {
        if (this.farmUI) {
          this.farmUI.setHover(sx, sy);
          if (e.pointerType === 'touch' && this.farmTouchPointers.has(e.pointerId)) {
            this.farmTouchPointers.set(e.pointerId, { x: sx, y: sy });
          }
          if (this.farmTouchPointers.size >= 2) {
            const points = [...this.farmTouchPointers.values()];
            const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
            if (this.farmPinchDistance >= 4 && distance >= 4) {
              this.farmUI.handlePinch(distance / this.farmPinchDistance);
            }
            this.farmPinchDistance = distance;
          } else {
            this.farmUI.onDrag(sx, sy);
          }
          pointer = this.farmUI.isPointInteractive(sx, sy);
        }
      } else if (this.phase === 'online_room') {
        this.roomLobbyUI.setHover(sx, sy);
        pointer = this.roomLobbyUI.isPointInteractive(sx, sy);
      } else if (this.phase === 'game_over') {
        pointer = true;
      } else {
        if (isMob) {
          this.mobileHudRenderer.setHover(sx, sy);
          pointer = this.mobileHudRenderer.isPointInteractive(sx, sy);
        } else {
          this.hudRenderer.setHover(sx, sy);
          pointer = this.hudRenderer.isPointInteractive(sx, sy);
        }
      }

      if (this.phase !== 'farm') {
        if (this.isDraggingMinimap) {
          const mmW = isMob ? 186 : 220;
          const mmH = isMob ? 92 : 110;
          const mmX = VIEWPORT_WIDTH - mmW - 14;
          const mmY = isMob ? 12 : 14;
          const clampedX = Math.max(mmX, Math.min(mmX + mmW, sx));
          const clampedY = Math.max(mmY, Math.min(mmY + mmH, sy));
          this.camera.setTarget(((clampedX - mmX) / mmW) * MAP_WIDTH, ((clampedY - mmY) / mmH) * MAP_HEIGHT);
        } else {
          this.camera.onDrag(sx, sy);
        }
      }
      this.canvas.style.cursor = pointer ? 'pointer' : 'default';
    });

    this.canvas.addEventListener('contextmenu', (e) => {
      if (this.phase === 'farm') {
        e.preventDefault();
      }
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.phase !== 'farm' || !this.farmUI) return;
        const { sx, sy } = this.toCanvasCoords(e.clientX, e.clientY);
        if (this.farmUI.handleWheel(sx, sy, e.deltaY)) {
          e.preventDefault();
        }
      },
      { passive: false }
    );

    const releaseFarmTouchPointer = (e: PointerEvent): void => {
      if (e.pointerType !== 'touch') return;
      if (!this.farmTouchPointers.delete(e.pointerId)) return;
      if (this.farmTouchPointers.size < 2) {
        this.farmPinchDistance = 0;
      }
      if (this.farmTouchPointers.size === 1 && this.phase === 'farm' && this.farmWasPinching && this.farmUI) {
        const [remaining] = this.farmTouchPointers.values();
        this.farmUI.startDrag(remaining.x, remaining.y, 'pan');
      }
      if (this.farmTouchPointers.size === 0) {
        this.farmWasPinching = false;
      }
    };

    this.canvas.addEventListener('pointercancel', releaseFarmTouchPointer);
    this.canvas.addEventListener('lostpointercapture', releaseFarmTouchPointer);

    window.addEventListener('pointerup', (e) => {
      const wasPinching = this.farmWasPinching;
      releaseFarmTouchPointer(e);
      if (this.phase === 'farm' && this.farmUI && (e.pointerType !== 'touch' || this.farmTouchPointers.size === 0)) {
        const dragState = this.farmUI.endDrag();
        if (!wasPinching && dragState.started && !dragState.moved && e.button === 0) {
          const { sx, sy } = this.toCanvasCoords(e.clientX, e.clientY);
          if (this.farmUI.isPointIn3DViewport(sx, sy, false)) {
            this.farmUI.handleClick(sx, sy);
          }
        }
      }
      this.isDraggingMinimap = false;
      this.heldHudAction = null;
      this.camera.endDrag();

      if (this.phase === 'charging' && this.isMouseChargingShoot && this.isCharging) {
        this.isCharging = false;
        this.isMouseChargingShoot = false;
        this.soundManager.stopCharge();
        const heldMs = Date.now() - this.shootMouseDownAt;
        const cur = this.turnManager.getActiveCharacter();
        if (heldMs < 130 && this.chargingPower < 8 && cur) {
          const fallbackPower = cur.lastPower ?? 50;
          this.chargingPower = cur.power > 0 ? cur.power : fallbackPower;
        }
        this.fireActiveShot();
      }
    });
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.needsImmediateRender = true;
    // Bỏ qua phím tắt game khi người chơi đang nhập trong input modal (đổi tên / auth / phòng)
    if (typeof document !== 'undefined' && document.activeElement?.tagName === 'INPUT') {
      if (e.code === 'Escape') {
        document.getElementById('rename-modal')?.classList.remove('open');
        document.getElementById('auth-modal')?.classList.remove('open');
        document.getElementById('room-input-modal')?.classList.remove('open');
      }
      return;
    }

    if (this.phase === 'login') return;

    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }

    this.keysDown.add(e.code);
    if (this.flyoverTimer > 0) this.flyoverTimer = 0;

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
      } else if (e.code === 'KeyS') {
        this.soundManager.playClick();
        this.phase = 'shop';
      } else if (e.code === 'KeyO') {
        this.soundManager.playClick();
        this.phase = 'settings';
      } else if (e.code === 'KeyL') {
        this.soundManager.playClick();
        this.phase = 'treasure';
      } else if (e.code === 'KeyJ') {
        this.soundManager.playClick();
        this.phase = 'card_game';
      } else if (e.code === 'KeyF') {
        this.soundManager.playClick();
        this.phase = 'farm';
      } else if (e.code === 'KeyM') {
        this.soundManager.playClick();
        this.phase = 'online_room';
        this.roomClient.connect();
        this.roomClient.syncProfile();
      }
      return;
    }

    if (
      this.phase === 'inventory' ||
      this.phase === 'blacksmith' ||
      this.phase === 'shop' ||
      this.phase === 'settings' ||
      this.phase === 'treasure' ||
      this.phase === 'card_game' ||
      this.phase === 'farm' ||
      this.phase === 'online_room'
    ) {
      if (e.code === 'Escape') {
        this.soundManager.playClick();
        this.phase = 'lobby';
        this.soundManager.startLobbyMusic();
      } else if (e.code === 'KeyB' || e.code === 'KeyI') {
        this.soundManager.playClick();
        this.phase = this.phase === 'inventory' ? 'lobby' : 'inventory';
      } else if (e.code === 'KeyR' || e.code === 'KeyK') {
        this.soundManager.playClick();
        this.phase = this.phase === 'blacksmith' ? 'lobby' : 'blacksmith';
      } else if (e.code === 'KeyS') {
        this.soundManager.playClick();
        this.phase = this.phase === 'shop' ? 'lobby' : 'shop';
      } else if (e.code === 'KeyO') {
        this.soundManager.playClick();
        this.phase = this.phase === 'settings' ? 'lobby' : 'settings';
      } else if (e.code === 'KeyL') {
        this.soundManager.playClick();
        this.phase = this.phase === 'treasure' ? 'lobby' : 'treasure';
      } else if (e.code === 'KeyJ') {
        this.soundManager.playClick();
        this.phase = this.phase === 'card_game' ? 'lobby' : 'card_game';
      } else if (e.code === 'KeyF') {
        this.soundManager.playClick();
        if (this.phase === 'farm') {
          this.clearFarmTouchPointers();
          this.farmUI?.endDrag();
          this.phase = 'lobby';
        } else {
          this.openFarmPhase();
        }
      } else if (e.code === 'Space' && this.phase === 'farm') {
        this.farmUI?.handleFishingTrigger();
      } else if (e.code === 'KeyM') {
        this.soundManager.playClick();
        if (this.phase === 'online_room') {
          this.phase = 'lobby';
        } else {
          this.phase = 'online_room';
          this.roomClient.connect();
        }
      }
      return;
    }

    if (this.phase === 'game_over') {
      if (e.code === 'KeyR' || e.code === 'Space') {
        this.soundManager.playClick();
        if (this.lobbyUI.config.mode === 'online_pvp' && this.roomClient.currentRoom) {
          this.roomClient.returnToRoomAfterMatch();
          this.lobbyUI.config.mode = 'ai_1v1';
          this.phase = 'online_room';
        } else {
          this.phase = 'lobby';
          this.soundManager.startLobbyMusic();
        }
      }
      return;
    }

    const cur = this.turnManager.getActiveCharacter();
    const isHumanTurn = this.isLocalControlAllowed(cur);

    if (this.phase === 'aiming' && isHumanTurn) {
      if (e.code === 'Digit1') {
        this.tryActivateItem(cur, 'plus_two', 'kích hoạt Đạn +2', '#F59E0B');
      } else if (e.code === 'Digit2') {
        this.tryActivateItem(cur, 'plus_one', 'kích hoạt Đạn +1', '#3B82F6');
      } else if (e.code === 'Digit3') {
        this.tryActivateItem(cur, 'three_way', 'kích hoạt 3 Tia', '#06B6D4');
      } else if (e.code === 'Digit4') {
        this.tryActivateItem(cur, 'dmg_50', 'kích hoạt +50% Sát thương', '#EF4444');
      } else if (e.code === 'Digit5') {
        this.tryActivateItem(cur, 'dmg_30', 'kích hoạt +30% Sát thương', '#F59E0B');
      } else if (e.code === 'Digit6') {
        this.tryActivateItem(cur, 'dmg_10', 'kích hoạt +10% Sát thương', '#10B981');
      } else if (e.code === 'KeyF') {
        this.tryActivateItem(cur, 'airplane', 'kích hoạt Máy bay giấy', '#3B82F6');
      } else if (e.code === 'KeyZ') {
        this.tryActivateItem(cur, 'heal', 'hồi 350 HP', '#22C55E');
      } else if (e.code === 'KeyX') {
        this.tryActivateItem(cur, 'freeze', 'nạp Đạn Băng', '#06B6D4');
      } else if (e.code === 'KeyC') {
        this.tryActivateItem(cur, 'invis', 'tàng hình 2 lượt', '#8B5CF6');
      } else if (e.code === 'KeyB') {
        this.tryActivateItem(cur, 'pow', 'BẬT NỘ KHÍ TỐI THƯỢNG!', '#EF4444');
      } else if (e.code === 'KeyP') {
        this.performPass(cur);
      } else if (e.code === 'KeyH') {
        this.focusOnMyCharacter(false);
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

  private performPass(cur: Character, fromRemote: boolean = false): void {
    this.addBattleLog('BỎ LƯỢT', `${cur.name} chọn bỏ qua lượt bắn`, '#94A3B8');
    if (this.lobbyUI.config.mode === 'online_pvp') {
      if (fromRemote) {
        // Máy khách chờ nhận 'turn_synced' từ server để chuyển đúng 1 lần duy nhất
        this.phase = 'resolving';
        return;
      }
      if (cur.id === this.roomClient.playerId) {
        this.roomClient.sendMatchAction({ kind: 'pass' });
        const nextCur = this.turnManager.nextTurn(this.itemSystem.activeCombo, true);
        this.itemSystem.resetCombo();
        this.phase = 'resolving';
        this.roomClient.sendMatchAction({
          kind: 'turn_done',
          nextActorId: nextCur.id,
          wind: this.turnManager.wind,
          snapshots: this.collectOnlineSnapshots()
        });
        return;
      }
    }

    const nextCur = this.turnManager.nextTurn(this.itemSystem.activeCombo, true);
    this.itemSystem.resetCombo();
    this.soundManager.playTurnStart(nextCur.team === 1);
    this.hudRenderer.notifyWindChanged();
  }

  private tryActivateItem(
    cur: Character,
    itemId: ItemId,
    logAction?: string,
    logColor: string = '#FACC15',
    fromRemote: boolean = false
  ): void {
    const ok = this.itemSystem.activateItem(cur, itemId);
    if (!ok) {
      if (!fromRemote) {
        const reason = this.itemSystem.getActivateFailureReason(cur, itemId);
        if (reason) {
          this.hudRenderer.showToast(reason, '#FCA5A5');
          this.mobileHudRenderer.showToast(reason, '#FCA5A5');
          this.soundManager.playTimerBeep();
        }
      }
      return;
    }

    if (!fromRemote && this.lobbyUI.config.mode === 'online_pvp' && cur.id === this.roomClient.playerId) {
      this.roomClient.sendMatchAction({ kind: 'use_item', itemId });
    }

    if (itemId === 'pow') {
      this.soundManager.playPOW();
    } else if (itemId === 'heal') {
      this.soundManager.playHeal();
      this.particleSystem.createHealEffect(cur.x, cur.y);
    } else {
      this.soundManager.playItemUse(itemId);
    }

    if (logAction) {
      this.addBattleLog(itemId === 'pow' ? 'POW' : 'ĐẠO CỤ', `${cur.name} ${logAction}`, logColor);
    }
  }

  private fireActiveShot(fromRemote: boolean = false): void {
    const cur = this.turnManager.getActiveCharacter();
    const finalPower = Math.max(5, Math.min(100, Math.round(this.chargingPower)));
    cur.power = finalPower;
    cur.lastPower = finalPower;
    cur.lastAngle = Math.round(cur.weaponAngle);

    this.addBattleLog('BẮN', `${cur.name} khai hỏa góc ${Math.round(cur.weaponAngle)}° lực ${finalPower}`, '#FDE047');
    this.replayLog.push({
      turn: this.turnManager.turnCount,
      actorId: cur.id,
      action: 'fire',
      angle: Math.round(cur.weaponAngle),
      power: finalPower
    });
    this.phase = 'firing';
    this.buildProjectileQueue();

    if (!fromRemote && this.lobbyUI.config.mode === 'online_pvp' && cur.id === this.roomClient.playerId) {
      const weaponDef = WEAPONS_DATA[cur.weaponId];
      const luk = cur.stats?.luk ?? 100;
      const critChance = Math.min(0.6, weaponDef.critChance + luk / 2500);
      this.pendingFireCrits = this.projectileQueue.map(() => this.matchRng.next() < critChance);
      this.roomClient.sendMatchAction({
        kind: 'fire',
        angle: cur.weaponAngle,
        trueAngle: cur.trueAngle,
        facing: cur.facing,
        power: finalPower,
        x: cur.x,
        y: cur.y,
        isCrits: this.pendingFireCrits
      });
    }

    this.dispatchProjectileQueue();
  }

  private buildProjectileQueue(): void {
    const combo = this.itemSystem.activeCombo;
    const cur = this.turnManager.getActiveCharacter();
    this.projectileQueue = [];

    let count = 1;
    if (combo.isPlusTwo) count = 3;
    else if (combo.isPlusOne) count = 2;

    let baseType: ProjectileType = 'normal';
    if (combo.isPOW) baseType = 'pow';
    else if (combo.isAirplane) baseType = 'airplane';
    else if (combo.isFreeze) baseType = 'freeze';

    // G1.1 Weapon POW Identity
    if (combo.isPOW && cur?.weaponId === 'thunder') {
      for (let i = 0; i < count; i++) {
        const delayMs = i * 240;
        this.projectileQueue.push(
          { type: 'pow', angleOffset: -5, delayMs },
          { type: 'pow', angleOffset: 0, delayMs },
          { type: 'pow', angleOffset: 5, delayMs }
        );
      }
      return;
    }

    if (combo.isPOW && cur?.weaponId === 'boomerang') {
      for (let i = 0; i < count; i++) {
        const delayMs = i * 260;
        this.projectileQueue.push(
          { type: 'pow', angleOffset: 0, delayMs },
          { type: 'pow', angleOffset: 2, delayMs: delayMs + 130 }
        );
      }
      return;
    }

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
    if (combo.isPOW && cur.weaponId === 'thunder') dmgMult *= 0.48;
    if (combo.isPOW && cur.weaponId === 'boomerang') dmgMult *= 0.62;
    if (combo.dmgBonusPercent > 0) dmgMult *= 1 + combo.dmgBonusPercent / 100;

    const barrel = cur.getBarrelPosition();
    const baseAngle = cur.trueAngle;
    const power = cur.power;
    const facing = cur.facing;

    const queue = [...this.projectileQueue];

    queue.forEach((item, idx) => {
      const tid = window.setTimeout(() => {
        // Dừng bắn các viên còn lại nếu trận đã kết thúc hoặc toàn bộ địch đã bị hạ giữa combo
        const enemiesAlive = this.characters.some((c) => c.isAlive && c.team !== cur.team);
        if (this.phase !== 'firing' || !cur.isAlive || !enemiesAlive) return;

        const finalAngleRad = ((baseAngle + item.angleOffset) * Math.PI) / 180;
        const vel = calculateLaunchVelocity(finalAngleRad, power, facing);

        // Tính chí mạng theo chỉ số May Mắn (LUK) với matchRng hoặc danh sách isCrits đồng bộ online
        const luk = cur.stats?.luk ?? 100;
        const critChance = Math.min(0.6, weaponDef.critChance + luk / 2500);
        const isCrit =
          this.pendingFireCrits.length > idx
            ? this.pendingFireCrits[idx]
            : this.matchRng.next() < critChance;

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
        cur.triggerMuzzleFlash();
        this.particleSystem.createMuzzleBlast(barrel.x, barrel.y, cur.trueAngle, item.type === 'pow');
        this.soundManager.playShoot(cur.weaponId, item.type === 'pow');
      }, item.delayMs);
      this.pendingTimeouts.push(tid);
    });

    const totalDuration = (queue[queue.length - 1]?.delayMs ?? 0) + 150;
    const doneTid = window.setTimeout(() => {
      this.isProcessingQueue = false;
    }, totalDuration);
    this.pendingTimeouts.push(doneTid);
  }

  public start(): void {
    this.isRunning = true;
    this.isPageHidden = typeof document !== 'undefined' ? document.hidden : false;
    this.lastTime = performance.now();
    this.lastRenderTime = 0;
    this.needsImmediateRender = true;
    if (this.phase === 'lobby') {
      this.soundManager.startLobbyMusic();
    }
    if (!this.isPageHidden && this.rafId === null) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  public stop(): void {
    this.isRunning = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.clearPendingTimeouts();
    this.soundManager.stopCharge();
    this.soundManager.stopMusic();
  }

  private loop = (curTime: number): void => {
    this.rafId = null;
    if (!this.isRunning || this.isPageHidden) return;

    const isStaticUi =
      this.phase === 'login' ||
      this.phase === 'inventory' ||
      this.phase === 'blacksmith' ||
      this.phase === 'shop' ||
      this.phase === 'settings' ||
      this.phase === 'treasure' ||
      this.phase === 'online_room' ||
      this.phase === 'game_over';

    // Cap 30fps cho màn hình tĩnh (đánh thức ngay khi có input) và ~60fps cho màn hình động / 120Hz
    const minFrameMs = isStaticUi ? 32 : 15;
    if (!this.needsImmediateRender && this.lastRenderTime > 0 && curTime - this.lastRenderTime < minFrameMs) {
      this.rafId = requestAnimationFrame(this.loop);
      return;
    }

    const dt = Math.min(0.05, Math.max(0, (curTime - this.lastTime) / 1000));
    this.lastTime = curTime;
    this.lastRenderTime = curTime;
    this.needsImmediateRender = false;

    this.update(dt);
    this.render();

    if (this.isRunning && !this.isPageHidden) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  };

  private update(dt: number): void {
    if (this.levelUpBannerTimer > 0) {
      this.levelUpBannerTimer = Math.max(0, this.levelUpBannerTimer - dt);
    }
    if (this.phase === 'card_game') {
      this.cardGameUI.tick(dt);
      return;
    }
    if (this.phase === 'farm') {
      if (!this.farmUI) return;
      const panSpeed = 320 * dt;
      if (this.keysDown.has('ArrowLeft') || this.keysDown.has('KeyA')) {
        this.farmUI.farm3d.panByScreenDelta(panSpeed, 0);
      }
      if (this.keysDown.has('ArrowRight') || this.keysDown.has('KeyD')) {
        this.farmUI.farm3d.panByScreenDelta(-panSpeed, 0);
      }
      if (this.keysDown.has('ArrowUp') || this.keysDown.has('KeyW')) {
        this.farmUI.farm3d.panByScreenDelta(0, panSpeed);
      }
      if (this.keysDown.has('ArrowDown')) {
        this.farmUI.farm3d.panByScreenDelta(0, -panSpeed);
      }
      this.farmUI.tick(dt);
      return;
    }

    if (
      this.phase === 'login' ||
      this.phase === 'lobby' ||
      this.phase === 'inventory' ||
      this.phase === 'blacksmith' ||
      this.phase === 'shop' ||
      this.phase === 'settings' ||
      this.phase === 'treasure' ||
      this.phase === 'online_room' ||
      this.phase === 'game_over'
    ) {
      return;
    }

    const settings = this.playerStore.getSettings();
    if (this.powZoomTimer > 0) {
      this.powZoomTimer = Math.max(0, this.powZoomTimer - dt);
    }
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      this.camera.update(dt);
      return;
    }

    this.camera.update(dt);

    const cur = this.turnManager.getActiveCharacter();
    const isBot = this.isBotControlled(cur);

    // 1. Giai đoạn ngắm bắn
    if (this.phase === 'aiming') {
      if (this.flyoverTimer > 0) {
        this.flyoverTimer = Math.max(0, this.flyoverTimer - dt);
        const startC = this.characters[this.characters.length - 1];
        const progress = 1 - this.flyoverTimer / 1.1;
        this.camera.setTarget(
          startC.x + (cur.x - startC.x) * progress,
          startC.y + (cur.y - startC.y) * progress
        );
      } else {
        const camTarget = this.getCameraTargetForAiming(cur);
        this.camera.setTarget(camTarget.x, camTarget.y);
      }

      if (!isBot) {
        if (this.isLocalControlAllowed(cur)) {
          let movedOrAimed = false;
          if (this.keysDown.has('ArrowLeft') || this.keysDown.has('KeyA') || this.heldHudAction === 'move_left') {
            cur.move(-1, dt, this.terrain);
            if (!settings.reducedMotion && Math.random() < 0.35) {
              this.particleSystem.createFootstepDust(cur.x, cur.y + cur.radius, cur.facing);
            }
            this.soundManager.playFootstep();
            movedOrAimed = true;
          } else if (this.keysDown.has('ArrowRight') || this.keysDown.has('KeyD') || this.heldHudAction === 'move_right') {
            cur.move(1, dt, this.terrain);
            if (!settings.reducedMotion && Math.random() < 0.35) {
              this.particleSystem.createFootstepDust(cur.x, cur.y + cur.radius, cur.facing);
            }
            this.soundManager.playFootstep();
            movedOrAimed = true;
          }

          if (this.keysDown.has('ArrowUp') || this.keysDown.has('KeyW') || this.heldHudAction === 'angle_up') {
            cur.adjustAngle(35 * dt, this.terrain);
            this.soundManager.playAngleTick();
            movedOrAimed = true;
          } else if (this.keysDown.has('ArrowDown') || this.keysDown.has('KeyS') || this.heldHudAction === 'angle_down') {
            cur.adjustAngle(-35 * dt, this.terrain);
            this.soundManager.playAngleTick();
            movedOrAimed = true;
          }
          if (movedOrAimed) {
            this.syncPoseThrottled(cur);
          }
        }

        const isTimeout = this.turnManager.updateTimer(dt, this.soundManager);
        if (isTimeout && this.isLocalControlAllowed(cur)) {
          this.performPass(cur);
        }
      } else {
        this.handleAITurn(cur, dt);
      }
    }

    // 2. Giai đoạn gồng lực
    if (this.phase === 'charging' && this.isCharging) {
      this.chargingPower += this.chargeDirection * 58 * dt;
      if (!settings.reducedMotion && Math.random() < 0.45) {
        this.particleSystem.createChargeAuraSpark(cur.x, cur.y, this.itemSystem.activeCombo.isPOW);
      }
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
          if (!settings.reducedMotion && Math.random() < 0.72) {
            this.particleSystem.createProjectileTrail(proj.x, proj.y, proj.weaponId, proj.type === 'pow');
          }
          proj.update(
            this.turnManager.wind,
            dt,
            this.terrain,
            this.characters,
            (hitPos) => {
              this.camera.setTarget(hitPos.x, hitPos.y);
              if (settings.screenShake) {
                let shakeForce = proj.craterRadiusX * 0.28;
                if (proj.type === 'pow') shakeForce = proj.craterRadiusX * 0.44;
                else if (proj.isCritical) shakeForce += 5;
                this.camera.triggerShake(shakeForce);
              }
              if ((proj.type === 'pow' || proj.isCritical) && !settings.reducedMotion) {
                this.hitStopTimer = 0.05;
                if (proj.type === 'pow') this.powZoomTimer = 0.28;
              }
              const mapSurface =
                this.lobbyUI.config.mapId === 'ancient_castle'
                  ? 'stone'
                  : proj.type === 'freeze'
                    ? 'ice'
                    : 'dirt';
              this.soundManager.playTerrainImpact(mapSurface);

              CombatSystem.handleExplosion(
                proj,
                hitPos,
                this.characters,
                this.terrain,
                this.particleSystem,
                this.soundManager,
                (ev) => {
                  const atkChar = this.characters.find((c) => c.id === ev.attackerId);
                  if (atkChar && atkChar.team === 1) {
                    this.battleStats.totalDamage += ev.damage;
                    this.battleStats.hits += 1;
                    if (ev.isCrit) this.battleStats.crits += 1;
                    this.playerStore.recordBattleHit(ev.damage, ev.isCrit);
                  }
                  if (ev.isFreeze) {
                    this.addBattleLog('BĂNG', `${ev.targetName} bị đóng băng 2 lượt!`, '#38BDF8');
                  } else if (ev.isCrit) {
                    this.addBattleLog('CRIT!', `${ev.targetName} nhận -${ev.damage} HP!`, '#FACC15');
                    this.announceAria(`Chí mạng ${ev.targetName} ${ev.damage} sát thương!`);
                  } else {
                    this.addBattleLog('TRÚNG', `${ev.targetName} mất -${ev.damage} HP`, '#F87171');
                  }
                }
              );
            }
          );

          if (!proj.isActive) {
            this.activeProjectiles.splice(i, 1);
          }
        }
      } else if (!this.isProcessingQueue) {
        this.phase = 'resolving';
        const isOnlinePassive =
          this.lobbyUI.config.mode === 'online_pvp' && cur?.id !== this.roomClient.playerId;
        const delayMs = isOnlinePassive ? 3200 : 900;
        const resTid = window.setTimeout(() => {
          this.resolveTurn();
        }, delayMs);
        this.pendingTimeouts.push(resTid);
      }
    }

    // 4. Cập nhật hạt & rơi hố
    this.particleSystem.update(dt);
    for (const char of this.characters) {
      char.updateFalling(this.terrain, dt);
      if (char.fellToDeath && !this.reportedFallDeathIds.has(char.id)) {
        this.reportedFallDeathIds.add(char.id);
        this.particleSystem.createWaterSplash(char.x, MAP_HEIGHT - 36);
        this.hudRenderer.showFallBanner(char.name);
        this.addBattleLog('RƠI HỐ', `${char.name} đã bị đào rơi vực tử thần!`, '#EF4444');
        this.announceAria(`${char.name} rơi xuống vực tử thần!`);
      }
    }

    // 5. Kiểm tra kết thúc trận đấu & Thưởng sau trận
    const winChar = this.turnManager.checkWinner();
    if (winChar) {
      this.winner = winChar;
      this.phase = 'game_over';
      this.syncDomAccessibility();
      this.soundManager.stopMusic();
      const myTeam = this.lobbyUI.config.mode === 'online_pvp'
        ? this.characters.find((c) => c.id === this.roomClient.playerId)?.team ?? 1
        : 1;
      const didWin = winChar.team === myTeam;
      if (didWin) {
        this.soundManager.playVictory();
      } else {
        this.soundManager.playDefeat();
      }
      this.lobbyUI.initBattleCards();

      if (this.lobbyUI.config.mode === 'online_pvp' && this.roomClient.currentRoom?.hostId === this.roomClient.playerId) {
        this.roomClient.sendMatchAction({ kind: 'match_over', winnerTeam: winChar.team });
      }
      const rewards = this.playerStore.addBattleRewards(didWin, this.lobbyUI.config.mode);
      if (this.lobbyUI.config.mode === 'pve_boss' && didWin) {
        const hpRatio = this.characters[0] ? this.characters[0].hp / this.characters[0].maxHp : 0;
        if (hpRatio >= 0.7) this.lobbyUI.lastBattleStars = 3;
        else if (hpRatio >= 0.35) this.lobbyUI.lastBattleStars = 2;
        else this.lobbyUI.lastBattleStars = 1;
        const bonusGold = this.lobbyUI.lastBattleStars * 500;
        this.playerStore.profile.gold += bonusGold;
        this.playerStore.save();
        rewards.gold += bonusGold;
      }
      this.playerStore.recordBattleResult(didWin);
      this.lobbyUI.lastBattleReward = rewards;
      this.lobbyUI.lastBattleStats = { ...this.battleStats };
      this.announceAria(`Trận đấu kết thúc! Người chiến thắng là ${winChar.name}`);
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

      for (const itemId of shot.recommendedItems) {
        if (this.itemSystem.activateItem(bot, itemId)) {
          if (itemId === 'pow') {
            this.soundManager.playPOW();
            this.addBattleLog('BOT POW', `${bot.name} kích hoạt POW!`, '#EF4444');
          } else if (itemId === 'heal') {
            this.soundManager.playHeal();
            this.addBattleLog('BOT', `${bot.name} dùng Hồi Máu`, '#22C55E');
          } else {
            this.soundManager.playItemUse(itemId);
          }
        }
      }

      this.phase = 'firing';
      this.buildProjectileQueue();
      this.dispatchProjectileQueue();
    }
  }

  private resolveTurn(): void {
    if (this.phase === 'game_over' || this.phase === 'lobby') return;

    this.aiTimer = 0;
    const prevActor = this.turnManager.getActiveCharacter();
    this.pendingFireCrits = [];
    const cur = this.turnManager.nextTurn(this.itemSystem.activeCombo, false);
    this.itemSystem.resetCombo();
    this.chargingPower = 0;
    this.phase = 'aiming';

    if (this.lobbyUI.config.mode === 'online_pvp' && prevActor?.id === this.roomClient.playerId) {
      this.phase = 'resolving';
      this.roomClient.sendMatchAction({
        kind: 'turn_done',
        nextActorId: cur.id,
        wind: this.turnManager.wind,
        snapshots: this.collectOnlineSnapshots()
      });
      return;
    }

    this.soundManager.playTurnStart(cur.team === 1);
    this.hudRenderer.notifyWindChanged();
    const wind = this.turnManager.wind;
    this.addBattleLog(
      'LƯỢT',
      `Tới lượt ${cur.name} | Gió: ${wind.speed.toFixed(1)} m/s (${wind.direction === 1 ? 'Phải' : 'Trái'})`,
      cur.team === 1 ? '#EF4444' : '#38BDF8'
    );
    this.announceAria(`Tới lượt ${cur.name}, gió ${wind.speed.toFixed(1)}`);
  }

  private render(): void {
    const ctx = this.ctx;
    const dpr = this.getEffectiveDpr();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

    if (this.phase === 'login') {
      this.loginUI.render(ctx);
      return;
    }

    if (this.phase === 'lobby') {
      if (this.isMobileUI()) {
        this.mobileLobbyUI.renderLobby(ctx, VIEWPORT_WIDTH, VIEWPORT_HEIGHT, this.soundManager.isMuted);
      } else {
        this.lobbyUI.renderLobby(ctx, VIEWPORT_WIDTH, VIEWPORT_HEIGHT, this.soundManager.isMuted);
      }
      this.renderLevelUpToast(ctx);
      return;
    }

    if (this.phase === 'inventory') {
      this.inventoryUI.render(ctx);
      this.renderLevelUpToast(ctx);
      return;
    }

    if (this.phase === 'blacksmith') {
      this.blacksmithUI.render(ctx);
      this.renderLevelUpToast(ctx);
      return;
    }

    if (this.phase === 'shop') {
      this.shopUI.render(ctx);
      this.renderLevelUpToast(ctx);
      return;
    }

    if (this.phase === 'settings') {
      this.settingsUI.render(ctx);
      return;
    }

    if (this.phase === 'treasure') {
      this.treasureUI.render(ctx);
      this.renderLevelUpToast(ctx);
      return;
    }

    if (this.phase === 'card_game') {
      this.cardGameUI.render(ctx);
      this.renderLevelUpToast(ctx);
      return;
    }

    if (this.phase === 'farm') {
      if (this.farmUI) {
        this.farmUI.render(ctx);
      } else {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
        drawBeveledPanel(ctx, VIEWPORT_WIDTH / 2 - 220, VIEWPORT_HEIGHT / 2 - 48, 440, 96, {
          theme: 'wood',
          radius: 14,
          borderWidth: 4
        });
        drawOutlinedText(ctx, 'Đang tải Nông Trại 3D...', VIEWPORT_WIDTH / 2, VIEWPORT_HEIGHT / 2 + 8, {
          font: `800 20px ${GUNNY_FONT}`,
          fill: '#FEF08A',
          stroke: '#2B180A',
          lineWidth: 3,
          align: 'center'
        });
      }
      this.renderLevelUpToast(ctx);
      return;
    }

    if (this.phase === 'online_room') {
      this.roomLobbyUI.render(ctx);
      this.renderLevelUpToast(ctx);
      return;
    }

    const settings = this.playerStore.getSettings();

    // Render Camera World
    ctx.save();
    if (this.powZoomTimer > 0 && !settings.reducedMotion) {
      const z = 1 + (this.powZoomTimer / 0.28) * 0.05;
      ctx.translate(VIEWPORT_WIDTH / 2, VIEWPORT_HEIGHT / 2);
      ctx.scale(z, z);
      ctx.translate(-VIEWPORT_WIDTH / 2, -VIEWPORT_HEIGHT / 2);
    }
    const shake = settings.screenShake ? this.camera.getShakeOffset() : { x: 0, y: 0 };
    ctx.translate(-this.camera.x + shake.x, -this.camera.y + shake.y);

    this.renderMapBackground(ctx, this.lobbyUI.config.mapId);
    if (settings.ambientWind) {
      this.renderAmbientWind(ctx);
    }
    this.terrain.getContext();
    ctx.drawImage(this.terrain.getCanvas(), 0, 0);

    const cur = this.turnManager.getActiveCharacter();
    const canLocalAim = cur ? this.isLocalControlAllowed(cur) : false;
    if (settings.trajectoryPreview && (this.phase === 'aiming' || this.phase === 'charging') && cur && canLocalAim) {
      this.renderAimPreview(ctx, cur);
    }

    this.particleSystem.render(ctx);
    this.particleSystem.renderWindParticles(
      ctx,
      this.turnManager.wind.speed,
      this.turnManager.wind.direction,
      this.camera.x,
      VIEWPORT_WIDTH,
      VIEWPORT_HEIGHT,
      settings.reducedMotion
    );
    const viewerTeam = this.getViewerTeam();
    const myChar = this.getLocalCharacter();
    for (const c of this.characters) {
      c.render(
        ctx,
        c.id === cur.id,
        c.team === viewerTeam,
        c.id === cur.id && this.isCharging,
        viewerTeam,
        c.id === myChar?.id,
        c.id === cur.id && canLocalAim
      );
    }

    for (const p of this.activeProjectiles) {
      p.render(ctx);
    }

    // Vẽ biển nước / vực sâu tử thần ở đáy bản đồ (Water / Abyss Hazard)
    this.renderBottomHazard(ctx, this.lobbyUI.config.mapId);

    ctx.restore();

    // Chớp sáng vụ nổ POW/Crit (Screen Flash trước HUD để không làm mờ giao diện)
    this.particleSystem.renderScreenFlash(ctx, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

    // Render HUD (tách riêng Mobile vs PC, phân rõ Phe Ta / Phe Địch theo Client)
    if (this.isMobileUI()) {
      this.mobileHudRenderer.render(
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
        this.battleLogs,
        this.soundManager.isMuted,
        viewerTeam
      );
    } else {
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
        this.battleLogs,
        this.soundManager.isMuted,
        viewerTeam
      );
    }

    if (this.phase === 'game_over' && this.winner) {
      this.lobbyUI.renderGameOver(ctx, VIEWPORT_WIDTH, VIEWPORT_HEIGHT, this.winner, this.winner.team === viewerTeam);
    }
    this.renderLevelUpToast(ctx);
  }

  private renderLevelUpToast(ctx: CanvasRenderingContext2D): void {
    if (this.levelUpBannerTimer <= 0 || !this.levelUpBannerText) return;
    const alpha = Math.min(1, this.levelUpBannerTimer * 1.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    const bw = 640;
    const bh = 46;
    const bx = (VIEWPORT_WIDTH - bw) / 2;
    const by = 86;
    drawBeveledPanel(ctx, bx, by, bw, bh, { theme: 'royal', radius: 10, borderWidth: 3 });
    drawOutlinedText(ctx, this.levelUpBannerText, VIEWPORT_WIDTH / 2, by + 29, {
      font: `800 14px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 3,
      align: 'center'
    });
    ctx.restore();
  }

  private renderAimPreview(ctx: CanvasRenderingContext2D, char: Character): void {
    const weapon = WEAPONS_DATA[char.weaponId];
    const combo = this.itemSystem.activeCombo;
    const fallbackPreviewPower = char.lastPower ?? 50;
    const previewPower = this.phase === 'charging' ? Math.max(5, this.chargingPower) : fallbackPreviewPower;
    const barrel = char.getBarrelPosition();

    let blastRadius = weapon.craterRadiusX;
    if (combo.isPOW) blastRadius = weapon.craterRadiusX * 1.4;
    else if (combo.isFreeze) blastRadius = 65;
    else if (combo.isAirplane) blastRadius = 26;

    const offsets = combo.isThreeWay ? [-4, 0, 4] : [0];
    const wind = this.turnManager.wind;
    const cacheKey = [
      char.id,
      Math.round(char.x * 10),
      Math.round(char.y * 10),
      Math.round(char.trueAngle * 100),
      Math.round(previewPower * 10),
      char.facing,
      char.weaponId,
      wind.speed,
      wind.direction,
      blastRadius,
      combo.isThreeWay ? 1 : 0,
      this.terrain.version,
      this.characters.map((c) => `${c.id}:${c.isAlive ? 1 : 0}:${Math.round(c.x)}:${Math.round(c.y)}`).join(',')
    ].join('|');

    let entries = this.aimPreviewCache?.key === cacheKey ? this.aimPreviewCache.entries : null;
    if (!entries) {
      const solidCheck = (px: number, py: number) => this.terrain.isSolid(px, py);
      entries = offsets.map((offsetDeg) => {
        const trueAngleRad = ((char.trueAngle + offsetDeg) * Math.PI) / 180;
        return {
          offsetDeg,
          preview: computeTrajectoryPreview(
            barrel,
            { id: char.id, team: char.team, x: char.x, y: char.y },
            trueAngleRad,
            previewPower,
            char.facing,
            wind,
            weapon.windMultiplier,
            blastRadius,
            solidCheck,
            this.characters,
            { width: MAP_WIDTH, height: MAP_HEIGHT }
          )
        };
      });
      this.aimPreviewCache = { key: cacheKey, entries };
    }

    for (const { offsetDeg, preview } of entries) {

      if (preview.points.length < 2) continue;

      let rayColor = 'rgba(125, 211, 252, 0.78)';
      let ringColor = '#4ADE80';
      if (preview.status === 'hit') {
        rayColor = 'rgba(248, 113, 113, 0.92)';
        ringColor = '#EF4444';
      } else if (preview.status === 'self_danger') {
        rayColor = 'rgba(251, 146, 60, 0.9)';
        ringColor = '#F97316';
      } else if (preview.status === 'near') {
        rayColor = 'rgba(253, 224, 71, 0.9)';
        ringColor = '#FACC15';
      }

      ctx.save();
      ctx.setLineDash([4, 7]);
      ctx.lineCap = 'round';
      ctx.lineWidth = offsetDeg === 0 ? 2.2 : 1.5;
      ctx.strokeStyle = rayColor;
      ctx.beginPath();
      ctx.moveTo(preview.points[0].x, preview.points[0].y);
      for (let i = 1; i < preview.points.length; i++) {
        ctx.lineTo(preview.points[i].x, preview.points[i].y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      const landing = preview.landingPoint;
      if (offsetDeg === 0) {
        // Vùng bán kính nổ dự kiến mờ tại điểm rơi
        ctx.beginPath();
        ctx.arc(landing.x, landing.y, blastRadius, 0, Math.PI * 2);
        ctx.fillStyle = combo.isFreeze ? 'rgba(56, 189, 248, 0.14)' : 'rgba(249, 115, 22, 0.14)';
        ctx.fill();
        ctx.strokeStyle = combo.isFreeze ? '#38BDF8' : ringColor;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 5]);
        ctx.stroke();
        ctx.setLineDash([]);

        const pulse = 7 + Math.sin(Date.now() / 100) * 2;
        ctx.beginPath();
        ctx.arc(landing.x, landing.y, pulse, 0, Math.PI * 2);
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 2;
        ctx.stroke();

        let multLabel = '';
        if (combo.isPlusTwo) multLabel = ' (x3)';
        else if (combo.isPlusOne) multLabel = ' (x2)';
        const label = `${Math.round(previewPower)} LỰC${multLabel} • ${preview.distanceScreens} KHÚC • ${preview.flightTimeSec}s`;
        ctx.font = `800 11.5px ${GUNNY_FONT}`;
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#2B180A';
        ctx.lineWidth = 3;
        ctx.strokeText(label, landing.x, landing.y - pulse - 14);
        ctx.fillStyle = ringColor === '#EF4444' ? '#FCA5A5' : '#FEF08A';
        ctx.fillText(label, landing.x, landing.y - pulse - 14);
      } else {
        ctx.beginPath();
        ctx.arc(landing.x, landing.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = ringColor;
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderAmbientWind(ctx: CanvasRenderingContext2D): void {
    const wind = this.turnManager.wind;
    if (wind.speed <= 0.1) return;

    ctx.save();
    const now = Date.now();
    const speedPx = (45 + wind.speed * 55) * wind.direction;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';

    for (let i = 0; i < 14; i++) {
      const seedX = (i * 157) % MAP_WIDTH;
      const y = 70 + ((i * 53) % 440);
      const rawX = (seedX + (now / 1000) * speedPx) % MAP_WIDTH;
      const x = rawX < 0 ? rawX + MAP_WIDTH : rawX;
      const len = (18 + wind.speed * 6) * wind.direction;

      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len * 0.5, y - 3, x + len, y + 1);
      ctx.stroke();
    }
    ctx.restore();
  }

  private getOrBuildStaticMapBackground(mapId: string): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    if (this.mapBgCache && this.mapBgCache.mapId === mapId) {
      return this.mapBgCache.canvas;
    }
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = MAP_WIDTH;
    bgCanvas.height = MAP_HEIGHT;
    const bctx = bgCanvas.getContext('2d');
    if (!bctx) return null;

    if (mapId === 'chicken_island') {
      const skyGrad = bctx.createLinearGradient(0, 0, 0, MAP_HEIGHT);
      skyGrad.addColorStop(0, '#0284c7');
      skyGrad.addColorStop(0.55, '#38bdf8');
      skyGrad.addColorStop(1, '#bae6fd');
      bctx.fillStyle = skyGrad;
      bctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

      const sunGrad = bctx.createRadialGradient(300, 120, 20, 300, 120, 140);
      sunGrad.addColorStop(0, 'rgba(254, 249, 195, 0.9)');
      sunGrad.addColorStop(0.35, 'rgba(253, 224, 71, 0.4)');
      sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      bctx.fillStyle = sunGrad;
      bctx.beginPath();
      bctx.arc(300, 120, 140, 0, Math.PI * 2);
      bctx.fill();

      const drawFloatingIsland = (ix: number, iy: number, rx: number, ry: number) => {
        bctx.fillStyle = 'rgba(14, 116, 144, 0.32)';
        bctx.beginPath();
        bctx.ellipse(ix, iy, rx, ry, 0, 0, Math.PI * 2);
        bctx.fill();
        bctx.fillStyle = 'rgba(34, 197, 94, 0.38)';
        bctx.beginPath();
        bctx.ellipse(ix, iy - ry * 0.45, rx * 0.88, ry * 0.35, 0, 0, Math.PI * 2);
        bctx.fill();
      };
      drawFloatingIsland(550, 320, 180, 48);
      drawFloatingIsland(1450, 280, 160, 44);
    } else if (mapId === 'ancient_castle') {
      const nightGrad = bctx.createLinearGradient(0, 0, 0, MAP_HEIGHT);
      nightGrad.addColorStop(0, '#090d16');
      nightGrad.addColorStop(0.5, '#1e1b4b');
      nightGrad.addColorStop(1, '#312e81');
      bctx.fillStyle = nightGrad;
      bctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

      const moonX = 1450;
      const moonY = 160;
      const moonHalo = bctx.createRadialGradient(moonX, moonY, 30, moonX, moonY, 120);
      moonHalo.addColorStop(0, 'rgba(254, 240, 138, 0.5)');
      moonHalo.addColorStop(0.6, 'rgba(250, 204, 21, 0.16)');
      moonHalo.addColorStop(1, 'rgba(250, 204, 21, 0)');
      bctx.fillStyle = moonHalo;
      bctx.beginPath();
      bctx.arc(moonX, moonY, 120, 0, Math.PI * 2);
      bctx.fill();

      bctx.beginPath();
      bctx.arc(moonX, moonY, 65, 0, Math.PI * 2);
      bctx.fillStyle = '#FEF08A';
      bctx.fill();

      const drawSpire = (sx: number, topY: number, tipY: number) => {
        bctx.fillStyle = 'rgba(15, 23, 42, 0.68)';
        bctx.beginPath();
        bctx.moveTo(sx, MAP_HEIGHT);
        bctx.lineTo(sx, topY);
        bctx.lineTo(sx + 30, tipY);
        bctx.lineTo(sx + 60, topY);
        bctx.lineTo(sx + 60, MAP_HEIGHT);
        bctx.fill();

        bctx.fillStyle = 'rgba(250, 204, 21, 0.45)';
        bctx.fillRect(sx + 23, topY + 25, 14, 22);
      };
      drawSpire(350, 360, 285);
      drawSpire(750, 380, 305);
      drawSpire(1180, 350, 270);
    } else {
      const sunsetGrad = bctx.createLinearGradient(0, 0, 0, MAP_HEIGHT);
      sunsetGrad.addColorStop(0, '#9a3412');
      sunsetGrad.addColorStop(0.4, '#ea580c');
      sunsetGrad.addColorStop(0.75, '#f59e0b');
      sunsetGrad.addColorStop(1, '#fef08a');
      bctx.fillStyle = sunsetGrad;
      bctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

      const sunX = 850;
      const sunY = 360;
      const sunHalo = bctx.createRadialGradient(sunX, sunY, 30, sunX, sunY, 150);
      sunHalo.addColorStop(0, 'rgba(254, 240, 138, 0.65)');
      sunHalo.addColorStop(0.5, 'rgba(249, 115, 22, 0.3)');
      sunHalo.addColorStop(1, 'rgba(249, 115, 22, 0)');
      bctx.fillStyle = sunHalo;
      bctx.beginPath();
      bctx.arc(sunX, sunY, 150, 0, Math.PI * 2);
      bctx.fill();

      bctx.beginPath();
      bctx.arc(sunX, sunY, 80, 0, Math.PI * 2);
      bctx.fillStyle = '#FEF08A';
      bctx.fill();

      bctx.fillStyle = 'rgba(120, 53, 15, 0.28)';
      bctx.beginPath();
      bctx.moveTo(0, MAP_HEIGHT);
      bctx.lineTo(0, 440);
      bctx.quadraticCurveTo(500, 340, 1000, 430);
      bctx.quadraticCurveTo(1500, 360, MAP_WIDTH, 430);
      bctx.lineTo(MAP_WIDTH, MAP_HEIGHT);
      bctx.closePath();
      bctx.fill();

      bctx.fillStyle = 'rgba(120, 53, 15, 0.42)';
      bctx.beginPath();
      bctx.moveTo(0, MAP_HEIGHT);
      bctx.lineTo(0, 500);
      bctx.quadraticCurveTo(450, 400, 900, 470);
      bctx.quadraticCurveTo(1450, 410, MAP_WIDTH, 480);
      bctx.lineTo(MAP_WIDTH, MAP_HEIGHT);
      bctx.closePath();
      bctx.fill();
    }

    this.mapBgCache = { mapId, canvas: bgCanvas };
    return bgCanvas;
  }

  private renderMapBackground(ctx: CanvasRenderingContext2D, mapId: string): void {
    const cached = this.getOrBuildStaticMapBackground(mapId);
    if (cached) {
      ctx.drawImage(cached, 0, 0);
    }
    const now = Date.now();
    if (mapId === 'chicken_island') {
      const drift = (now / 45) % MAP_WIDTH;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      this.drawCloud(ctx, (320 + drift) % (MAP_WIDTH + 180) - 90, 150, 60);
      this.drawCloud(ctx, (1150 + drift * 0.7) % (MAP_WIDTH + 180) - 90, 180, 75);
      this.drawCloud(ctx, (1750 + drift * 0.5) % (MAP_WIDTH + 180) - 90, 140, 55);
    } else if (mapId === 'ancient_castle') {
      for (let s = 0; s < 35; s++) {
        const sx = (s * 197) % MAP_WIDTH;
        const sy = 35 + ((s * 89) % 340);
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(now / 600 + s));
        ctx.fillStyle = `rgba(254, 249, 195, ${tw})`;
        ctx.beginPath();
        ctx.arc(sx, sy, (s % 2) + 1, 0, Math.PI * 2);
        ctx.fill();
      }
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
