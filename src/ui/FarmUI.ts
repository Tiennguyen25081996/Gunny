import { PlayerStore } from '../systems/PlayerStore';
import {
  FARM_ANIMAL_ZONES,
  FARM_SEEDS,
  FERTILIZE_COST_GOLD,
  FISHING_BAIT_COST,
  FarmSystem,
  getAnimalUnitCost,
  getSeedDef
} from '../systems/FarmSystem';
import { FarmAnimalZoneId, FarmSeedId } from '../types/game';
import { UIAssetManager } from './uiAssets';
import { SoundManager } from '../core/SoundManager';
import { Farm3DRenderer } from './Farm3DRenderer';
import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT } from '../physics/constants';
import {
  GUNNY_FONT,
  GUNNY_NUM_FONT,
  isPointInRect,
  drawBeveledPanel,
  drawRibbonBanner,
  drawGlossyButton,
  drawOutlinedText
} from './GunnyTheme';

function formatFarmDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  if (s >= 3600) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return m > 0 ? `${h}g${m}p` : `${h} giờ`;
  }
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem > 0 ? `${m}p${rem}s` : `${m} phút`;
}

interface FarmSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  text?: string;
  life: number;
  maxLife: number;
}

/**
 * FarmUI.ts - Nông Trại Vua Gà 3D (Three.js góc nhìn 3/4 Isometric):
 * - Cột trái: Chọn 4 loại hạt giống + Thu hoạch tất cả.
 * - Cột phải: Cảnh 3D Three.js góc nhìn 3/4 (cối xay gió, gà vàng 3D, 6 ô đất 3D, cây 3D lớn dần + đổ bóng).
 * - Tương tác Raycaster trực tiếp lên từng ô đất 3D + thanh điều khiển ô đang chọn phía dưới vườn.
 */
export class FarmUI {
  private store: PlayerStore;
  private assetManager: UIAssetManager;
  private sounds: SoundManager;
  public farm: FarmSystem;
  public farm3d: Farm3DRenderer;
  public selectedSeedId: FarmSeedId = 'seed_clover';
  public selectedPlotIndex: number = 0;
  public selectedZoneId: FarmAnimalZoneId | null = null;
  public hoveredPlotIndex: number = -1;
  public hoveredZoneId: FarmAnimalZoneId | null = null;
  public activeLeftTab: 'crops' | 'animals' = 'crops';
  public isExpanded3D: boolean = false;
  public fishingPhase: 'idle' | 'waiting' | 'biting' = 'idle';
  public fishingTimer: number = 0;
  public fishingBiteAt: number = 1.8;
  public fishingGaugePos: number = 0.5;
  public fishingCombo: number = 0;
  private dragStartX: number = -1;
  private dragStartY: number = -1;
  private lastDragX: number = -1;
  private lastDragY: number = -1;
  private isDragging3D: boolean = false;
  private didDragMove: boolean = false;
  private dragMode: 'pan' | 'orbit' = 'pan';
  public feedbackMessage: string = 'Kéo chuột trượt camera sang 2 phía • Chuột phải xoay 3D • Cuộn để thu phóng!';
  public feedbackColor: string = '#FEF08A';
  private sparks: FarmSpark[] = [];
  public hoverX: number = -1;
  public hoverY: number = -1;

  constructor(sounds: SoundManager, onGoldDelta?: (delta: number) => void) {
    this.store = PlayerStore.getInstance();
    this.assetManager = UIAssetManager.getInstance();
    this.sounds = sounds;
    this.farm = new FarmSystem(this.store);
    this.farm.onGoldDelta = onGoldDelta;
    this.farm3d = new Farm3DRenderer(814, 458);
  }

  public getLayout() {
    const pw = 1140;
    const ph = 648;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;
    const lx = px + 20;
    const ly = py + 66;
    const lw = 266;
    const lh = ph - 114;
    const rx = this.isExpanded3D ? lx : lx + lw + 12;
    const rw = this.isExpanded3D ? pw - 40 : pw - 40 - lw - 12;
    const dockH = 60;
    const viewX = rx + 4;
    const viewY = ly + 4;
    const viewW = rw - 8;
    const viewH = lh - dockH - 8;
    return { pw, ph, px, py, lx, ly, lw, lh, rx, rw, dockH, viewX, viewY, viewW, viewH };
  }

  public setHover(x: number, y: number): void {
    this.hoverX = x;
    this.hoverY = y;
    const { viewX, viewY, viewW, viewH } = this.getLayout();
    if (isPointInRect(x, y, viewX, viewY, viewW, viewH)) {
      const target = this.farm3d.pickTargetAt((x - viewX) / viewW, (y - viewY) / viewH);
      this.hoveredPlotIndex = target && target.kind === 'plot' ? target.plotIndex : -1;
      this.hoveredZoneId = target && target.kind === 'zone' ? target.zoneId : null;
    } else {
      this.hoveredPlotIndex = -1;
      this.hoveredZoneId = null;
    }
  }

  public isPointIn3DViewport(x: number, y: number, excludeControls: boolean = true): boolean {
    const { viewX, viewY, viewW, viewH } = this.getLayout();
    if (!isPointInRect(x, y, viewX, viewY, viewW, viewH)) return false;
    if (!excludeControls) return true;
    const inToolbar = isPointInRect(x, y, viewX + viewW - 252, viewY + 6, 248, 32);
    const inFishingBtn = isPointInRect(x, y, viewX + viewW - 150, viewY + viewH - 44, 142, 36);
    const inLeftArrow = isPointInRect(x, y, viewX + 6, viewY + viewH / 2 - 22, 28, 44);
    const inRightArrow = isPointInRect(x, y, viewX + viewW - 34, viewY + viewH / 2 - 22, 28, 44);
    return !inToolbar && !inFishingBtn && !inLeftArrow && !inRightArrow;
  }

  public startDrag(x: number, y: number, mode: 'pan' | 'orbit' = 'pan'): boolean {
    if (this.isPointIn3DViewport(x, y, true)) {
      this.isDragging3D = true;
      this.didDragMove = false;
      this.dragMode = mode;
      this.dragStartX = x;
      this.dragStartY = y;
      this.lastDragX = x;
      this.lastDragY = y;
      return true;
    }
    return false;
  }

  public onDrag(x: number, y: number): void {
    if (!this.isDragging3D) return;
    const totalDist = Math.hypot(x - this.dragStartX, y - this.dragStartY);
    if (totalDist >= 5) {
      this.didDragMove = true;
    }
    if (this.didDragMove) {
      const dx = x - this.lastDragX;
      const dy = y - this.lastDragY;
      if (this.dragMode === 'orbit') {
        this.farm3d.orbitBy(-dx * 0.008, -dy * 0.005);
      } else {
        this.farm3d.panByScreenDelta(dx, dy);
      }
    }
    this.lastDragX = x;
    this.lastDragY = y;
  }

  public endDrag(): { started: boolean; moved: boolean } {
    const started = this.isDragging3D;
    const moved = this.didDragMove;
    this.isDragging3D = false;
    this.didDragMove = false;
    return { started, moved };
  }

  public handleWheel(x: number, y: number, deltaY: number): boolean {
    const { viewX, viewY, viewW, viewH } = this.getLayout();
    if (!isPointInRect(x, y, viewX, viewY, viewW, viewH)) return false;
    const step = deltaY < 0 ? 0.14 : -0.14;
    const z = this.farm3d.zoomBy(step);
    this.feedbackMessage = `Thu phóng thế giới nông trại: ${Math.round(z * 100)}%`;
    this.feedbackColor = '#BAE6FD';
    return true;
  }

