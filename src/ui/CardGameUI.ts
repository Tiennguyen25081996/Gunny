import { PlayerStore } from '../systems/PlayerStore';
import { CardGameSession, PlayingCard, evaluateHand } from '../systems/CardGameSystem';
import {
  TienLenSession,
  canBeatTLMN,
  classifyTLMNCombo,
  findBestTLMNPlay
} from '../systems/TienLenSystem';
import { RoomClient } from '../network/RoomClient';
import { TLMNRoomSnapshot } from '../network/roomProtocol';
import { UIAssetManager } from './uiAssets';
import { SoundManager } from '../core/SoundManager';
import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT } from '../physics/constants';
import {
  GUNNY_FONT,
  GUNNY_NUM_FONT,
  isPointInRect,
  drawBeveledPanel,
  drawRibbonBanner,
  drawGlossyButton,
  drawOutlinedText,
  drawGunnyChicken
} from './GunnyTheme';

interface TLMNParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vRot: number;
  life: number;
  maxLife: number;
}

const BET_PRESETS = [
  { amount: 0, label: 'MIỄN PHÍ' },
  { amount: 200, label: '200' },
  { amount: 500, label: '500' },
  { amount: 1000, label: '1,000' },
  { amount: 2500, label: '2,500' }
];

/**
 * CardGameUI.ts - Sòng Bài Vua Gà (2 Tab: Xì Dách 21 & Tiến Lên Miền Nam):
 * - Tab 1: Xì Dách (Blackjack) cược Miễn Phí hoặc 200..2,500 Vàng.
 * - Tab 2: Tiến Lên Miền Nam 4 tụ có Danh Sách Phòng & Mức Cược (0..5,000 Vàng), Gợi Ý, Chặt Heo.
 */
export class CardGameUI {
  private store: PlayerStore;
  private assetManager: UIAssetManager;
  private sounds: SoundManager;
  public roomClient: RoomClient;
  public activeGame: 'xidach' | 'tienlen' = 'xidach';
  public session: CardGameSession;
  public tienLen: TienLenSession;
  public tlmnStats = { played: 0, won: 0, netGold: 0 };
  public selectedTLMNIndices: Set<number> = new Set();
  public localTLMNHint: string = '';
  public tlmnShowResultOverlay: boolean = false;
  public tlmnEffectTimer: number = 0;
  public tlmnEffectWon: boolean = false;
  private lastResolvedRoundKey: string = '';
  private tlmnParticles: TLMNParticle[] = [];
  public hoverX: number = -1;
  public hoverY: number = -1;

  constructor(sounds: SoundManager, roomClient?: RoomClient) {
    this.store = PlayerStore.getInstance();
    this.assetManager = UIAssetManager.getInstance();
    this.sounds = sounds;
    this.roomClient = roomClient ?? new RoomClient();
    this.roomClient.onTLMNRoomUpdated = (room, goldDelta) => {
      this.syncTLMNRoomState(room, goldDelta);
    };
    this.roomClient.onTLMNForfeitLose = (penaltyGold, message) => {
      this.tlmnStats.played += 1;
      this.tlmnStats.netGold -= penaltyGold;
      this.selectedTLMNIndices.clear();
      this.tlmnShowResultOverlay = false;
      this.localTLMNHint = message;
      this.sounds.playDefeat();
    };
    this.session = new CardGameSession(this.store);
    this.tienLen = new TienLenSession(this.store);
  }

  public syncTLMNRoomState(room: TLMNRoomSnapshot | null, goldDelta?: number): void {
    if (!room) {
      this.tlmnShowResultOverlay = false;
      this.tlmnEffectTimer = 0;
      this.tlmnParticles = [];
      this.lastResolvedRoundKey = '';
      return;
    }

    if (room.status === 'waiting') {
      this.tlmnShowResultOverlay = false;
      this.tlmnEffectTimer = 0;
      this.tlmnParticles = [];
      return;
    }

    if (room.status === 'playing') {
      this.tlmnShowResultOverlay = false;
      this.tlmnEffectTimer = 0;
      this.tlmnParticles = [];
      return;
    }

    if (room.status === 'resolved' && room.winnerId) {
      const roundKey = `${room.id}_${room.roundId ?? 0}_${room.winnerId}_${room.forfeitWin ? 'ff' : 'play'}`;
      if (this.lastResolvedRoundKey !== roundKey) {
        this.lastResolvedRoundKey = roundKey;
        this.selectedTLMNIndices.clear();
        this.localTLMNHint = '';
        this.tlmnShowResultOverlay = true;
        this.tlmnEffectWon = room.winnerId === this.roomClient.playerId;
        this.tlmnEffectTimer = 4.5;

        this.tlmnStats.played += 1;
        const myRes = room.roundResults?.find((r) => r.id === this.roomClient.playerId);
        if (this.tlmnEffectWon) {
          this.tlmnStats.won += 1;
          this.tlmnStats.netGold += myRes?.goldDelta ?? goldDelta ?? room.winPrize;
          this.sounds.playVictory();
        } else {
          this.tlmnStats.netGold += myRes?.goldDelta ?? -room.betGold;
          this.sounds.playDefeat();
        }
        this.spawnTLMNResultParticles(this.tlmnEffectWon);
      }
    }
  }

  private spawnTLMNResultParticles(won: boolean): void {
    if (this.store.getSettings().reducedMotion) {
      this.tlmnParticles = [];
      return;
    }
    const palette = won
      ? ['#FACC15', '#FEF08A', '#4ADE80', '#38BDF8', '#FB923C']
      : ['#EF4444', '#94A3B8', '#64748B', '#F87171'];
    const particles: TLMNParticle[] = [];
    for (let i = 0; i < 36; i++) {
      const spreadX = 180 + Math.random() * 840;
      const startY = won ? 160 + Math.random() * 140 : 120 + Math.random() * 80;
      particles.push({
        x: spreadX,
        y: startY,
        vx: (Math.random() - 0.5) * (won ? 180 : 60),
        vy: won ? -90 - Math.random() * 130 : 45 + Math.random() * 75,
        size: won ? 5 + Math.random() * 5 : 3 + Math.random() * 3,
        color: palette[i % palette.length],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 8,
        life: 0,
        maxLife: 2.2 + Math.random() * 1.4
      });
    }
    this.tlmnParticles = particles;
  }

  public tick(dt: number): void {
    if (this.activeGame === 'tienlen' && this.roomClient.tlmnCurrentRoom) {
      this.syncTLMNRoomState(this.roomClient.tlmnCurrentRoom);
    }

    if (this.tlmnEffectTimer > 0) {
      this.tlmnEffectTimer = Math.max(0, this.tlmnEffectTimer - dt);
    }

    if (this.tlmnParticles.length > 0) {
      for (let i = this.tlmnParticles.length - 1; i >= 0; i--) {
        const p = this.tlmnParticles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          this.tlmnParticles.splice(i, 1);
          continue;
        }
        p.vy += (this.tlmnEffectWon ? 240 : 90) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotation += p.vRot * dt;
      }
    }
  }

  public setHover(x: number, y: number): void {
    this.hoverX = x;
    this.hoverY = y;
  }

  private isHover(x: number, y: number, w: number, h: number): boolean {
    return isPointInRect(this.hoverX, this.hoverY, x, y, w, h);
  }

  public isPointInteractive(x: number, y: number): boolean {
    const pw = 900;
    const ph = 540;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;
    if (isPointInRect(x, y, px + pw - 42, py + 12, 30, 30)) return true;
    if (isPointInRect(x, y, px + 24, py + 42, 340, 32)) return true;
    return isPointInRect(x, y, px + 24, py + 76, pw - 48, ph - 94);
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 6, 3, 0.82)';
    ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

    const pw = 900;
    const ph = 540;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;

    drawBeveledPanel(ctx, px, py, pw, ph, { theme: 'wood', radius: 14, rivets: true, borderWidth: 7 });
    drawRibbonBanner(ctx, px + pw / 2, py - 14, 420, 42, 'SÒNG BÀI VUA GÀ • KIẾM VÀNG', 'gold');

    const closeX = px + pw - 42;
    const closeY = py + 12;
    drawGlossyButton(ctx, closeX, closeY, 30, 30, {
      theme: 'red',
      iconKey: 'icon_close',
      assetManager: this.assetManager,
      hovered: this.isHover(closeX, closeY, 30, 30),
      radius: 8
    });

    // 2 Tab chuyển game: Xì Dách vs Tiến Lên Miền Nam
    const tabs: { id: 'xidach' | 'tienlen'; label: string }[] = [
      { id: 'xidach', label: '1. XÌ DÁCH (21)' },
      { id: 'tienlen', label: '2. TIẾN LÊN MIỀN NAM' }
    ];
    tabs.forEach((t, idx) => {
      const tx = px + 24 + idx * 172;
      const ty = py + 42;
      const isAct = this.activeGame === t.id;
      drawGlossyButton(ctx, tx, ty, 164, 30, {
        theme: isAct ? 'gold' : 'slate',
        label: t.label,
        hovered: this.isHover(tx, ty, 164, 30),
        fontSize: 11.5,
        radius: 6
      });
    });

    // Hiển thị Vàng bên phải
    this.assetManager.drawIcon(ctx, 'gold_coin', px + pw - 210, py + 44, 24, 24);
    drawOutlinedText(ctx, `Vàng: ${this.store.profile.gold.toLocaleString()}`, px + pw - 28, py + 61, {
      font: `800 15px ${GUNNY_NUM_FONT}`,
      fill: '#FACC15',
      stroke: '#2B180A',
      lineWidth: 2.5,
      align: 'right'
    });

    if (this.activeGame === 'xidach') {
      this.renderXiDach(ctx, px, py, pw);
    } else if (!this.roomClient.tlmnCurrentRoom) {
      this.renderTLMNRoomBrowser(ctx, px + 24, py + 82, pw - 48, ph - 102);
    } else {
      this.renderTLMNTable(ctx, px + 24, py + 82, pw - 48, ph - 102);
    }

    ctx.restore();
  }

  private renderXiDach(ctx: CanvasRenderingContext2D, px: number, py: number, pw: number): void {
    const netPrefix = this.session.stats.netGold >= 0 ? '+' : '';
    drawOutlinedText(
      ctx,
      `Ván: ${this.session.stats.played} • Thắng: ${this.session.stats.won} • Lời/Lỗ: ${netPrefix}${this.session.stats.netGold.toLocaleString()}`,
      px + pw - 235,
      py + 61,
      {
        font: `700 12px ${GUNNY_FONT}`,
        fill: this.session.stats.netGold >= 0 ? '#4ADE80' : '#FCA5A5',
        stroke: '#2B180A',
        lineWidth: 2.2,
        align: 'right'
      }
    );

    const tableX = px + 24;
    const tableY = py + 78;
    const tableW = 610;
    const tableH = 342;

    const feltGrad = ctx.createRadialGradient(
      tableX + tableW / 2,
      tableY + tableH / 2,
      20,
      tableX + tableW / 2,
      tableY + tableH / 2,
      340
    );
    feltGrad.addColorStop(0, '#166534');
    feltGrad.addColorStop(0.7, '#14532D');
    feltGrad.addColorStop(1, '#052E16');
    ctx.fillStyle = feltGrad;
    ctx.beginPath();
    ctx.roundRect(tableX, tableY, tableW, tableH, 14);
    ctx.fill();
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(253, 224, 71, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tableX + tableW / 2, tableY + 20, 210, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();

    drawGunnyChicken(ctx, tableX + 52, tableY + 52, 0.72);

    const hideDealerHole = this.session.status === 'playing';
    let dealerScoreLabel = 'Chờ chia';
    if (this.session.dealerCards.length > 0) {
      dealerScoreLabel = hideDealerHole ? 'Bài Úp (??)' : evaluateHand(this.session.dealerCards).label;
    }

    drawOutlinedText(ctx, `VUA GÀ (CÁI): ${dealerScoreLabel}`, tableX + 104, tableY + 34, {
      font: `800 13.5px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#052E16',
      lineWidth: 2.5
    });
    this.renderCardRow(ctx, this.session.dealerCards, tableX + 104, tableY + 48, hideDealerHole);

    const playerScoreLabel =
      this.session.playerCards.length === 0 ? 'Chờ chia' : evaluateHand(this.session.playerCards).label;
    drawOutlinedText(ctx, `BÀI CỦA BẠN: ${playerScoreLabel}`, tableX + 104, tableY + 188, {
      font: `800 14px ${GUNNY_FONT}`,
      fill: '#7DD3FC',
      stroke: '#052E16',
      lineWidth: 2.5
    });
    this.renderCardRow(ctx, this.session.playerCards, tableX + 104, tableY + 202, false);

    let msgColor = '#FEF08A';
    if (this.session.outcome === 'win' || this.session.outcome === 'blackjack') msgColor = '#4ADE80';
    else if (this.session.outcome === 'lose') msgColor = '#FCA5A5';
    drawOutlinedText(ctx, this.session.message, tableX + tableW / 2, tableY + tableH - 16, {
      font: `800 12.5px ${GUNNY_FONT}`,
      fill: msgColor,
      stroke: '#052E16',
      lineWidth: 2.5,
      align: 'center'
    });

    const ruleX = tableX + tableW + 14;
    const ruleW = pw - 48 - tableW - 14;
    drawBeveledPanel(ctx, ruleX, tableY, ruleW, tableH, { theme: 'parchment', radius: 10, borderWidth: 4 });
    drawOutlinedText(ctx, 'LUẬT XÌ DÁCH (21)', ruleX + ruleW / 2, tableY + 24, {
      font: `800 14px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#7C2D12',
      lineWidth: 3,
      align: 'center'
    });

    const rules = [
      '• Mục tiêu: Tổng điểm <= 21 & cao hơn Cái.',
      '• Lá A tính 11 hoặc 1; J/Q/K tính 10.',
      '• Xì Bàng (A+A) > Xì Dách (A+10/J/Q/K).',
      '• Ngũ Linh (5 lá <= 21) thắng thưởng x1.5!',
      '• Vua Gà rút tới khi >= 17 điểm.',
      '• Bàn Miễn Phí: thắng nhận +150 Vàng,',
      '  thua không mất Vàng (cày lại vốn!).'
    ];
    ctx.font = `700 11.5px ${GUNNY_FONT}`;
    ctx.fillStyle = '#451A03';
    ctx.textAlign = 'left';
    rules.forEach((line, idx) => {
      ctx.fillText(line, ruleX + 12, tableY + 56 + idx * 32);
    });

    const ctrlY = tableY + tableH + 14;
    const isPlaying = this.session.status === 'playing';

    ctx.font = `800 12.5px ${GUNNY_FONT}`;
    ctx.fillStyle = '#FEF08A';
    ctx.textAlign = 'left';
    ctx.fillText('MỨC CƯỢC:', px + 26, ctrlY + 22);

    BET_PRESETS.forEach((b, idx) => {
      const bx = px + 114 + idx * 72;
      const sel = this.session.selectedBet === b.amount;
      drawGlossyButton(ctx, bx, ctrlY, 66, 36, {
        theme: sel ? 'gold' : 'slate',
        label: b.label,
        hovered: !isPlaying && this.isHover(bx, ctrlY, 66, 36),
        fontSize: 11,
        radius: 6
      });
    });

    const actX = px + 492;
    if (!isPlaying) {
      const btnText =
        this.session.selectedBet === 0
          ? 'CHIA BÀI MIỄN PHÍ (+150 VÀNG)'
          : `CHIA BÀI (${this.session.selectedBet.toLocaleString()} VÀNG)`;
      drawGlossyButton(ctx, actX, ctrlY - 2, 382, 42, {
        theme: 'green',
        label: btnText,
        hovered: this.isHover(actX, ctrlY - 2, 382, 42),
        fontSize: 14,
        radius: 8
      });
    } else {
      drawGlossyButton(ctx, actX, ctrlY - 2, 122, 42, {
        theme: 'blue',
        label: 'RÚT BÀI',
        hovered: this.isHover(actX, ctrlY - 2, 122, 42),
        fontSize: 13.5,
        radius: 8
      });
      drawGlossyButton(ctx, actX + 130, ctrlY - 2, 122, 42, {
        theme: 'orange',
        label: 'DẰN BÀI',
        hovered: this.isHover(actX + 130, ctrlY - 2, 122, 42),
        fontSize: 13.5,
        radius: 8
      });
      const canDouble = this.session.playerCards.length === 2 && this.session.activeBet > 0;
      drawGlossyButton(ctx, actX + 260, ctrlY - 2, 122, 42, {
        theme: canDouble ? 'red' : 'disabled',
        label: 'GẤP ĐÔI x2',
        hovered: canDouble && this.isHover(actX + 260, ctrlY - 2, 122, 42),
        fontSize: 12.5,
        radius: 8
      });
    }
  }

  private renderTLMNRoomBrowser(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    drawBeveledPanel(ctx, x, y, w, h, { theme: 'dark_wood', radius: 12, borderWidth: 4 });
    drawOutlinedText(ctx, 'PHÒNG TIẾN LÊN MIỀN NAM ONLINE (NGƯỜI CHƠI THỰC • KHÔNG AI)', x + w / 2, y + 28, {
      font: `800 15.5px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 3,
      align: 'center'
    });

    // Tiêu đề cột
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x + 14, y + 46, w - 28, 30);
    ctx.font = `800 12px ${GUNNY_FONT}`;
    ctx.fillStyle = '#FACC15';
    ctx.textAlign = 'left';
    ctx.fillText('MÃ PHÒNG', x + 28, y + 66);
    ctx.fillText('TÊN BÀN CHƠI', x + 120, y + 66);
    ctx.fillText('MỨC CƯỢC', x + 368, y + 66);
    ctx.fillText('THẮNG NHẬN', x + 495, y + 66);
    ctx.fillText('NGƯỜI CHƠI', x + 622, y + 66);
    ctx.fillText('VÀO BÀN', x + 716, y + 66);

    const rooms = this.roomClient.tlmnRooms;
    const isConnected = this.roomClient.status === 'connected';
    rooms.forEach((room, idx) => {
      const ry = y + 84 + idx * 64;
      const canAfford = this.store.profile.gold >= room.minGold;
      const isFullOrBusy = room.status === 'playing' || room.playerCount >= room.maxPlayers;
      const canJoin = isConnected && canAfford && !isFullOrBusy;

      ctx.fillStyle = idx % 2 === 0 ? '#3B1E0E' : '#2C1509';
      ctx.beginPath();
      ctx.roundRect(x + 14, ry, w - 28, 54, 8);
      ctx.fill();
      ctx.strokeStyle = canJoin ? '#D97706' : '#52525B';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      drawOutlinedText(ctx, room.code, x + 28, ry + 32, {
        font: `800 14px ${GUNNY_NUM_FONT}`,
        fill: '#38BDF8',
        stroke: '#2B180A',
        lineWidth: 2.5
      });

      ctx.font = `800 13.5px ${GUNNY_FONT}`;
      ctx.fillStyle = '#FEF3C7';
      ctx.textAlign = 'left';
      ctx.fillText(`${room.name} (${room.difficultyLabel})`, x + 120, ry + 32);

      drawOutlinedText(
        ctx,
        room.betGold === 0 ? 'MIỄN PHÍ' : `${room.betGold.toLocaleString()} Vàng`,
        x + 368,
        ry + 32,
        {
          font: `800 13px ${GUNNY_NUM_FONT}`,
          fill: room.betGold === 0 ? '#4ADE80' : '#FACC15',
          stroke: '#2B180A',
          lineWidth: 2
        }
      );

      drawOutlinedText(ctx, `+${room.winPrize.toLocaleString()} Vàng`, x + 495, ry + 32, {
        font: `800 13px ${GUNNY_NUM_FONT}`,
        fill: '#4ADE80',
        stroke: '#2B180A',
        lineWidth: 2
      });

      ctx.font = `800 12.5px ${GUNNY_FONT}`;
      ctx.fillStyle = room.playerCount > 0 ? '#4ADE80' : '#94A3B8';
      ctx.fillText(`${room.playerCount}/${room.maxPlayers} người`, x + 622, ry + 32);

      let btnLabel = 'VÀO BÀN';
      let btnTheme: 'green' | 'disabled' = 'green';
      if (!isConnected) {
        btnLabel = 'ĐANG NỐI...';
        btnTheme = 'disabled';
      } else if (!canAfford) {
        btnLabel = 'THIẾU VÀNG';
        btnTheme = 'disabled';
      } else if (room.status === 'playing') {
        btnLabel = 'ĐANG ĐẤU';
        btnTheme = 'disabled';
      } else if (room.playerCount >= room.maxPlayers) {
        btnLabel = 'ĐẦY BÀN';
        btnTheme = 'disabled';
      }

      const joinX = x + 706;
      const joinY = ry + 9;
      drawGlossyButton(ctx, joinX, joinY, 118, 36, {
        theme: btnTheme,
        label: btnLabel,
        hovered: canJoin && this.isHover(joinX, joinY, 118, 36),
        fontSize: 12,
        radius: 7
      });
    });

    const footerMsg = this.localTLMNHint || this.roomClient.lastError || (isConnected
      ? 'Chọn phòng còn trống để vào bàn chơi cùng những người chơi khác (cần >= 2 người để chia bài)!'
      : 'Đang kết nối máy chủ phòng...');
    const hasAlert = Boolean(this.localTLMNHint || this.roomClient.lastError);
    drawOutlinedText(ctx, footerMsg, x + w / 2, y + h - 14, {
      font: `800 12.5px ${GUNNY_FONT}`,
      fill: hasAlert ? '#FCA5A5' : '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 2.2,
      align: 'center'
    });
  }

  private renderTLMNTable(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    const room = this.roomClient.tlmnCurrentRoom;
    if (!room) return;

    this.syncTLMNRoomState(room);

    const myId = this.roomClient.playerId;
    const me = room.players.find((p) => p.id === myId) ?? room.players[0];
    const others = room.players.filter((p) => p.id !== me?.id);
    const isResolved = room.status === 'resolved';

    const feltH = h - 54;
    const feltGrad = ctx.createRadialGradient(x + w / 2, y + feltH / 2, 30, x + w / 2, y + feltH / 2, 460);
    feltGrad.addColorStop(0, '#166534');
    feltGrad.addColorStop(0.75, '#14532D');
    feltGrad.addColorStop(1, '#052E16');
    ctx.fillStyle = feltGrad;
    ctx.beginPath();
    ctx.roundRect(x, y, w, feltH, 14);
    ctx.fill();
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Thông tin phòng góc trên trái & thành tích thắng bàn góc trên phải
    drawOutlinedText(
      ctx,
      `${room.code} ${room.name} • Cược: ${room.betGold === 0 ? 'Miễn Phí' : `${room.betGold.toLocaleString()} Vàng`} (${room.players.length}/4)`,
      x + 16,
      y + 22,
      {
        font: `800 12px ${GUNNY_FONT}`,
        fill: '#FEF08A',
        stroke: '#052E16',
        lineWidth: 2.2
      }
    );
    drawOutlinedText(
      ctx,
      `Ván: ${this.tlmnStats.played} • Bàn thắng: ${this.tlmnStats.won}`,
      x + w - 16,
      y + 22,
      {
        font: `800 12px ${GUNNY_FONT}`,
        fill: '#4ADE80',
        stroke: '#052E16',
        lineWidth: 2.2,
        align: 'right'
      }
    );

    // 3 ghế đối thủ thực (Trái, Trên, Phải) — ghế trống hiện rõ là đang chờ người chơi khác join!
    const seatBoxes = [
      { idx: 0, bx: x + 20, by: y + 115 },
      { idx: 1, bx: x + w / 2 - 95, by: y + 14 },
      { idx: 2, bx: x + w - 210, by: y + 115 }
    ];
    for (const sb of seatBoxes) {
      const seat = others[sb.idx];
      if (!seat) {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.roundRect(sb.bx, sb.by, 190, 64, 8);
        ctx.fill();
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.font = `700 11.5px ${GUNNY_FONT}`;
        ctx.fillStyle = '#94A3B8';
        ctx.textAlign = 'center';
        ctx.fillText('GHẾ TRỐNG', sb.bx + 95, sb.by + 28);
        ctx.font = `600 10.5px ${GUNNY_FONT}`;
        ctx.fillText('Chờ người chơi khác join...', sb.bx + 95, sb.by + 46);
        ctx.restore();
        continue;
      }

      const isTurn = room.status === 'playing' && room.currentTurnPlayerId === seat.id;
      const isSeatWinner = isResolved && room.winnerId === seat.id;
      ctx.fillStyle = isSeatWinner
        ? 'rgba(234, 179, 8, 0.36)'
        : isTurn
          ? 'rgba(234, 179, 8, 0.28)'
          : 'rgba(15, 23, 42, 0.72)';
      ctx.beginPath();
      ctx.roundRect(sb.bx, sb.by, 190, 64, 8);
      ctx.fill();
      ctx.strokeStyle = isSeatWinner || isTurn ? '#FACC15' : '#475569';
      ctx.lineWidth = isSeatWinner || isTurn ? 2.6 : 1.5;
      ctx.stroke();

      drawGunnyChicken(ctx, sb.bx + 26, sb.by + 32, 0.45);
      ctx.font = `800 11.5px ${GUNNY_FONT}`;
      ctx.fillStyle = '#FEF3C7';
      ctx.textAlign = 'left';
      ctx.fillText(`${seat.name}${seat.isHost ? ' ★' : ''}`, sb.bx + 48, sb.by + 22);
      ctx.font = `700 10.5px ${GUNNY_FONT}`;
      let seatColor = '#FDE047';
      if (isSeatWinner) seatColor = '#4ADE80';
      else if (room.status === 'playing') seatColor = '#7DD3FC';
      else if (seat.ready) seatColor = '#4ADE80';
      ctx.fillStyle = seatColor;
      let statusStr = seat.lastActionText || 'Đang chờ';
      if (room.status === 'playing') {
        statusStr = `Còn ${seat.cardCount} lá • ${seat.lastActionText || 'Chờ'}`;
      } else if (!isResolved && seat.ready && !seat.lastActionText) {
        statusStr = 'Đã Sẵn Sàng';
      }
      ctx.fillText(statusStr, sb.bx + 48, sb.by + 40);
      if (seat.location) {
        ctx.font = `600 9.5px ${GUNNY_FONT}`;
        ctx.fillStyle = '#86EFAC';
        ctx.fillText(seat.location.slice(0, 24), sb.bx + 48, sb.by + 55);
      }
    }

    // Bài đang đánh ở giữa bàn
    if (room.tableCombo) {
      const cards = room.tableCombo.cards as PlayingCard[];
      const cw = 48;
      const gap = 30;
      const totalW = cw + (cards.length - 1) * gap;
      const cx = x + w / 2 - totalW / 2;
      const cy = y + 126;
      cards.forEach((c, i) => this.drawMiniTLMNCard(ctx, c, cx + i * gap, cy, cw, 68, false));
      drawOutlinedText(ctx, room.tableCombo.label, x + w / 2, cy + 84, {
        font: `800 12px ${GUNNY_FONT}`,
        fill: '#FACC15',
        stroke: '#052E16',
        lineWidth: 2.2,
        align: 'center'
      });
    } else if (room.status === 'playing') {
      drawOutlinedText(ctx, 'VÒNG MỚI — ĐÁNH BỘ BÀI TỰ DO', x + w / 2, y + 162, {
        font: `800 13px ${GUNNY_FONT}`,
        fill: '#A7F3D0',
        stroke: '#052E16',
        lineWidth: 2.2,
        align: 'center'
      });
    } else if (!isResolved) {
      drawOutlinedText(
        ctx,
        room.players.length < 2
          ? 'ĐANG CHỜ NGƯỜI CHƠI KHÁC JOIN VÀO PHÒNG...'
          : 'ĐÃ ĐỦ NGƯỜI! CHỦ BÀN BẤM CHIA BÀI ĐỂ BẮT ĐẦU',
        x + w / 2,
        y + 162,
        {
          font: `800 13.5px ${GUNNY_FONT}`,
          fill: '#FEF08A',
          stroke: '#052E16',
          lineWidth: 2.4,
          align: 'center'
        }
      );
    }

    // 13 lá bài của Người chơi dưới đáy bàn (làm mờ khi ván đã kết thúc)
    if (room.myHand.length > 0) {
      ctx.save();
      if (isResolved) ctx.globalAlpha = 0.35;
      const stepX = 48;
      const cardW = 58;
      const totalW = cardW + (room.myHand.length - 1) * stepX;
      const startX = x + w / 2 - totalW / 2;
      const baseY = y + feltH - 118;
      room.myHand.forEach((card, idx) => {
        const selected = !isResolved && this.selectedTLMNIndices.has(idx);
        this.drawMiniTLMNCard(ctx, card as PlayingCard, startX + idx * stepX, baseY - (selected ? 14 : 0), cardW, 84, selected);
      });
      ctx.restore();
    }

    // Hiệu ứng & Bảng Kết Quả Thắng / Thua rõ ràng khi kết thúc ván
    if (isResolved && this.tlmnShowResultOverlay) {
      this.renderTLMNResultOverlay(ctx, x, y, w, feltH, room, myId);
    }

    // Thông báo lượt/kết quả
    const bannerText = this.localTLMNHint || this.roomClient.lastError || room.message;
    let bannerFill = '#FEF08A';
    if (isResolved && room.winnerId) {
      bannerFill = room.winnerId === myId ? '#4ADE80' : '#FCA5A5';
    }
    drawOutlinedText(ctx, bannerText, x + w / 2, y + feltH - 12, {
      font: `800 12.5px ${GUNNY_FONT}`,
      fill: bannerFill,
      stroke: '#052E16',
      lineWidth: 2.5,
      align: 'center'
    });

    // Thanh nút điều khiển TLMN dưới đáy
    const ctrlY = y + feltH + 10;
    const isPlaying = room.status === 'playing';
    const isMyTurn = isPlaying && room.currentTurnPlayerId === myId;
    const isHost = room.hostId === myId;

    drawGlossyButton(ctx, x, ctrlY, 126, 40, {
      theme: 'red',
      label: 'RỜI BÀN',
      hovered: this.isHover(x, ctrlY, 126, 40),
      fontSize: 13,
      radius: 8
    });

    if (isResolved) {
      drawGlossyButton(ctx, x + 138, ctrlY, 152, 40, {
        theme: 'blue',
        label: 'RESET BÀN',
        hovered: this.isHover(x + 138, ctrlY, 152, 40),
        fontSize: 12.5,
        radius: 8
      });
    }

    if (!isPlaying) {
      if (isHost) {
        const allReady = room.players.length >= 2 && room.players.every((p) => p.isHost || p.ready);
        let hostBtnLabel = 'CHIA BÀI TLMN';
        if (room.players.length < 2) {
          hostBtnLabel = 'CHỜ ĐỦ >= 2 NGƯỜI';
        } else if (!allReady) {
          hostBtnLabel = 'CHỜ MỌI NGƯỜI SẴN SÀNG';
        } else if (isResolved) {
          hostBtnLabel = 'CHIA VÁN MỚI';
        }
        drawGlossyButton(ctx, x + w - 280, ctrlY, 280, 40, {
          theme: allReady ? 'green' : 'disabled',
          label: hostBtnLabel,
          hovered: allReady && this.isHover(x + w - 280, ctrlY, 280, 40),
          fontSize: 13,
          radius: 8
        });
      } else {
        let guestBtnLabel = 'SẴN SÀNG';
        if (me?.ready) guestBtnLabel = 'HỦY SẴN SÀNG';
        else if (isResolved) guestBtnLabel = 'CHƠI TIẾP (SẴN SÀNG)';
        drawGlossyButton(ctx, x + w - 260, ctrlY, 260, 40, {
          theme: me?.ready ? 'orange' : 'green',
          label: guestBtnLabel,
          hovered: this.isHover(x + w - 260, ctrlY, 260, 40),
          fontSize: 13.5,
          radius: 8
        });
      }
    } else {
      drawGlossyButton(ctx, x + w - 418, ctrlY, 126, 40, {
        theme: isMyTurn ? 'blue' : 'disabled',
        label: 'GỢI Ý',
        hovered: isMyTurn && this.isHover(x + w - 418, ctrlY, 126, 40),
        fontSize: 13,
        radius: 8
      });
      drawGlossyButton(ctx, x + w - 280, ctrlY, 132, 40, {
        theme: isMyTurn && room.tableCombo ? 'orange' : 'disabled',
        label: 'BỎ LƯỢT',
        hovered: isMyTurn && Boolean(room.tableCombo) && this.isHover(x + w - 280, ctrlY, 132, 40),
        fontSize: 13,
        radius: 8
      });
      drawGlossyButton(ctx, x + w - 138, ctrlY, 138, 40, {
        theme: isMyTurn && this.selectedTLMNIndices.size > 0 ? 'green' : 'disabled',
        label: 'ĐÁNH BÀI',
        hovered: isMyTurn && this.selectedTLMNIndices.size > 0 && this.isHover(x + w - 138, ctrlY, 138, 40),
        fontSize: 13.5,
        radius: 8
      });
    }
  }

  private renderTLMNResultOverlay(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    feltH: number,
    room: TLMNRoomSnapshot,
    myId: string | null
  ): void {
    const isWin = room.winnerId === myId;
    const reduced = this.store.getSettings().reducedMotion;
    const now = reduced ? 0 : Date.now();
    const centerX = x + w / 2;
    const centerY = y + feltH / 2;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, w - 4, feltH - 4, 12);
    ctx.clip();

    // Lớp nền tối làm nổi bật bảng kết quả
    ctx.fillStyle = isWin ? 'rgba(6, 24, 15, 0.72)' : 'rgba(24, 8, 12, 0.76)';
    ctx.fillRect(x, y, w, feltH);

    // Tia hào quang xoay sau bảng (Win = Vàng rực, Lose = Đỏ thẫm)
    const rayCount = isWin ? 14 : 8;
    const spin = now / 3400;
    const rayColor = isWin ? '250, 204, 21' : '239, 68, 68';
    for (let i = 0; i < rayCount; i++) {
      const a = spin + (i * Math.PI * 2) / rayCount;
      const spread = isWin ? 0.11 : 0.08;
      const len = 340;
      const grad = ctx.createRadialGradient(centerX, centerY, 20, centerX, centerY, len);
      grad.addColorStop(0, `rgba(${rayColor}, ${isWin ? 0.34 : 0.22})`);
      grad.addColorStop(1, `rgba(${rayColor}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(centerX + Math.cos(a - spread) * len, centerY + Math.sin(a - spread) * len);
      ctx.lineTo(centerX + Math.cos(a + spread) * len, centerY + Math.sin(a + spread) * len);
      ctx.closePath();
      ctx.fill();
    }

    // Hạt pháo giấy / tàn lửa rơi
    for (const p of this.tlmnParticles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
      ctx.restore();
    }

    const ow = 520;
    const oh = 276;
    const ox = x + (w - ow) / 2;
    const oy = y + (feltH - oh) / 2 + 8;

    drawBeveledPanel(ctx, ox, oy, ow, oh, {
      theme: isWin ? 'royal' : 'dark_wood',
      radius: 14,
      rivets: true,
      borderWidth: 5
    });

    let ribbonTitle = isWin ? 'CHIẾN THẮNG! • TỚI NHẤT' : 'THẤT BẠI! • HẾT VÁN';
    if (isWin && room.forfeitWin) {
      ribbonTitle = 'CHIẾN THẮNG! • ĐỐI THỦ THOÁT';
    }
    drawRibbonBanner(
      ctx,
      ox + ow / 2,
      oy - 14,
      360,
      40,
      ribbonTitle,
      isWin ? 'gold' : 'red'
    );

    const winnerObj = room.players.find((p) => p.id === room.winnerId);
    const myResult = room.roundResults?.find((r) => r.id === myId);
    const myDelta = myResult?.goldDelta ?? (isWin ? room.winPrize : -room.betGold);

    drawGunnyChicken(ctx, ox + 52, oy + 62, 0.72);
    let subTitle = `${winnerObj?.name ?? 'Đối thủ'} ĐÃ TỚI NHẤT!`;
    if (isWin) {
      subTitle = room.forfeitWin
        ? 'ĐỐI THỦ BỎ CHẠY! BẠN ĐƯỢC XỬ THẮNG (+1 BÀN)'
        : 'CHÚC MỪNG BẠN ĐÃ ĐÁNH HẾT BÀI (+1 BÀN)!';
    }
    drawOutlinedText(
      ctx,
      subTitle,
      ox + 96,
      oy + 52,
      {
        font: `800 15px ${GUNNY_FONT}`,
        fill: isWin ? '#FEF08A' : '#FCA5A5',
        stroke: '#0F172A',
        lineWidth: 2.8
      }
    );

    let deltaLabel = 'Bàn Miễn Phí (Không mất Vàng)';
    let deltaColor = '#CBD5E1';
    if (myDelta > 0) {
      deltaLabel = `Thưởng Vàng: +${myDelta.toLocaleString()} Vàng`;
      deltaColor = '#4ADE80';
    } else if (myDelta < 0) {
      deltaLabel = `Tiền cược: ${myDelta.toLocaleString()} Vàng`;
      deltaColor = '#F87171';
    }
    drawOutlinedText(ctx, deltaLabel, ox + 96, oy + 76, {
      font: `800 14px ${GUNNY_NUM_FONT}`,
      fill: deltaColor,
      stroke: '#0F172A',
      lineWidth: 2.5
    });

    // Bảng tổng kết thứ hạng từng tụ
    const rows =
      room.roundResults && room.roundResults.length > 0
        ? room.roundResults
        : room.players.map((p, idx) => ({
            id: p.id,
            name: p.name,
            rank: p.id === room.winnerId ? 1 : idx + 2,
            cardCount: p.cardCount,
            isWinner: p.id === room.winnerId,
            goldDelta: p.id === room.winnerId ? room.winPrize : -room.betGold,
            remainingCards: []
          }));

    rows.slice(0, 4).forEach((row, idx) => {
      const ry = oy + 96 + idx * 30;
      const isRowMe = row.id === myId;
      ctx.fillStyle = row.isWinner ? 'rgba(250, 204, 21, 0.22)' : 'rgba(15, 23, 42, 0.55)';
      ctx.beginPath();
      ctx.roundRect(ox + 24, ry, ow - 48, 25, 6);
      ctx.fill();

      ctx.font = `800 12px ${GUNNY_FONT}`;
      ctx.fillStyle = row.isWinner ? '#FDE047' : '#E2E8F0';
      ctx.textAlign = 'left';
      const meTag = isRowMe ? ' (Bạn)' : '';
      ctx.fillText(`#${row.rank} ${row.name}${meTag}`, ox + 36, ry + 17);

      ctx.textAlign = 'right';
      ctx.fillStyle = row.isWinner ? '#4ADE80' : '#FCA5A5';
      const detail = row.isWinner ? 'TỚI NHẤT' : `Còn ${row.cardCount} lá`;
      const deltaPart = row.goldDelta >= 0 ? `+${row.goldDelta.toLocaleString()}` : row.goldDelta.toLocaleString();
      ctx.fillText(`${detail} • ${deltaPart} Vàng`, ox + ow - 36, ry + 17);
    });

    // Nút hành động trên bảng kết quả
    const btnY = oy + oh - 54;
    drawGlossyButton(ctx, ox + 28, btnY, 196, 38, {
      theme: 'blue',
      label: 'VỀ BÀN MẶC ĐỊNH',
      hovered: this.isHover(ox + 28, btnY, 196, 38),
      fontSize: 13,
      radius: 8
    });

    const isHost = room.hostId === myId;
    const me = room.players.find((p) => p.id === myId);
    const allReady = room.players.length >= 2 && room.players.every((p) => p.isHost || p.ready);
    let nextLabel = 'CHIA VÁN MỚI';
    let nextTheme: 'green' | 'orange' | 'disabled' = 'green';
    if (isHost) {
      if (room.players.length < 2) {
        nextLabel = 'CHỜ ĐỦ 2 NGƯỜI';
        nextTheme = 'disabled';
      } else if (!allReady) {
        nextLabel = 'CHỜ KHÁCH SẴN SÀNG';
        nextTheme = 'disabled';
      }
    } else {
      nextLabel = me?.ready ? 'ĐÃ SẴN SÀNG ✓' : 'CHƠI TIẾP (SẴN SÀNG)';
      nextTheme = me?.ready ? 'orange' : 'green';
    }

    drawGlossyButton(ctx, ox + ow - 252, btnY, 224, 38, {
      theme: nextTheme,
      label: nextLabel,
      hovered: nextTheme !== 'disabled' && this.isHover(ox + ow - 252, btnY, 224, 38),
      fontSize: 13,
      radius: 8
    });

    ctx.restore();
  }

  private drawMiniTLMNCard(
    ctx: CanvasRenderingContext2D,
    card: PlayingCard,
    cx: number,
    cy: number,
    cw: number,
    ch: number,
    selected: boolean
  ): void {
    ctx.save();
    ctx.fillStyle = '#FFFDF7';
    ctx.beginPath();
    ctx.roundRect(cx, cy, cw, ch, 6);
    ctx.fill();
    ctx.strokeStyle = selected ? '#FACC15' : '#1E293B';
    ctx.lineWidth = selected ? 3 : 1.8;
    ctx.stroke();

    const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
    let suitChar = '♠';
    if (card.suit === 'hearts') suitChar = '♥';
    else if (card.suit === 'diamonds') suitChar = '♦';
    else if (card.suit === 'clubs') suitChar = '♣';

    ctx.fillStyle = isRed ? '#DC2626' : '#0F172A';
    ctx.font = `800 13px ${GUNNY_NUM_FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(card.rank, cx + 5, cy + 16);
    ctx.font = `700 12px ${GUNNY_FONT}`;
    ctx.fillText(suitChar, cx + 5, cy + 30);

    ctx.font = `800 22px ${GUNNY_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(suitChar, cx + cw / 2 + 2, cy + ch / 2 + 12);
    ctx.restore();
  }

  private renderCardRow(
    ctx: CanvasRenderingContext2D,
    cards: PlayingCard[],
    startX: number,
    y: number,
    hideSecond: boolean
  ): void {
    const cw = 68;
    const ch = 96;
    const gap = 12;

    cards.forEach((card, idx) => {
      const cx = startX + idx * (cw + gap);
      const isHidden = hideSecond && idx === 1;

      ctx.save();
      ctx.fillStyle = isHidden ? '#7C2D12' : '#FFFDF7';
      ctx.beginPath();
      ctx.roundRect(cx, y, cw, ch, 8);
      ctx.fill();
      ctx.strokeStyle = isHidden ? '#FACC15' : '#1E293B';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (isHidden) {
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(cx + 6, y + 6, cw - 12, ch - 12);
        drawGunnyChicken(ctx, cx + cw / 2, y + ch / 2, 0.45);
      } else {
        const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
        let suitChar = '♠';
        if (card.suit === 'hearts') suitChar = '♥';
        else if (card.suit === 'diamonds') suitChar = '♦';
        else if (card.suit === 'clubs') suitChar = '♣';

        ctx.fillStyle = isRed ? '#DC2626' : '#0F172A';
        ctx.font = `800 16px ${GUNNY_NUM_FONT}`;
        ctx.textAlign = 'left';
        ctx.fillText(card.rank, cx + 7, y + 20);
        ctx.font = `700 15px ${GUNNY_FONT}`;
        ctx.fillText(suitChar, cx + 7, y + 36);

        ctx.font = `800 32px ${GUNNY_FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(suitChar, cx + cw / 2, y + ch / 2 + 12);
      }
      ctx.restore();
    });
  }

  public handleClick(screenX: number, screenY: number): boolean {
    const pw = 900;
    const ph = 540;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;

    if (isPointInRect(screenX, screenY, px + pw - 42, py + 12, 30, 30)) {
      return false;
    }

    // Chuyển Tab Xì Dách / Tiến Lên Miền Nam
    if (isPointInRect(screenX, screenY, px + 24, py + 42, 164, 30)) {
      this.activeGame = 'xidach';
      return true;
    }
    if (isPointInRect(screenX, screenY, px + 24 + 172, py + 42, 164, 30)) {
      this.activeGame = 'tienlen';
      this.localTLMNHint = '';
      if (this.roomClient.status !== 'connected') {
        this.roomClient.connect();
      }
      this.roomClient.tlmnListRooms();
      return true;
    }

    if (this.activeGame === 'xidach') {
      return this.handleClickXiDach(screenX, screenY, px, py);
    }

    const bx = px + 24;
    const by = py + 82;
    const bw = pw - 48;
    const bh = ph - 102;
    const room = this.roomClient.tlmnCurrentRoom;

    if (!room) {
      const rooms = this.roomClient.tlmnRooms;
      const isConnected = this.roomClient.status === 'connected';
      for (let idx = 0; idx < rooms.length; idx++) {
        const ry = by + 84 + idx * 64;
        const joinX = bx + 706;
        const joinY = ry + 9;
        if (isPointInRect(screenX, screenY, joinX, joinY, 118, 36)) {
          const r = rooms[idx];
          const canAfford = this.store.profile.gold >= r.minGold;
          const isBusy = r.status === 'playing' || r.playerCount >= r.maxPlayers;
          if (!isConnected) {
            this.localTLMNHint = 'Đang kết nối máy chủ phòng, vui lòng đợi giây lát...';
            this.sounds.playTimerBeep();
            return true;
          }
          if (!canAfford) {
            this.localTLMNHint = `Cần tối thiểu ${r.minGold.toLocaleString()} Vàng để vào ${r.name}!`;
            this.sounds.playTimerBeep();
            return true;
          }
          if (isBusy) {
            this.localTLMNHint = r.status === 'playing' ? 'Bàn đang đấu, vui lòng chọn bàn khác!' : 'Bàn đã đủ 4 người!';
            this.sounds.playTimerBeep();
            return true;
          }
          this.selectedTLMNIndices.clear();
          this.localTLMNHint = '';
          this.roomClient.tlmnJoinRoom(r.id);
          this.sounds.playCardFlip();
          return true;
        }
      }
      return true;
    }

    const feltH = bh - 54;
    const ctrlY = by + feltH + 10;
    const isPlaying = room.status === 'playing';
    const isResolved = room.status === 'resolved';
    const myId = this.roomClient.playerId;
    const isHost = room.hostId === myId;

    if (isPointInRect(screenX, screenY, bx, ctrlY, 126, 40)) {
      this.selectedTLMNIndices.clear();
      this.localTLMNHint = '';
      this.tlmnShowResultOverlay = false;
      this.lastResolvedRoundKey = '';
      this.roomClient.tlmnLeaveRoom();
      return true;
    }

    if (isResolved && this.tlmnShowResultOverlay) {
      const ow = 520;
      const oh = 276;
      const ox = bx + (bw - ow) / 2;
      const oy = by + (feltH - oh) / 2 + 8;
      const btnY = oy + oh - 54;

      if (isPointInRect(screenX, screenY, ox + 28, btnY, 196, 38)) {
        this.tlmnShowResultOverlay = false;
        this.roomClient.tlmnResetTable();
        return true;
      }

      if (isPointInRect(screenX, screenY, ox + ow - 252, btnY, 224, 38)) {
        if (isHost) {
          const allReady = room.players.length >= 2 && room.players.every((p) => p.isHost || p.ready);
          if (allReady) {
            this.selectedTLMNIndices.clear();
            this.localTLMNHint = '';
            this.roomClient.tlmnStartRound();
            this.sounds.playCardFlip();
          } else {
            this.sounds.playTimerBeep();
          }
        } else {
          this.roomClient.tlmnToggleReady();
          this.sounds.playCardFlip();
        }
        return true;
      }
    }

    if (isResolved && isPointInRect(screenX, screenY, bx + 138, ctrlY, 152, 40)) {
      this.tlmnShowResultOverlay = false;
      this.roomClient.tlmnResetTable();
      return true;
    }

    if (!isPlaying) {
      if (isHost && isPointInRect(screenX, screenY, bx + bw - 280, ctrlY, 280, 40)) {
        const allReady = room.players.length >= 2 && room.players.every((p) => p.isHost || p.ready);
        if (allReady) {
          this.selectedTLMNIndices.clear();
          this.localTLMNHint = '';
          this.roomClient.tlmnStartRound();
          this.sounds.playCardFlip();
        } else {
          this.sounds.playTimerBeep();
        }
        return true;
      }
      if (!isHost && isPointInRect(screenX, screenY, bx + bw - 260, ctrlY, 260, 40)) {
        this.roomClient.tlmnToggleReady();
        this.sounds.playCardFlip();
        return true;
      }
      return true;
    }

    // Click chọn lá bài trên tay người chơi (xếp từ phải sang trái để lá nằm trên nhận click trước)
    if (room.currentTurnPlayerId === myId && room.myHand.length > 0) {
      const stepX = 48;
      const cardW = 58;
      const totalW = cardW + (room.myHand.length - 1) * stepX;
      const startX = bx + bw / 2 - totalW / 2;
      const baseY = by + feltH - 118;
      for (let idx = room.myHand.length - 1; idx >= 0; idx--) {
        const selected = this.selectedTLMNIndices.has(idx);
        const cx = startX + idx * stepX;
        const cy = baseY - (selected ? 14 : 0);
        if (isPointInRect(screenX, screenY, cx, cy, cardW, 84)) {
          if (selected) this.selectedTLMNIndices.delete(idx);
          else this.selectedTLMNIndices.add(idx);
          this.localTLMNHint = '';
          this.sounds.playCardFlip();
          return true;
        }
      }
    }

    if (isPointInRect(screenX, screenY, bx + bw - 418, ctrlY, 126, 40)) {
      if (room.currentTurnPlayerId === myId) {
        const hand = room.myHand as PlayingCard[];
        const best = findBestTLMNPlay(hand, room.tableCombo);
        this.selectedTLMNIndices.clear();
        if (best) {
          for (const target of best) {
            const idx = hand.findIndex(
              (c, i) => !this.selectedTLMNIndices.has(i) && c.rank === target.rank && c.suit === target.suit
            );
            if (idx !== -1) this.selectedTLMNIndices.add(idx);
          }
          this.localTLMNHint = `Gợi ý: ${classifyTLMNCombo(best).label}`;
        } else {
          this.localTLMNHint = 'Không có bộ nào chặn được, hãy bấm BỎ LƯỢT!';
        }
      }
      return true;
    }
    if (isPointInRect(screenX, screenY, bx + bw - 280, ctrlY, 132, 40)) {
      if (room.currentTurnPlayerId === myId && room.tableCombo) {
        this.selectedTLMNIndices.clear();
        this.localTLMNHint = '';
        this.roomClient.tlmnPass();
        this.sounds.playCardFlip();
      } else {
        this.sounds.playTimerBeep();
      }
      return true;
    }
    if (isPointInRect(screenX, screenY, bx + bw - 138, ctrlY, 138, 40)) {
      if (room.currentTurnPlayerId !== myId) return true;
      const chosen = Array.from(this.selectedTLMNIndices)
        .sort((a, b) => a - b)
        .map((i) => room.myHand[i])
        .filter(Boolean);
      if (canBeatTLMN(chosen as PlayingCard[], room.tableCombo)) {
        this.selectedTLMNIndices.clear();
        this.localTLMNHint = '';
        this.roomClient.tlmnPlay(chosen);
        this.sounds.playCardFlip();
      } else {
        this.localTLMNHint = 'Bộ bài vừa chọn không hợp lệ hoặc không lớn hơn bài trên bàn!';
        this.sounds.playTimerBeep();
      }
      return true;
    }

    return true;
  }

  private handleClickXiDach(screenX: number, screenY: number, px: number, py: number): boolean {
    const tableY = py + 78;
    const tableH = 342;
    const ctrlY = tableY + tableH + 14;
    const isPlaying = this.session.status === 'playing';

    if (!isPlaying) {
      for (let idx = 0; idx < BET_PRESETS.length; idx++) {
        const bx = px + 114 + idx * 72;
        if (isPointInRect(screenX, screenY, bx, ctrlY, 66, 36)) {
          this.session.selectedBet = BET_PRESETS[idx].amount;
          return true;
        }
      }

      const actX = px + 492;
      if (isPointInRect(screenX, screenY, actX, ctrlY - 2, 382, 42)) {
        const started = this.session.startRound(this.session.selectedBet);
        if (started) {
          if (this.session.status === 'resolved' && (this.session.outcome === 'win' || this.session.outcome === 'blackjack')) {
            this.sounds.playGemProc();
          } else {
            this.sounds.playCardFlip();
          }
        } else {
          this.sounds.playTimerBeep();
        }
        return true;
      }
    } else {
      const actX = px + 492;
      if (isPointInRect(screenX, screenY, actX, ctrlY - 2, 122, 42)) {
        this.session.hit();
        this.playOutcomeSound();
        return true;
      }
      if (isPointInRect(screenX, screenY, actX + 130, ctrlY - 2, 122, 42)) {
        this.session.stand();
        this.playOutcomeSound();
        return true;
      }
      if (isPointInRect(screenX, screenY, actX + 260, ctrlY - 2, 122, 42)) {
        const ok = this.session.doubleDown();
        if (ok) this.playOutcomeSound();
        else this.sounds.playTimerBeep();
        return true;
      }
    }

    return true;
  }

  private playOutcomeSound(): void {
    if (this.session.status === 'playing') {
      this.sounds.playCardFlip();
    } else if (this.session.outcome === 'win' || this.session.outcome === 'blackjack') {
      this.sounds.playGemProc();
    } else if (this.session.outcome === 'lose') {
      this.sounds.playTimerBeep();
    } else {
      this.sounds.playCardFlip();
    }
  }
}