  /** Phóng to/thu nhỏ bằng pinch hai ngón: scale > 1 = zoom in. */
  public handlePinch(scale: number): void {
    if (!Number.isFinite(scale) || scale <= 0) return;
    const boundedScale = Math.max(0.75, Math.min(1.3, scale));
    const z = this.farm3d.setZoom(this.farm3d.zoomLevel * boundedScale);
    this.feedbackMessage = `Thu phóng hai ngón: ${Math.round(z * 100)}%`;
    this.feedbackColor = '#BAE6FD';
  }

  private isHover(x: number, y: number, w: number, h: number): boolean {
    return isPointInRect(this.hoverX, this.hoverY, x, y, w, h);
  }

  public tick(dt: number): void {
    if (this.fishingPhase === 'waiting') {
      this.fishingTimer += dt;
      if (this.fishingTimer >= this.fishingBiteAt) {
        this.fishingPhase = 'biting';
        this.fishingTimer = 0;
        this.fishingGaugePos = 0.5;
        this.farm3d.setFishingVisualState('biting');
        this.sounds.playTimerBeep();
        this.feedbackMessage = 'CÁ CẮN CÂU! CANH VÙNG VÀNG ĐỂ GIẬT HOÀN HẢO x1.5!';
        this.feedbackColor = '#4ADE80';
      }
    } else if (this.fishingPhase === 'biting') {
      this.fishingTimer += dt;
      this.fishingGaugePos = 0.5 + Math.sin(this.fishingTimer * 4.2) * 0.48;
      if (this.fishingTimer >= 2.8) {
        this.fishingPhase = 'idle';
        this.fishingTimer = 0;
        this.fishingCombo = 0;
        this.farm3d.setFishingVisualState('idle');
        const miss = this.farm.resolveFishingCatch(false);
        this.feedbackMessage = miss.message;
        this.feedbackColor = '#FCA5A5';
      }
    }

    this.farm3d.updateAndRender(
      this.farm,
      this.selectedZoneId ? -1 : this.selectedPlotIndex,
      this.hoveredPlotIndex,
      dt,
      this.store.getSettings().reducedMotion,
      this.selectedZoneId,
      this.hoveredZoneId
    );

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.sparks.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (!s.text) s.vy += 120 * dt;
    }
  }

  private spawnPlotFeedback(plotIndex: number, color: string, label?: string): void {
    this.farm3d.spawnBurst(plotIndex, color);
    if (this.store.getSettings().reducedMotion) return;
    const { viewX, viewY, viewW, viewH } = this.getLayout();
    const pt = this.farm3d.projectPlotToViewport(plotIndex, viewX, viewY, viewW, viewH);
    if (label) {
      this.sparks.push({ x: pt.x, y: pt.y - 24, vx: 0, vy: -40, color, text: label, life: 0, maxLife: 1.25 });
    }
  }

  private spawnZoneFeedback(zoneId: FarmAnimalZoneId, color: string, label?: string): void {
    this.farm3d.triggerZoneCelebrate(zoneId, color);
    if (this.store.getSettings().reducedMotion) return;
    const { viewX, viewY, viewW, viewH } = this.getLayout();
    const pt = this.farm3d.projectZoneToViewport(zoneId, viewX, viewY, viewW, viewH);
    if (label) {
      this.sparks.push({ x: pt.x, y: pt.y - 26, vx: 0, vy: -40, color, text: label, life: 0, maxLife: 1.25 });
    }
  }

  private getHarvestBasketRect(
    plotIdx: number,
    viewX: number,
    viewY: number,
    viewW: number,
    viewH: number
  ): { x: number; y: number; w: number; h: number; cx: number; cy: number } {
    const pt = this.farm3d.projectPlotToViewport(plotIdx, viewX, viewY, viewW, viewH);
    const w = 26;
    const h = 26;
    const cx = Math.max(viewX + w / 2 + 4, Math.min(viewX + viewW - w / 2 - 4, pt.x));
    const cy = Math.max(viewY + 34, Math.min(viewY + viewH - 20, pt.y - 14));
    return { x: cx - w / 2, y: cy - h / 2, w, h, cx, cy };
  }

  private drawHarvestBasketIcon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    hovered: boolean,
    now: number
  ): void {
    const bob = this.store.getSettings().reducedMotion ? 0 : Math.sin(now / 180) * 2;
    const y = cy + bob;
    const r = hovered ? 14 : 12;

    ctx.save();
    // Nền tròn nhỏ phát sáng nhẹ giúp cái rổ nổi bật trên nền cây 3D
    ctx.beginPath();
    ctx.arc(cx, y, r, 0, Math.PI * 2);
    ctx.fillStyle = hovered ? 'rgba(22, 163, 74, 0.95)' : 'rgba(15, 23, 42, 0.82)';
    ctx.fill();
    ctx.strokeStyle = hovered ? '#FEF08A' : '#4ADE80';
    ctx.lineWidth = hovered ? 2.2 : 1.6;
    ctx.stroke();

    // Quai rổ cong
    ctx.beginPath();
    ctx.arc(cx, y - 1, 5.5, Math.PI, 0, false);
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Thân rổ đan nan màu vàng rơm
    ctx.beginPath();
    ctx.moveTo(cx - 7, y - 1);
    ctx.lineTo(cx + 7, y - 1);
    ctx.lineTo(cx + 5, y + 6.5);
    ctx.lineTo(cx - 5, y + 6.5);
    ctx.closePath();
    ctx.fillStyle = '#D97706';
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Đường nan ngang trên cái rổ
    ctx.beginPath();
    ctx.moveTo(cx - 6, y + 2.5);
    ctx.lineTo(cx + 6, y + 2.5);
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();
  }

  private drawAssetAvatarBadge(
    ctx: CanvasRenderingContext2D,
    key: FarmSeedId | FarmAnimalZoneId,
    x: number,
    y: number,
    size: number,
    borderColor: string
  ): void {
    const half = size / 2;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, 9);
    ctx.fillStyle = '#0F172A';
    ctx.fill();

    const thumb = this.farm3d.getAssetAvatar(key);
    if (thumb) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x + 1, y + 1, size - 2, size - 2, 8);
      ctx.clip();
      ctx.drawImage(thumb, x + 1, y + 1, size - 2, size - 2);
      ctx.restore();
    } else {
      const cx = x + half;
      const cy = y + half;
      if (key === 'seed_clover') {
        ctx.fillStyle = '#22C55E';
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + Math.PI / 4;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(cx, cy + 2, 4.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (key === 'seed_carrot') {
        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.moveTo(cx - 5, cy - 4);
        ctx.lineTo(cx, cy - 15);
        ctx.lineTo(cx + 5, cy - 4);
        ctx.fill();
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.moveTo(cx - 7, cy - 5);
        ctx.lineTo(cx + 7, cy - 5);
        ctx.lineTo(cx, cy + 14);
        ctx.closePath();
        ctx.fill();
      } else if (key === 'seed_wheat') {
        ctx.fillStyle = '#EAB308';
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.ellipse(cx + i * 5, cy - 2, 2.8, 10, i * 0.16, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (key === 'seed_tomato') {
        ctx.fillStyle = '#16A34A';
        ctx.fillRect(cx - 2, cy - 13, 4, 24);
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(cx - 5, cy - 3, 5, 0, Math.PI * 2);
        ctx.arc(cx + 5, cy + 4, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (key === 'seed_pumpkin') {
        ctx.fillStyle = '#15803D';
        ctx.fillRect(cx - 2, cy - 12, 4, 6);
        ctx.fillStyle = '#EA580C';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 3, 12, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (key === 'seed_corn') {
        ctx.fillStyle = '#16A34A';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 4, 10, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.ellipse(cx, cy - 1, 5.5, 11, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (key === 'seed_golden') {
        ctx.fillStyle = '#F59E0B';
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#92400E';
        ctx.beginPath();
        ctx.arc(cx, cy, 6.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (key === 'chicken') {
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(cx, cy + 2, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(cx - 3, cy - 12, 6, 5);
      } else if (key === 'cow') {
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.roundRect(cx - 10, cy - 8, 20, 16, 5);
        ctx.fill();
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.arc(cx - 4, cy - 2, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#FB923C';
        ctx.beginPath();
        ctx.ellipse(cx, cy, 11, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, 9);
    ctx.stroke();
    ctx.restore();
  }

  public getPlotOverlayState(plotIdx: number, now: number = Date.now()): 'none' | 'basket' | 'timer' | 'empty' | 'buy' {
    const farmState = this.farm.getState();
    const plot = farmState.plots[plotIdx];
    if (!plot) return 'none';
    const prog = this.farm.getPlotProgress(plot, now);
    const isSel = !this.selectedZoneId && plotIdx === this.selectedPlotIndex;
    const isHov = plotIdx === this.hoveredPlotIndex;

    if (prog.status === 'ready') return 'basket';
    if (prog.status === 'growing') return isHov ? 'timer' : 'none';
    if (prog.status === 'empty') return isHov || isSel ? 'empty' : 'none';
    const nextLockedIdx = farmState.plots.findIndex((p) => !p.unlocked);
    if (plotIdx === nextLockedIdx && (isHov || isSel)) return 'buy';
    return 'none';
  }

  public isPointInteractive(x: number, y: number): boolean {
    const { pw, ph, px, py } = this.getLayout();
    if (isPointInRect(x, y, px + pw - 42, py + 12, 30, 30)) return true;
    return isPointInRect(x, y, px + 20, py + 52, pw - 40, ph - 72);
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 6, 3, 0.82)';
    ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

    const { pw, ph, px, py, lx, ly, lw, lh, rx, rw, dockH, viewX, viewY, viewW, viewH } = this.getLayout();

    drawBeveledPanel(ctx, px, py, pw, ph, { theme: 'wood', radius: 14, rivets: true, borderWidth: 7 });
    drawRibbonBanner(ctx, px + pw / 2, py - 14, 440, 42, 'NÔNG TRẠI 3D VUA GÀ • GÓC NHÌN 3/4', 'gold');

    const closeX = px + pw - 42;
    const closeY = py + 12;
    drawGlossyButton(ctx, closeX, closeY, 30, 30, {
      theme: 'red',
      iconKey: 'icon_close',
      assetManager: this.assetManager,
      hovered: this.isHover(closeX, closeY, 30, 30),
      radius: 8
    });

    const farmState = this.farm.getState();
    this.assetManager.drawIcon(ctx, 'gold_coin', px + pw - 245, py + 36, 22, 22);
    drawOutlinedText(ctx, `${this.store.profile.gold.toLocaleString()} Vàng`, px + pw - 218, py + 53, {
      font: `800 15px ${GUNNY_NUM_FONT}`,
      fill: '#FDE047',
      stroke: '#2B180A',
      lineWidth: 2.5
    });

    drawOutlinedText(
      ctx,
      `Đất: ${this.farm.getUnlockedPlotCount()}/${farmState.plots.length} • Thu: ${farmState.totalHarvests} vụ • +${farmState.totalGoldEarned.toLocaleString()} Vàng`,
      px + 26,
      py + 53,
      {
        font: `800 12.5px ${GUNNY_FONT}`,
        fill: '#A7F3D0',
        stroke: '#2B180A',
        lineWidth: 2.2
      }
    );

    // CỘT TRÁI: 2 Tab (1. TRỒNG CÂY | 2. GÀ•BÒ•CÁ) + Thu Hoạch Tất Cả (ẩn khi Toàn Cảnh)
    const now = Date.now();
    if (!this.isExpanded3D) {
      drawBeveledPanel(ctx, lx, ly, lw, lh, { theme: 'dark_wood', radius: 10, borderWidth: 4 });

      const tabW = (lw - 28) / 2;
      drawGlossyButton(ctx, lx + 10, ly + 8, tabW, 28, {
        theme: this.activeLeftTab === 'crops' ? 'gold' : 'slate',
        label: '1. TRỒNG CÂY',
        hovered: this.isHover(lx + 10, ly + 8, tabW, 28),
        fontSize: 11.5,
        radius: 6
      });
      drawGlossyButton(ctx, lx + 18 + tabW, ly + 8, tabW, 28, {
        theme: this.activeLeftTab === 'animals' ? 'gold' : 'slate',
        label: '2. GÀ • BÒ • CÁ',
        hovered: this.isHover(lx + 18 + tabW, ly + 8, tabW, 28),
        fontSize: 11.5,
        radius: 6
      });

      if (this.activeLeftTab === 'crops') {
        FARM_SEEDS.forEach((seed, idx) => {
          const sy = ly + 42 + idx * 59;
          const sel = this.selectedSeedId === seed.id;
          const hovered = this.isHover(lx + 10, sy, lw - 20, 53);
          let seedFill = 'rgba(15, 23, 42, 0.58)';
          if (sel) seedFill = 'rgba(250, 204, 21, 0.25)';
          else if (hovered) seedFill = 'rgba(255, 255, 255, 0.08)';
          ctx.fillStyle = seedFill;
          ctx.beginPath();
          ctx.roundRect(lx + 10, sy, lw - 20, 53, 8);
          ctx.fill();
          ctx.strokeStyle = sel ? '#FACC15' : '#64748B';
          ctx.lineWidth = sel ? 2.2 : 1.2;
          ctx.stroke();

          this.drawAssetAvatarBadge(ctx, seed.id, lx + 14, sy + 5, 43, sel ? '#FACC15' : '#FEF08A');

          ctx.font = `800 12.2px ${GUNNY_FONT}`;
          ctx.fillStyle = '#FEF9C3';
          ctx.textAlign = 'left';
          ctx.fillText(seed.name, lx + 64, sy + 20);

          ctx.font = `700 10.5px ${GUNNY_FONT}`;
          ctx.fillStyle = seed.costGold === 0 ? '#4ADE80' : '#FDE047';
          const costText = seed.costGold === 0 ? '0đ' : `${seed.costGold.toLocaleString()}đ`;
          ctx.fillText(`${costText} • ${formatFarmDuration(seed.growSeconds)}`, lx + 64, sy + 40);

          ctx.fillStyle = '#BAE6FD';
          ctx.textAlign = 'right';
          ctx.fillText(`+${seed.harvestGold.toLocaleString()}đ`, lx + lw - 16, sy + 40);
          ctx.textAlign = 'left';
        });
      } else {
        const zoneOrder: FarmAnimalZoneId[] = ['chicken', 'cow', 'fish'];
        zoneOrder.forEach((zoneId, idx) => {
          const sy = ly + 44 + idx * 140;
          const def = FARM_ANIMAL_ZONES[zoneId];
          const zState = farmState.animals?.[zoneId];
          const prog = this.farm.getAnimalProgress(zState, now);
          const sel = this.selectedZoneId === zoneId;
          const hovered = this.isHover(lx + 10, sy, lw - 20, 128);

          let cardFill = 'rgba(15, 23, 42, 0.6)';
          if (sel) cardFill = 'rgba(250, 204, 21, 0.22)';
          else if (hovered) cardFill = 'rgba(255, 255, 255, 0.08)';
          ctx.fillStyle = cardFill;
          ctx.beginPath();
          ctx.roundRect(lx + 10, sy, lw - 20, 128, 8);
          ctx.fill();
          ctx.strokeStyle = prog.status === 'ready' ? '#4ADE80' : sel ? '#FACC15' : '#64748B';
          ctx.lineWidth = sel || prog.status === 'ready' ? 2.4 : 1.4;
          ctx.stroke();

          this.drawAssetAvatarBadge(ctx, zoneId, lx + 16, sy + 12, 42, sel ? '#FACC15' : '#94A3B8');

          const count = zState?.count ?? 0;
          ctx.font = `800 13px ${GUNNY_FONT}`;
          ctx.fillStyle = '#FEF9C3';
          ctx.textAlign = 'left';
          ctx.fillText(`${def.name} (${count}/${def.maxCount})`, lx + 66, sy + 28);

          ctx.font = `700 10.8px ${GUNNY_FONT}`;
          let subLine = `Mở khóa: ${def.unlockCost.toLocaleString()} Vàng`;
          let subColor = '#CBD5E1';
          if (prog.status === 'idle') {
            subLine =
              def.feedCost === 0
                ? `Cho ăn 0đ • ${formatFarmDuration(def.produceSeconds)}`
                : `Thức ăn ${def.feedCost}đ • ${formatFarmDuration(def.produceSeconds)}`;
            subColor = '#FDE047';
          } else if (prog.status === 'producing') {
            subLine = `Đang nuôi: còn ${formatFarmDuration(prog.remainingSec)}...`;
            subColor = '#7DD3FC';
          } else if (prog.status === 'ready') {
            subLine = `Sẵn sàng thu +${(def.rewardGoldPerUnit * Math.max(1, count)).toLocaleString()} Vàng!`;
            subColor = '#4ADE80';
          }
          ctx.fillStyle = subColor;
          ctx.fillText(subLine, lx + 66, sy + 50);

          // Hai nút bên dưới thẻ: Hành động chính + Nâng cấp (+1 con)
          let actTheme: 'gold' | 'green' | 'blue' | 'disabled' = 'green';
          let actLabel = 'CHO ĂN';
          if (prog.status === 'locked') {
            actTheme = this.store.profile.gold >= def.unlockCost ? 'gold' : 'disabled';
            actLabel = `MỞ (${def.unlockCost.toLocaleString()})`;
          } else if (prog.status === 'ready') {
            actTheme = 'gold';
            actLabel = `THU +${(def.rewardGoldPerUnit * Math.max(1, count)).toLocaleString()}`;
          } else if (prog.status === 'producing') {
            actTheme = 'disabled';
            actLabel = `CHỜ ${formatFarmDuration(prog.remainingSec)}`;
          }
          drawGlossyButton(ctx, lx + 16, sy + 76, 126, 38, {
            theme: actTheme,
            label: actLabel,
            hovered: actTheme !== 'disabled' && this.isHover(lx + 16, sy + 76, 126, 38),
            fontSize: 11,
            radius: 7
          });

          if (zState?.unlocked && count < def.maxCount) {
            const upgCost = getAnimalUnitCost(zoneId, count);
            drawGlossyButton(ctx, lx + 148, sy + 76, 102, 38, {
              theme: this.store.profile.gold >= upgCost ? 'blue' : 'disabled',
              label: `+1 (${upgCost.toLocaleString()})`,
              hovered: this.store.profile.gold >= upgCost && this.isHover(lx + 148, sy + 76, 102, 38),
              fontSize: 10.5,
              radius: 7
            });
          } else if (zState?.unlocked) {
            drawGlossyButton(ctx, lx + 148, sy + 76, 102, 38, {
              theme: 'disabled',
              label: 'MAX CẤP',
              fontSize: 10.5,
              radius: 7
            });
          }
        });
      }

      const hasReady = this.farm.hasReadyHarvest();
      drawGlossyButton(ctx, lx + 14, ly + lh - 50, lw - 28, 40, {
        theme: hasReady ? 'green' : 'disabled',
        label: hasReady ? 'THU HOẠCH TẤT CẢ!' : 'CHƯA CÓ KHU NÀO CHÍN',
        hovered: hasReady && this.isHover(lx + 14, ly + lh - 50, lw - 28, 40),
        fontSize: 12.5,
        radius: 8
      });
    }

    // CỘT PHẢI: KHUNG CẢNH THREE.JS 3D GÓC NHÌN 3/4
    this.farm3d.setViewportSize(viewW, viewH);
    drawBeveledPanel(ctx, rx, ly, rw, lh - dockH - 2, { theme: 'royal', radius: 12, borderWidth: 4 });
    this.farm3d.updateAndRender(
      this.farm,
      this.selectedZoneId ? -1 : this.selectedPlotIndex,
      this.hoveredPlotIndex,
      0.016,
      this.store.getSettings().reducedMotion,
      this.selectedZoneId,
      this.hoveredZoneId
    );
    const threeCanvas = this.farm3d.getDomCanvas();
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(viewX, viewY, viewW, viewH, 8);
    ctx.clip();

    if (threeCanvas && this.farm3d.isWebGLReady()) {
      ctx.drawImage(threeCanvas, viewX, viewY, viewW, viewH);
    } else {
      ctx.fillStyle = '#0C4A6E';
      ctx.fillRect(viewX, viewY, viewW, viewH);
    }

    const zoomPct = Math.round(this.farm3d.zoomLevel * 100);
    drawOutlinedText(ctx, `THREE.JS 3D (${zoomPct}%) • Kéo trượt 2 phía • Chuột phải xoay`, viewX + 12, viewY + 20, {
      font: `800 10.5px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#0F172A',
      lineWidth: 2.5
    });

    // Cây chín: chỉ hiện icon cái rổ nhỏ (không chữ CHÍN, không số đếm). Cây đang lớn: chỉ hiện số đếm khi di chuột vào!
    const nextUnlockCost = this.farm.getNextPlotUnlockCost();
    farmState.plots.forEach((plot, idx) => {
      const overlay = this.getPlotOverlayState(idx, now);
      if (overlay === 'none') return;

      if (overlay === 'basket') {
        const b = this.getHarvestBasketRect(idx, viewX, viewY, viewW, viewH);
        const hovBasket = this.isHover(b.x, b.y, b.w, b.h) || idx === this.hoveredPlotIndex;
        this.drawHarvestBasketIcon(ctx, b.cx, b.cy, hovBasket, now);
        return;
      }

      const prog = this.farm.getPlotProgress(plot, now);
      const isSel = !this.selectedZoneId && idx === this.selectedPlotIndex;
      const pt = this.farm3d.projectPlotToViewport(idx, viewX, viewY, viewW, viewH);
      let pillText = `#${idx + 1}`;
      let pillColor = '#E2E8F0';
      if (overlay === 'buy') {
        pillText = `MUA #${idx + 1} (${nextUnlockCost.toLocaleString()})`;
        pillColor = '#FDE047';
      } else if (overlay === 'timer') {
        pillText = formatFarmDuration(prog.remainingSec);
        pillColor = '#FEF08A';
      }

      const tagW = overlay === 'buy' ? 88 : overlay === 'timer' ? 54 : 34;
      const pillX = Math.max(viewX + tagW / 2 + 4, Math.min(viewX + viewW - tagW / 2 - 4, pt.x));
      const pillY = Math.max(viewY + 34, Math.min(viewY + viewH - 22, pt.y + 8));
      ctx.fillStyle = isSel ? 'rgba(180, 83, 9, 0.92)' : 'rgba(15, 23, 42, 0.8)';
      ctx.beginPath();
      ctx.roundRect(pillX - tagW / 2, pillY, tagW, 17, 5);
      ctx.fill();
      ctx.strokeStyle = isSel ? '#FACC15' : '#475569';
      ctx.lineWidth = isSel ? 1.8 : 1;
      ctx.stroke();

      ctx.font = `800 9.5px ${GUNNY_NUM_FONT}`;
      ctx.fillStyle = pillColor;
      ctx.textAlign = 'center';
      ctx.fillText(pillText, pillX, pillY + 12);
    });

    (['chicken', 'cow', 'fish'] as FarmAnimalZoneId[]).forEach((zoneId) => {
      const def = FARM_ANIMAL_ZONES[zoneId];
      const zState = farmState.animals?.[zoneId];
      const prog = this.farm.getAnimalProgress(zState, now);
      const pt = this.farm3d.projectZoneToViewport(zoneId, viewX, viewY, viewW, viewH);
      const isSel = this.selectedZoneId === zoneId;
      const shortName = zoneId === 'chicken' ? 'Gà' : zoneId === 'cow' ? 'Bò' : 'Cá';

      let pillText = `${shortName} (${zState?.count ?? 0}) Ăn`;
      let pillColor = '#FDE047';
      if (prog.status === 'locked') {
        pillText = `${shortName} (${def.unlockCost.toLocaleString()})`;
        pillColor = '#94A3B8';
      } else if (prog.status === 'producing') {
        pillText = `${shortName} ${formatFarmDuration(prog.remainingSec)}`;
        pillColor = '#7DD3FC';
      } else if (prog.status === 'ready') {
        pillText = `${shortName} THU NGAY!`;
        pillColor = '#4ADE80';
      }

      const pillX = Math.max(viewX + 54, Math.min(viewX + viewW - 54, pt.x));
      const pillY = Math.max(viewY + 36, Math.min(viewY + viewH - 24, pt.y + 12));
      ctx.fillStyle = isSel ? 'rgba(180, 83, 9, 0.92)' : 'rgba(15, 23, 42, 0.82)';
      ctx.beginPath();
      ctx.roundRect(pillX - 50, pillY, 100, 20, 6);
      ctx.fill();
      ctx.strokeStyle = prog.status === 'ready' ? '#4ADE80' : isSel ? '#FACC15' : '#475569';
      ctx.lineWidth = isSel || prog.status === 'ready' ? 2 : 1;
      ctx.stroke();

      ctx.font = `800 10px ${GUNNY_NUM_FONT}`;
      ctx.fillStyle = pillColor;
      ctx.textAlign = 'center';
      ctx.fillText(pillText, pillX, pillY + 14);
    });

    // Thanh nút Sáng/Hoàng Hôn + Zoom + / - / 1:1 / Mở rộng góc trên phải khung 3D
    const tbY = viewY + 6;
    const tbRight = viewX + viewW - 6;
    drawGlossyButton(ctx, tbRight - 242, tbY, 50, 28, {
      theme: this.farm3d.timeOfDay === 'sunset' ? 'orange' : 'gold',
      label: this.farm3d.timeOfDay === 'sunset' ? 'CHIỀU' : 'SÁNG',
      hovered: this.isHover(tbRight - 242, tbY, 50, 28),
      fontSize: 10.5,
      radius: 6
    });
    drawGlossyButton(ctx, tbRight - 188, tbY, 34, 28, {
      theme: 'slate',
      label: '-',
      hovered: this.isHover(tbRight - 188, tbY, 34, 28),
      fontSize: 15,
      radius: 6
    });
    drawGlossyButton(ctx, tbRight - 150, tbY, 34, 28, {
      theme: 'slate',
      label: '+',
      hovered: this.isHover(tbRight - 150, tbY, 34, 28),
      fontSize: 15,
      radius: 6
    });
    drawGlossyButton(ctx, tbRight - 112, tbY, 44, 28, {
      theme: 'blue',
      label: '1:1',
      hovered: this.isHover(tbRight - 112, tbY, 44, 28),
      fontSize: 11.5,
      radius: 6
    });
    drawGlossyButton(ctx, tbRight - 64, tbY, 64, 28, {
      theme: this.isExpanded3D ? 'orange' : 'gold',
      label: this.isExpanded3D ? 'THU GỌN' : 'TOÀN CẢNH',
      hovered: this.isHover(tbRight - 64, tbY, 64, 28),
      fontSize: 9.5,
      radius: 6
    });

    // Hai nút mũi tên ◀ / ▶ lướt camera sang trái / phải nhanh
    const arrowY = viewY + viewH / 2 - 22;
    drawGlossyButton(ctx, viewX + 6, arrowY, 28, 44, {
      theme: 'slate',
      label: '◀',
      hovered: this.isHover(viewX + 6, arrowY, 28, 44),
      fontSize: 14,
      radius: 8
    });
    drawGlossyButton(ctx, viewX + viewW - 34, arrowY, 28, 44, {
      theme: 'slate',
      label: '▶',
      hovered: this.isHover(viewX + viewW - 34, arrowY, 28, 44),
      fontSize: 14,
      radius: 8
    });

    // Nút Thả Câu / Giật Cần nhanh ngay trên góc phải dưới Hồ Câu Cá 3D
    const fishBtnX = viewX + viewW - 148;
    const fishBtnY = viewY + viewH - 42;
    let fishTheme: 'blue' | 'orange' | 'green' = 'blue';
    let fishLabel = `CÂU CÁ (${this.store.profile.gold >= FISHING_BAIT_COST ? FISHING_BAIT_COST : '0'})`;
    if (this.fishingPhase === 'waiting') {
      fishTheme = 'orange';
      fishLabel = 'ĐANG ĐỢI CÁ...';
    } else if (this.fishingPhase === 'biting') {
      fishTheme = 'green';
      fishLabel = 'GIẬT CẦN NGAY!';
    }
    drawGlossyButton(ctx, fishBtnX, fishBtnY, 140, 34, {
      theme: fishTheme,
      label: fishLabel,
      hovered: this.isHover(fishBtnX, fishBtnY, 140, 34),
      fontSize: 11.5,
      radius: 8
    });

    if (this.fishingCombo > 0) {
      drawOutlinedText(ctx, `COMBO CÂU x${this.fishingCombo} (+${this.fishingCombo * 10}% Vàng)`, fishBtnX + 70, fishBtnY - 26, {
        font: `800 10px ${GUNNY_NUM_FONT}`,
        fill: '#FDE047',
        stroke: '#0F172A',
        lineWidth: 2.2,
        align: 'center'
      });
    }

    if (this.fishingPhase === 'biting') {
      const gx = fishBtnX - 10;
      const gy = fishBtnY - 18;
      const gw = 150;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.beginPath();
      ctx.roundRect(gx, gy, gw, 12, 5);
      ctx.fill();
      // Vùng xanh bắt cá (15%..85%) & Vùng vàng Hoàn Hảo x1.5 (35%..65%)
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(gx + gw * 0.15, gy + 2, gw * 0.7, 8);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(gx + gw * 0.35, gy + 1, gw * 0.3, 10);
      // Kim chạy
      const needleX = gx + 2 + (gw - 4) * Math.max(0, Math.min(1, this.fishingGaugePos));
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(needleX - 2, gy - 2, 4, 16);
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1;
      ctx.strokeRect(needleX - 2, gy - 2, 4, 16);
    }

    ctx.restore();

    // THANH ĐIỀU KHIỂN ĐỐI TƯỢNG ĐANG CHỌN (Ô Đất #1..6 hoặc Khu Nuôi Gà / Bò / Cá)
    const dockY = ly + lh - dockH + 6;
    drawBeveledPanel(ctx, rx, dockY, rw, dockH - 6, { theme: 'dark_wood', radius: 10, borderWidth: 3 });

    if (this.selectedZoneId) {
      const def = FARM_ANIMAL_ZONES[this.selectedZoneId];
      const zState = farmState.animals?.[this.selectedZoneId];
      const prog = this.farm.getAnimalProgress(zState, now);
      const count = zState?.count ?? 0;

      drawOutlinedText(ctx, `${def.name} (${count}/${def.maxCount}):`, rx + 16, dockY + 24, {
        font: `800 13px ${GUNNY_FONT}`,
        fill: '#FACC15',
        stroke: '#0F172A',
        lineWidth: 2.2
      });
      let zDesc = `Mở khu chỉ ${def.unlockCost.toLocaleString()} Vàng để thu ${def.productName}!`;
      if (prog.status === 'idle') zDesc = `Sẵn sàng cho ăn (${def.feedCost === 0 ? 'Miễn phí' : `${def.feedCost} Vàng`}) -> +${(def.rewardGoldPerUnit * Math.max(1, count)).toLocaleString()} Vàng`;
      else if (prog.status === 'producing') zDesc = `Đang sản xuất ${def.productName} • còn ${prog.remainingSec}s`;
      else if (prog.status === 'ready') zDesc = `Thu ngay +${(def.rewardGoldPerUnit * Math.max(1, count)).toLocaleString()} Vàng (+${def.rewardExp} EXP)!`;

      ctx.font = `700 11.5px ${GUNNY_FONT}`;
      ctx.fillStyle = '#E2E8F0';
      ctx.textAlign = 'left';
      ctx.fillText(zDesc, rx + 16, dockY + 44, rw - 260);

      if (prog.status === 'locked') {
        drawGlossyButton(ctx, rx + rw - 196, dockY + 9, 182, 38, {
          theme: this.store.profile.gold >= def.unlockCost ? 'gold' : 'disabled',
          label: `MỞ KHU (${def.unlockCost.toLocaleString()})`,
          hovered: this.isHover(rx + rw - 196, dockY + 9, 182, 38),
          fontSize: 12,
          radius: 8
        });
      } else {
        const mainTheme = prog.status === 'ready' ? 'gold' : prog.status === 'idle' ? 'green' : 'disabled';
        const mainLabel = prog.status === 'ready' ? 'THU HOẠCH' : prog.status === 'idle' ? 'CHO ĂN' : `CHỜ ${prog.remainingSec}s`;
        drawGlossyButton(ctx, rx + rw - 236, dockY + 9, 114, 38, {
          theme: mainTheme,
          label: mainLabel,
          hovered: mainTheme !== 'disabled' && this.isHover(rx + rw - 236, dockY + 9, 114, 38),
          fontSize: 11.5,
          radius: 8
        });
        if (count < def.maxCount) {
          const upgCost = getAnimalUnitCost(this.selectedZoneId, count);
          drawGlossyButton(ctx, rx + rw - 114, dockY + 9, 100, 38, {
            theme: this.store.profile.gold >= upgCost ? 'blue' : 'disabled',
            label: `+1 (${upgCost.toLocaleString()})`,
            hovered: this.store.profile.gold >= upgCost && this.isHover(rx + rw - 114, dockY + 9, 100, 38),
            fontSize: 11,
            radius: 8
          });
        } else {
          drawGlossyButton(ctx, rx + rw - 114, dockY + 9, 100, 38, {
            theme: 'disabled',
            label: 'MAX CẤP',
            fontSize: 11,
            radius: 8
          });
        }
      }
    } else {
      const activePlot = farmState.plots[this.selectedPlotIndex] ?? farmState.plots[0];
      const activeProg = this.farm.getPlotProgress(activePlot, now);
      const activeSeed = getSeedDef(activePlot.seedId);

      drawOutlinedText(ctx, `Ô #${activePlot.index + 1}:`, rx + 16, dockY + 24, {
        font: `800 13px ${GUNNY_FONT}`,
        fill: '#FACC15',
        stroke: '#0F172A',
        lineWidth: 2.2
      });
      let statusDesc = 'Đất trống — sẵn sàng gieo hạt';
      if (activeProg.status === 'locked') statusDesc = `Chưa mở (${nextUnlockCost.toLocaleString()} Vàng)`;
      else if (activeProg.status === 'ready') statusDesc = `${activeSeed?.name} chín! Thu +${activeSeed?.harvestGold.toLocaleString()} Vàng`;
      else if (activeProg.status === 'growing') statusDesc = `${activeSeed?.name} còn ${activeProg.remainingSec}s${activePlot.watered ? ' (Đã tưới)' : ''}`;
      ctx.font = `700 11.5px ${GUNNY_FONT}`;
      ctx.fillStyle = '#E2E8F0';
      ctx.textAlign = 'left';
      ctx.fillText(statusDesc, rx + 16, dockY + 44, rw - 260);

      if (activeProg.status === 'locked') {
        drawGlossyButton(ctx, rx + rw - 196, dockY + 9, 182, 38, {
          theme: this.store.profile.gold >= nextUnlockCost ? 'gold' : 'disabled',
          label: `MỞ Ô (${nextUnlockCost.toLocaleString()})`,
          hovered: this.isHover(rx + rw - 196, dockY + 9, 182, 38),
          fontSize: 12.5,
          radius: 8
        });
      } else if (activeProg.status === 'empty') {
        const selSeed = getSeedDef(this.selectedSeedId);
        drawGlossyButton(ctx, rx + rw - 196, dockY + 9, 182, 38, {
          theme: 'green',
          label: `TRỒNG ${selSeed?.name.toUpperCase() ?? 'CÂY'}`,
          hovered: this.isHover(rx + rw - 196, dockY + 9, 182, 38),
          fontSize: 12,
          radius: 8
        });
      } else if (activeProg.status === 'ready') {
        drawGlossyButton(ctx, rx + rw - 196, dockY + 9, 182, 38, {
          theme: 'gold',
          label: `THU HOẠCH (+${activeSeed?.harvestGold.toLocaleString()})`,
          hovered: this.isHover(rx + rw - 196, dockY + 9, 182, 38),
          fontSize: 12,
          radius: 8
        });
      } else {
        drawGlossyButton(ctx, rx + rw - 236, dockY + 9, 108, 38, {
          theme: activePlot.watered ? 'disabled' : 'blue',
          label: activePlot.watered ? 'ĐÃ TƯỚI' : 'TƯỚI (-35%)',
          hovered: !activePlot.watered && this.isHover(rx + rw - 236, dockY + 9, 108, 38),
          fontSize: 11.5,
          radius: 8
        });
        drawGlossyButton(ctx, rx + rw - 120, dockY + 9, 106, 38, {
          theme: this.store.profile.gold >= FERTILIZE_COST_GOLD ? 'orange' : 'disabled',
          label: `BÓN (${FERTILIZE_COST_GOLD})`,
          hovered: this.store.profile.gold >= FERTILIZE_COST_GOLD && this.isHover(rx + rw - 120, dockY + 9, 106, 38),
          fontSize: 11.5,
          radius: 8
        });
      }
    }

    for (const s of this.sparks) {
      const alpha = Math.max(0, 1 - s.life / s.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (s.text) {
        drawOutlinedText(ctx, s.text, s.x, s.y, {
          font: `800 15px ${GUNNY_NUM_FONT}`,
          fill: s.color,
          stroke: '#052E16',
          lineWidth: 3,
          align: 'center'
        });
      }
      ctx.restore();
    }

    drawOutlinedText(ctx, this.feedbackMessage, px + pw / 2, py + ph - 18, {
      font: `800 13px ${GUNNY_FONT}`,
      fill: this.feedbackColor,
      stroke: '#2B180A',
      lineWidth: 2.5,
      align: 'center'
    });

    ctx.restore();
  }

  public handleFishingTrigger(rngFn: () => number = Math.random): void {
    this.selectedZoneId = 'fish';
    if (this.fishingPhase === 'idle') {
      const cast = this.farm.startFishingCast();
      this.fishingPhase = 'waiting';
      this.fishingTimer = 0;
      this.fishingBiteAt = 1.35 + rngFn() * 1.45;
      this.farm3d.setFishingVisualState('waiting');
      this.feedbackMessage = cast.message;
      this.feedbackColor = '#7DD3FC';
      this.sounds.playCardFlip();
      return;
    }

    const caught = this.fishingPhase === 'biting';
    const isPerfect = caught && this.fishingGaugePos >= 0.35 && this.fishingGaugePos <= 0.65;
    const activeCombo = this.fishingCombo;
    this.fishingPhase = 'idle';
    this.fishingTimer = 0;
    this.farm3d.setFishingVisualState('idle');
    const res = this.farm.resolveFishingCatch(caught, rngFn, {
      perfect: isPerfect,
      combo: activeCombo
    });
    this.feedbackMessage = res.message;
    this.feedbackColor = res.ok ? '#4ADE80' : '#FCA5A5';
    if (res.ok) {
      this.fishingCombo = Math.min(5, activeCombo + 1);
      this.sounds.playGemProc();
      const label = res.perfect ? `HOÀN HẢO! +${res.gold.toLocaleString()}` : `+${res.gold.toLocaleString()}`;
      this.spawnZoneFeedback('fish', '#FACC15', label);
    } else {
      this.fishingCombo = 0;
      this.sounds.playTimerBeep();
    }
  }

  private performPrimaryZoneAction(zoneId: FarmAnimalZoneId): void {
    this.selectedZoneId = zoneId;
    if (zoneId === 'fish' && this.fishingPhase !== 'idle') {
      this.handleFishingTrigger();
      return;
    }
    this.activeLeftTab = 'animals';
    const now = Date.now();
    const zState = this.farm.getState().animals?.[zoneId];
    const prog = this.farm.getAnimalProgress(zState, now);

    if (prog.status === 'locked') {
      const res = this.farm.unlockOrUpgradeAnimalZone(zoneId);
      this.feedbackMessage = res.message;
      this.feedbackColor = res.ok ? '#4ADE80' : '#FCA5A5';
      if (res.ok) {
        this.sounds.playGemProc();
        this.spawnZoneFeedback(zoneId, '#FACC15', 'MỞ KHU!');
      } else {
        this.sounds.playTimerBeep();
      }
      return;
    }

    if (prog.status === 'idle') {
      const res = this.farm.feedAnimalZone(zoneId, now);
      this.feedbackMessage = res.message;
      this.feedbackColor = res.ok ? '#4ADE80' : '#FCA5A5';
      if (res.ok) {
        this.sounds.playCardFlip();
        this.spawnZoneFeedback(zoneId, '#38BDF8', 'CHO ĂN!');
      } else {
        this.sounds.playTimerBeep();
      }
      return;
    }

    if (prog.status === 'ready') {
      const res = this.farm.collectAnimalZone(zoneId, now);
      this.feedbackMessage = res.message;
      this.feedbackColor = res.ok ? '#4ADE80' : '#FCA5A5';
      if (res.ok) {
        this.sounds.playGemProc();
        this.spawnZoneFeedback(zoneId, '#FACC15', `+${res.gold.toLocaleString()}`);
      }
      return;
    }

    this.feedbackMessage = `${FARM_ANIMAL_ZONES[zoneId].name} đang sản xuất (còn ${prog.remainingSec}s).`;
    this.feedbackColor = '#FEF08A';
    this.sounds.playClick();
  }

  private performPrimaryPlotAction(plotIndex: number): void {
    this.selectedZoneId = null;
    this.selectedPlotIndex = plotIndex;
    const now = Date.now();
    const plot = this.farm.getState().plots[plotIndex];
    if (!plot) return;
    const prog = this.farm.getPlotProgress(plot, now);

    if (prog.status === 'locked') {
      const res = this.farm.unlockPlot(plotIndex);
      this.feedbackMessage = res.message;
      this.feedbackColor = res.ok ? '#4ADE80' : '#FCA5A5';
      if (res.ok) {
        this.sounds.playGemProc();
        this.spawnPlotFeedback(plotIndex, '#FACC15', 'MỞ ĐẤT!');
      } else {
        this.sounds.playTimerBeep();
      }
      return;
    }

    if (prog.status === 'empty') {
      const res = this.farm.plantSeed(plotIndex, this.selectedSeedId, now);
      this.feedbackMessage = res.message;
      this.feedbackColor = res.ok ? '#4ADE80' : '#FCA5A5';
      if (res.ok) {
        this.sounds.playCardFlip();
        this.spawnPlotFeedback(plotIndex, '#4ADE80', 'GIEO HẠT');
      } else {
        this.sounds.playTimerBeep();
      }
      return;
    }

    if (prog.status === 'ready') {
      const res = this.farm.harvestPlot(plotIndex, now);
      this.feedbackMessage = res.message;
      this.feedbackColor = res.ok ? '#4ADE80' : '#FCA5A5';
      if (res.ok) {
        this.sounds.playGemProc();
        this.farm3d.triggerChickenCelebrate();
        this.spawnPlotFeedback(plotIndex, '#FACC15', `+${res.gold.toLocaleString()}`);
      }
      return;
    }

    // Nếu đang trồng và click trực tiếp vào ô đất 3D -> tự động tưới nếu chưa tưới
    if (!plot.watered) {
      const res = this.farm.waterPlot(plotIndex, now);
      this.feedbackMessage = res.message;
      this.feedbackColor = res.ok ? '#38BDF8' : '#FCA5A5';
      if (res.ok) {
        this.sounds.playHeal();
        this.farm3d.triggerWateringAnimation(plotIndex);
        this.spawnPlotFeedback(plotIndex, '#38BDF8', '-35%');
      }
    } else {
      this.feedbackMessage = `Ô #${plotIndex + 1} đang lớn (còn ${prog.remainingSec}s). Có thể bấm Bón Phân bên dưới!`;
      this.feedbackColor = '#FEF08A';
      this.sounds.playClick();
    }
  }

  public handleClick(screenX: number, screenY: number): boolean {
    const { pw, px, py, lx, ly, lw, lh, rx, rw, dockH, viewX, viewY, viewW, viewH } = this.getLayout();

    if (isPointInRect(screenX, screenY, px + pw - 42, py + 12, 30, 30)) {
      return false;
    }

    // 1. Tab Trồng Cây vs Chăn Nuôi (Gà•Bò•Cá) bên trái (khi không ở Toàn Cảnh)
    if (!this.isExpanded3D) {
      const tabW = (lw - 28) / 2;
      if (isPointInRect(screenX, screenY, lx + 10, ly + 8, tabW, 28)) {
        this.activeLeftTab = 'crops';
        this.selectedZoneId = null;
        this.sounds.playClick();
        return true;
      }
      if (isPointInRect(screenX, screenY, lx + 18 + tabW, ly + 8, tabW, 28)) {
        this.activeLeftTab = 'animals';
        if (!this.selectedZoneId) this.selectedZoneId = 'chicken';
        this.sounds.playClick();
        return true;
      }

      if (this.activeLeftTab === 'crops') {
        for (let idx = 0; idx < FARM_SEEDS.length; idx++) {
          const sy = ly + 42 + idx * 59;
          if (isPointInRect(screenX, screenY, lx + 10, sy, lw - 20, 53)) {
            this.selectedSeedId = FARM_SEEDS[idx].id;
            this.selectedZoneId = null;
            this.feedbackMessage = `Đã chọn hạt ${FARM_SEEDS[idx].name}. Click ô đất 3D để gieo trồng!`;
            this.feedbackColor = '#FEF08A';
            this.sounds.playClick();
            return true;
          }
        }
      } else {
        const zoneOrder: FarmAnimalZoneId[] = ['chicken', 'cow', 'fish'];
        for (let idx = 0; idx < zoneOrder.length; idx++) {
          const zoneId = zoneOrder[idx];
          const sy = ly + 44 + idx * 140;
          if (!isPointInRect(screenX, screenY, lx + 10, sy, lw - 20, 128)) continue;
          if (isPointInRect(screenX, screenY, lx + 148, sy + 76, 102, 38)) {
            this.selectedZoneId = zoneId;
            const res = this.farm.unlockOrUpgradeAnimalZone(zoneId);
            this.feedbackMessage = res.message;
            this.feedbackColor = res.ok ? '#4ADE80' : '#FCA5A5';
            if (res.ok) {
              this.sounds.playGemProc();
              this.spawnZoneFeedback(zoneId, '#FACC15', 'NÂNG CẤP!');
            } else {
              this.sounds.playTimerBeep();
            }
            return true;
          }
          this.performPrimaryZoneAction(zoneId);
          return true;
        }
      }

      // 2. Nút Thu Hoạch Tất Cả (gom cả cây trồng lẫn Gà/Bò/Cá)
      if (isPointInRect(screenX, screenY, lx + 14, ly + lh - 50, lw - 28, 40)) {
        const res = this.farm.harvestAll();
        this.feedbackMessage = res.message;
        this.feedbackColor = res.count > 0 ? '#4ADE80' : '#FCA5A5';
        if (res.count > 0) {
          this.sounds.playGemProc();
          this.farm3d.triggerChickenCelebrate();
          this.spawnPlotFeedback(this.selectedPlotIndex, '#FACC15', `+${res.totalGold.toLocaleString()} Vàng`);
        } else {
          this.sounds.playTimerBeep();
        }
        return true;
      }
    }

    // 2.5 Thanh nút Sáng/Chiều / Zoom / Reset / Toàn Cảnh góc trên phải khung 3D
    const tbY = viewY + 6;
    const tbRight = viewX + viewW - 6;
    if (isPointInRect(screenX, screenY, tbRight - 242, tbY, 50, 28)) {
      const tod = this.farm3d.toggleTimeOfDay();
      this.feedbackMessage = tod === 'sunset' ? 'Đã bật ánh sáng Hoàng Hôn Ấm Áp!' : 'Đã bật ánh sáng Nắng Ban Mai rực rỡ!';
      this.feedbackColor = '#FEF08A';
      this.sounds.playClick();
      return true;
    }
    if (isPointInRect(screenX, screenY, tbRight - 188, tbY, 34, 28)) {
      const z = this.farm3d.zoomBy(-0.2);
      this.feedbackMessage = `Thu nhỏ thế giới nông trại: ${Math.round(z * 100)}%`;
      this.feedbackColor = '#BAE6FD';
      this.sounds.playClick();
      return true;
    }
    if (isPointInRect(screenX, screenY, tbRight - 150, tbY, 34, 28)) {
      const z = this.farm3d.zoomBy(0.2);
      this.feedbackMessage = `Phóng to thế giới nông trại: ${Math.round(z * 100)}%`;
      this.feedbackColor = '#BAE6FD';
      this.sounds.playClick();
      return true;
    }
    if (isPointInRect(screenX, screenY, tbRight - 112, tbY, 44, 28)) {
      this.farm3d.resetCamera();
      this.feedbackMessage = 'Đã đặt lại góc nhìn 3/4 mặc định (100%)!';
      this.feedbackColor = '#FEF08A';
      this.sounds.playClick();
      return true;
    }
    if (isPointInRect(screenX, screenY, tbRight - 64, tbY, 64, 28)) {
      this.isExpanded3D = !this.isExpanded3D;
      const next = this.getLayout();
      this.farm3d.setViewportSize(next.viewW, next.viewH);
      this.feedbackMessage = this.isExpanded3D ? 'Đang xem Nông Trại 3D Toàn Cảnh!' : 'Đã thu gọn về chế độ chọn hạt giống.';
      this.feedbackColor = '#FEF08A';
      this.sounds.playClick();
      return true;
    }

    // Nút mũi tên ◀ / ▶ trượt camera sang trái / phải
    const arrowY = viewY + viewH / 2 - 22;
    if (isPointInRect(screenX, screenY, viewX + 6, arrowY, 28, 44)) {
      this.farm3d.panByScreenDelta(110, 0);
      this.sounds.playClick();
      return true;
    }
    if (isPointInRect(screenX, screenY, viewX + viewW - 34, arrowY, 28, 44)) {
      this.farm3d.panByScreenDelta(-110, 0);
      this.sounds.playClick();
      return true;
    }

    // Nút CÂU CÁ / GIẬT CẦN NGAY trên góc phải dưới khung 3D
    if (isPointInRect(screenX, screenY, viewX + viewW - 148, viewY + viewH - 42, 140, 34)) {
      this.handleFishingTrigger();
      return true;
    }

    // 3. Click trực tiếp vào icon cái rổ thu hoạch hoặc raycast 3D vào Ô đất / Khu Gà / Bò / Cá
    if (isPointInRect(screenX, screenY, viewX, viewY, viewW, viewH)) {
      const nowClick = Date.now();
      const plots = this.farm.getState().plots;
      for (let i = 0; i < plots.length; i++) {
        if (this.farm.getPlotProgress(plots[i], nowClick).status !== 'ready') continue;
        const b = this.getHarvestBasketRect(i, viewX, viewY, viewW, viewH);
        if (isPointInRect(screenX, screenY, b.x, b.y, b.w, b.h)) {
          this.performPrimaryPlotAction(i);
          return true;
        }
      }

      const target = this.farm3d.pickTargetAt((screenX - viewX) / viewW, (screenY - viewY) / viewH);
      if (target && target.kind === 'plot') {
        this.performPrimaryPlotAction(target.plotIndex);
      } else if (target && target.kind === 'zone') {
        this.performPrimaryZoneAction(target.zoneId);
      }
      return true;
    }

    // 4. Nút trên Thanh Điều Khiển Đang Chọn (Khu Chăn Nuôi hoặc Ô Đất)
    const dockY = ly + lh - dockH + 6;
    const now = Date.now();
    if (this.selectedZoneId) {
      const zState = this.farm.getState().animals?.[this.selectedZoneId];
      const zProg = this.farm.getAnimalProgress(zState, now);
      if (zProg.status === 'locked') {
        if (isPointInRect(screenX, screenY, rx + rw - 196, dockY + 9, 182, 38)) {
          this.performPrimaryZoneAction(this.selectedZoneId);
        }
        return true;
      }
      if (isPointInRect(screenX, screenY, rx + rw - 236, dockY + 9, 114, 38)) {
        this.performPrimaryZoneAction(this.selectedZoneId);
        return true;
      }
      if (isPointInRect(screenX, screenY, rx + rw - 114, dockY + 9, 100, 38)) {
        const res = this.farm.unlockOrUpgradeAnimalZone(this.selectedZoneId);
        this.feedbackMessage = res.message;
        this.feedbackColor = res.ok ? '#4ADE80' : '#FCA5A5';
        if (res.ok) {
          this.sounds.playGemProc();
          this.spawnZoneFeedback(this.selectedZoneId, '#FACC15', 'NÂNG CẤP!');
        } else {
          this.sounds.playTimerBeep();
        }
        return true;
      }
      return true;
    }

    const activePlot = this.farm.getState().plots[this.selectedPlotIndex] ?? this.farm.getState().plots[0];
    const activeProg = this.farm.getPlotProgress(activePlot, now);

    if (activeProg.status === 'growing') {
      if (isPointInRect(screenX, screenY, rx + rw - 236, dockY + 9, 108, 38)) {
        const res = this.farm.waterPlot(activePlot.index, now);
        this.feedbackMessage = res.message;
        this.feedbackColor = res.ok ? '#38BDF8' : '#FCA5A5';
        if (res.ok) {
          this.sounds.playHeal();
          this.farm3d.triggerWateringAnimation(activePlot.index);
          this.spawnPlotFeedback(activePlot.index, '#38BDF8', '-35%');
        } else {
          this.sounds.playTimerBeep();
        }
        return true;
      }
      if (isPointInRect(screenX, screenY, rx + rw - 120, dockY + 9, 106, 38)) {
        const res = this.farm.fertilizePlot(activePlot.index, now);
        this.feedbackMessage = res.message;
        this.feedbackColor = res.ok ? '#FACC15' : '#FCA5A5';
        if (res.ok) {
          this.sounds.playGemProc();
          this.spawnPlotFeedback(activePlot.index, '#FACC15', 'CHÍN NGAY!');
        } else {
          this.sounds.playTimerBeep();
        }
        return true;
      }
    } else if (isPointInRect(screenX, screenY, rx + rw - 196, dockY + 9, 182, 38)) {
      this.performPrimaryPlotAction(activePlot.index);
      return true;
    }

    return true;
  }
}
