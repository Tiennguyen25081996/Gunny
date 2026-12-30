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
import { SoundManager } from '../core/SoundManager';
import { Farm3DRenderer } from './Farm3DRenderer';
import { BED } from './FarmLandscape';
import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT } from '../physics/constants';
import { isPointInRect } from './GunnyTheme';

const ZONES = ['chicken', 'cow', 'fish'] as const;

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

export class FarmUI {
  private store: PlayerStore;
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
  public feedbackMessage: string = 'Kéo để di chuyển  ·  Chuột phải để xoay  ·  Cuộn hoặc chụm hai ngón để thu phóng';
  public feedbackColor: string = '#FEF08A';
  private sparks: FarmSpark[] = [];
  public hoverX: number = -1;
  public hoverY: number = -1;

  constructor(sounds: SoundManager, onGoldDelta?: FarmSystem['onGoldDelta']) {
    this.store = PlayerStore.getInstance();
    this.sounds = sounds;
    this.farm = new FarmSystem(this.store);
    this.farm.onGoldDelta = onGoldDelta;
    const { viewW, viewH } = this.getLayout();
    this.farm3d = new Farm3DRenderer(viewW, viewH);
  }

  public getLayout() {
    const pw = 1140;
    const ph = 648;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;
    const lx = px + 14;
    const ly = py + 66;
    const lw = 266;
    const lh = ph - 106;
    const rx = this.isExpanded3D ? lx : lx + lw + 12;
    const rw = px + pw - 14 - rx;
    const dockH = 64;
    const viewX = rx;
    const viewY = ly;
    const viewW = rw;
    const viewH = lh - dockH - 2;
    return { pw, ph, px, py, lx, ly, lw, lh, rx, rw, dockH, viewX, viewY, viewW, viewH };
  }

  public setHover(x: number, y: number): void {
    this.hoverX = x;
    this.hoverY = y;
    const { viewX, viewY, viewW, viewH } = this.getLayout();
    if (this.isPointIn3DViewport(x, y)) {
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
    if (this.fishingPhase !== 'idle' && isPointInRect(x, y, viewX + viewW - 434, viewY + viewH - 42, 278, 34)) return false;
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

    const { viewW, viewH } = this.getLayout();
    this.farm3d.setViewportSize(viewW, viewH);
    this.farm3d.updateAndRender(
      this.farm,
      this.selectedZoneId ? -1 : this.selectedPlotIndex,
      this.hoveredPlotIndex,
      dt,
      this.store.getSettings().reducedMotion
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
    if (this.store.getSettings().reducedMotion) return;
    const { viewX, viewY, viewW, viewH } = this.getLayout();
    const pt = this.farm3d.projectPlotToViewport(plotIndex, viewX, viewY, viewW, viewH);
    if (label) {
      this.sparks.push({ x: pt.x, y: pt.y - 24, vx: 0, vy: -40, color, text: label, life: 0, maxLife: 1.25 });
    }
  }

  private spawnZoneFeedback(zoneId: FarmAnimalZoneId, color: string, label?: string): void {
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
    const cx = pt.x;
    const cy = pt.y - 14;
    return { x: cx - w / 2, y: cy - h / 2, w, h, cx, cy };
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
    if (isPointInRect(x, y, px + pw - 46, py + 10, 36, 36)) return true;
    return isPointInRect(x, y, px + 14, py + 52, pw - 28, ph - 72);
  }

  private panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number,
    radius: number, color: string, stroke?: string) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = color;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  private text(ctx: CanvasRenderingContext2D, value: string, x: number, y: number, size: number,
    color: string, weight = 600, align: CanvasTextAlign = 'left', maxWidth = 1040) {
    ctx.font = weight + ' ' + size + 'px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(value, x, y, maxWidth);
  }

  private button(ctx: CanvasRenderingContext2D, title: string, x: number, y: number, w: number, h: number,
    kind: 'main' | 'glass' | 'gold' | 'light' | 'disabled' = 'main', size = 14) {
    const hover = this.isHover(x, y, w, h);
    const palette = {
      main: [hover ? '#337457' : '#1d5940', '#ffffff'],
      glass: [hover ? '#38664e' : '#142e27e6', '#fffcf2'],
      gold: [hover ? '#ffda85' : '#f2bc57', '#39270e'],
      light: [hover ? '#dbe8d6' : '#ecf0e3', '#2b4d35'],
      disabled: ['#e6e7dd', '#626c5d']
    }[kind];
    this.panel(ctx, x, y, w, h, Math.min(11, h / 3), palette[0], kind === 'glass' ? '#ffffff44' : undefined);
    this.text(ctx, title, x + w / 2, y + h / 2, size, palette[1], 700, 'center', w - 9);
  }

  private photo(ctx: CanvasRenderingContext2D, key: Parameters<Farm3DRenderer['art']['image']>[0],
    cx: number, cy: number, size: number) {
    const image = this.farm3d.art.image(key);
    if (!image) return;
    const scale = size / Math.max(image.width, image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    ctx.drawImage(image, cx - w / 2, cy - h / 2, w, h);
  }

  private renderCatalogue(ctx: CanvasRenderingContext2D, now: number) {
    const { lx, ly, lw, lh } = this.getLayout();
    const state = this.farm.getState();
    this.panel(ctx, lx, ly, lw, lh, 18, '#fffdf5');
    const tabW = (lw - 28) / 2;
    const crops = this.activeLeftTab === 'crops';
    this.button(ctx, 'Cây trồng', lx + 10, ly + 8, tabW, 30, crops ? 'main' : 'light');
    this.button(ctx, 'Vật nuôi', lx + 18 + tabW, ly + 8, tabW, 30, crops ? 'light' : 'main');

    if (crops) {
      FARM_SEEDS.forEach((seed, i) => {
        const y = ly + 42 + i * 59;
        const active = seed.id === this.selectedSeedId;
        const hover = this.isHover(lx + 10, y, lw - 20, 53);
        this.panel(ctx, lx + 10, y, lw - 20, 53, 11, active ? '#e2efd8' : hover ? '#f2f3e7' : '#fffdf5',
          active ? '#6b945d' : undefined);
        this.photo(ctx, seed.id, lx + 38, y + 26, 43);
        this.text(ctx, seed.name, lx + 66, y + 16, 14, '#173b29', 700, 'left', 135);
        const cost = seed.costGold ? seed.costGold.toLocaleString() + ' vàng' : 'Miễn phí';
        this.text(ctx, cost + '  ·  ' + formatFarmDuration(seed.growSeconds), lx + 66, y + 37, 12, '#606a58', 500);
        this.text(ctx, '+' + seed.harvestGold.toLocaleString(), lx + lw - 19, y + 16, 13, '#95601e', 700, 'right');
        if (i < FARM_SEEDS.length - 1 && !active) this.panel(ctx, lx + 65, y + 55, lw - 89, 1, 0, '#efeee3');
      });
    } else {
      ZONES.forEach((id, i) => {
        const def = FARM_ANIMAL_ZONES[id];
        const animal = state.animals?.[id];
        const progress = this.farm.getAnimalProgress(animal, now);
        const price = getAnimalUnitCost(id, animal?.count ?? 0);
        const y = ly + 44 + i * 140;
        const selected = id === this.selectedZoneId;
        this.panel(ctx, lx + 10, y, lw - 20, 128, 12, selected ? '#e5efda' : '#f5f4ea', selected ? '#7b956a' : undefined);
        this.photo(ctx, id, lx + 51, y + 37, 63);
        const count = animal?.count ?? 0;
        this.text(ctx, def.name, lx + 92, y + 19, 15, '#1f422e', 700);
        this.text(ctx, count + ' / ' + def.maxCount + ' con', lx + 92, y + 39, 13, '#53634d');
        this.text(ctx, '+' + (def.rewardGoldPerUnit * Math.max(count, 1)).toLocaleString() + ' vàng / lượt', lx + 92, y + 58, 12, '#936122');
        if (progress.status === 'locked') {
          this.button(ctx, 'Mở khu  ·  ' + def.unlockCost.toLocaleString() + ' vàng', lx + 18, y + 76, lw - 36, 38);
        } else {
          const label = progress.status === 'ready' ? 'Thu hoạch' : progress.status === 'producing'
            ? formatFarmDuration(progress.remainingSec) : 'Cho ăn' + (def.feedCost ? ' · ' + def.feedCost : '');
          this.button(ctx, label, lx + 18, y + 76, 122, 38, progress.status === 'producing' ? 'disabled' : 'main', 13);
          this.button(ctx, count >= def.maxCount ? 'Tối đa' : 'Thêm · ' + price.toLocaleString(),
            lx + 148, y + 76, 102, 38, count >= def.maxCount ? 'disabled' : 'gold', 13);
        }
      });
    }
    const ready = this.farm.hasReadyHarvest(now);
    this.button(ctx, 'Thu hoạch tất cả', lx + 14, ly + lh - 50, lw - 28, 40, ready ? 'gold' : 'disabled', 15);
  }

  private renderWorld(ctx: CanvasRenderingContext2D, now: number) {
    const { viewX, viewY, viewW, viewH } = this.getLayout();
    const state = this.farm.getState();
    const world = this.farm3d.getDomCanvas();
    ctx.save();
    this.panel(ctx, viewX, viewY, viewW, viewH, 16, '#658355');
    ctx.clip();
    if (world) {
      ctx.drawImage(world, viewX, viewY, viewW, viewH);
    } else {
      const grass = this.farm3d.art.image('meadow');
      if (grass) ctx.drawImage(grass, viewX, viewY, viewW, viewH);
    }
    if (this.farm3d.timeOfDay === 'sunset') {
      const glow = ctx.createLinearGradient(viewX, viewY, viewX + viewW, viewY + viewH);
      glow.addColorStop(0, 'rgba(255,159,64,.38)');
      glow.addColorStop(1, 'rgba(84,34,78,.22)');
      ctx.fillStyle = glow;
      ctx.fillRect(viewX, viewY, viewW, viewH);
    }
    const next = state.plots.findIndex(plot => !plot.unlocked);
    for (const plot of state.plots) {
      const index = plot.index;
      if (!plot.unlocked && next !== index) continue;
      const pt = this.farm3d.projectPlotToViewport(index, viewX, viewY, viewW, viewH);
      const overlay = this.getPlotOverlayState(index, now);
      if (!world) {
        const { topLeft: a, topRight: b, bottomLeft: c } =
          this.farm3d.projectBed(index, viewX, viewY, viewW, viewH);
        ctx.save();
        ctx.transform(b.x - a.x, b.y - a.y, c.x - a.x, c.y - a.y, a.x, a.y);
        ctx.fillStyle = index === this.selectedPlotIndex || index === this.hoveredPlotIndex ? '#ffc548' : '#966039';
        ctx.fillRect(0, 0, 1, 1);
        const inset = BED.rim / BED.side;
        const inner = 1 - 2 * inset;
        const soil = this.farm3d.art.image('soil');
        if (soil && plot.unlocked) ctx.drawImage(soil, inset, inset, inner, inner);
        else {
          ctx.fillStyle = '#67412b';
          ctx.fillRect(inset, inset, inner, inner);
        }
        ctx.restore();
        if (plot.seedId) this.photo(ctx, plot.seedId, pt.x, pt.y, 32 * this.farm3d.zoomLevel);
      }
      if (!plot.unlocked) {
        this.panel(ctx, pt.x - 28, pt.y - 14, 56, 23, 10, '#fff4d4', '#895d24');
        this.text(ctx, 'Mở ' + this.farm.getNextPlotUnlockCost().toLocaleString(), pt.x, pt.y - 3, 12, '#784815', 700, 'center', 51);
      } else if (overlay === 'basket') {
        const basket = this.getHarvestBasketRect(index, viewX, viewY, viewW, viewH);
        this.panel(ctx, basket.x, basket.y, basket.w, basket.h, 13, '#fff6d9');
        this.photo(ctx, 'basket', basket.cx, basket.cy, 23);
      } else if (overlay === 'timer') {
        const timer = formatFarmDuration(this.farm.getPlotProgress(plot, now).remainingSec);
        this.panel(ctx, pt.x - 31, pt.y - 34, 62, 22, 8, '#102f25ee');
        this.text(ctx, timer, pt.x, pt.y - 23, 12, '#fff', 700, 'center');
      } else if (overlay === 'empty') {
        this.text(ctx, '+', pt.x, pt.y, 21, '#fff4ce', 700, 'center');
      }
    }

    if (!world) this.farm3d.drawAnimalFallback(ctx, viewX, viewY, viewW, viewH);
    this.farm3d.drawFeeding(ctx, viewX, viewY, viewW, viewH);
    for (const id of ZONES) {
      const pt = this.farm3d.projectZoneToViewport(id, viewX, viewY, viewW, viewH);
      const zone = state.animals?.[id];
      const progress = this.farm.getAnimalProgress(zone, now);
      const label = id === 'cow' ? 'Bò' : id === 'chicken' ? 'Gà' : 'Cá';
      const status = progress.status === 'ready' ? 'Thu hoạch' : progress.status === 'producing'
        ? formatFarmDuration(progress.remainingSec) : progress.status === 'locked'
          ? 'Mở ' + FARM_ANIMAL_ZONES[id].unlockCost.toLocaleString() : 'Cho ăn';
      const active = this.selectedZoneId === id || this.hoveredZoneId === id;
      const y = pt.y + 43 * this.farm3d.zoomLevel;
      this.panel(ctx, pt.x - 54, y - 12, 108, 24, 12, active ? '#ffe8ae' : '#142c23df', '#ffffff73');
      this.text(ctx, label + '  ·  ' + status, pt.x, y, 12, active ? '#3c3213' : '#fffdf5', 700, 'center', 100);
    }

    for (const spark of this.sparks) {
      ctx.globalAlpha = Math.max(0, 1 - spark.life / spark.maxLife);
      ctx.shadowColor = '#102716';
      ctx.shadowBlur = 5;
      this.text(ctx, spark.text ?? '', spark.x, spark.y, 16, spark.color, 800, 'center');
    }
    ctx.restore();
    this.renderControls(ctx);
  }

  private renderControls(ctx: CanvasRenderingContext2D) {
    const { viewX, viewY, viewW, viewH } = this.getLayout();
    const top = viewY + 6;
    const right = viewX + viewW - 6;
    this.button(ctx, this.farm3d.timeOfDay === 'day' ? 'Sáng' : 'Chiều', right - 242, top, 50, 28, 'glass', 13);
    this.button(ctx, '−', right - 188, top, 34, 28, 'glass', 19);
    this.button(ctx, '+', right - 150, top, 34, 28, 'glass', 19);
    this.button(ctx, '1:1', right - 112, top, 44, 28, 'glass', 13);
    this.button(ctx, this.isExpanded3D ? 'Thu gọn' : 'Mở rộng', right - 64, top, 64, 28, 'glass', 12);
    this.button(ctx, '‹', viewX + 6, viewY + viewH / 2 - 22, 28, 44, 'glass', 24);
    this.button(ctx, '›', viewX + viewW - 34, viewY + viewH / 2 - 22, 28, 44, 'glass', 24);

    const biting = this.fishingPhase === 'biting';
    const idle = this.fishingPhase === 'idle';
    if (idle && this.farm3d.zoomLevel !== 1) {
      this.panel(ctx, viewX + 8, top, 54, 26, 10, '#17291fc9');
      this.text(ctx, Math.round(this.farm3d.zoomLevel * 100) + '%', viewX + 35, top + 13, 13, '#fff', 700, 'center');
    }
    const bait = this.store.profile.gold >= FISHING_BAIT_COST ? FISHING_BAIT_COST : 0;
    const title = idle ? 'Câu cá  ·  ' + bait + ' vàng' : biting ? 'Giật cần!' : 'Chờ cá cắn…';
    const y = viewY + viewH - 42;
    this.button(ctx, title, right - 142, y, 140, 34, biting ? 'gold' : 'glass', 14);
    if (!idle) {
      this.panel(ctx, right - 428, y, 278, 34, 10, '#142e27ec');
      this.text(ctx, 'Chuỗi ' + this.fishingCombo, right - 418, y + 17, 13, '#fff6da');
      this.panel(ctx, right - 350, y + 12, 184, 10, 5, '#97c5a0');
      this.panel(ctx, right - 350 + 184 * 0.35, y + 12, 184 * 0.3, 10, 3, '#f9bd41');
      if (biting) this.panel(ctx, right - 352 + this.fishingGaugePos * 184, y + 6, 4, 22, 2, '#fff');
    }
  }

  private renderDock(ctx: CanvasRenderingContext2D, now: number) {
    const { rx, rw, ly, lh, dockH } = this.getLayout();
    const y = ly + lh - dockH + 6;
    this.panel(ctx, rx, y, rw, dockH - 6, 14, '#fffdf6');
    const state = this.farm.getState();
    const zone = this.selectedZoneId;
    const right = rx + rw;
    let title: string;
    let detail: string;
    if (zone) {
      const animal = state.animals?.[zone];
      const def = FARM_ANIMAL_ZONES[zone];
      const progress = this.farm.getAnimalProgress(animal, now);
      const count = animal?.count ?? 0;
      this.photo(ctx, zone, rx + 34, y + 28, 45);
      title = def.name + '  ·  ' + count + ' con';
      detail = def.productName + '  ·  ' + formatFarmDuration(def.produceSeconds) + ' mỗi lượt';
      if (progress.status === 'locked') {
        this.button(ctx, 'Mở khu · ' + def.unlockCost.toLocaleString() + ' vàng', right - 196, y + 9, 182, 38);
      } else {
        const action = progress.status === 'ready' ? 'Thu hoạch' : progress.status === 'producing'
          ? formatFarmDuration(progress.remainingSec) : 'Cho ăn' + (def.feedCost ? ' · ' + def.feedCost : '');
        this.button(ctx, action, right - 236, y + 9, 114, 38, progress.status === 'producing' ? 'disabled' : 'main');
        this.button(ctx, count < def.maxCount ? 'Thêm · ' + getAnimalUnitCost(zone, count).toLocaleString() : 'Tối đa',
          right - 114, y + 9, 100, 38, count < def.maxCount ? 'gold' : 'disabled', 13);
      }
    } else {
      const plot = state.plots[this.selectedPlotIndex] ?? state.plots[0];
      const seed = getSeedDef(plot.seedId ?? this.selectedSeedId)!;
      const prog = this.farm.getPlotProgress(plot, now);
      this.photo(ctx, seed.id, rx + 34, y + 28, 44);
      title = 'Ô đất ' + (plot.index + 1) + '  ·  ' + seed.name;
      if (prog.status === 'locked') {
        title = 'Ô đất ' + (plot.index + 1);
        detail = 'Mở thêm đất để gieo hạt';
        this.button(ctx, 'Mở · ' + this.farm.getNextPlotUnlockCost().toLocaleString() + ' vàng', right - 196, y + 9, 182, 38);
      } else if (prog.status === 'growing') {
        detail = 'Còn ' + formatFarmDuration(prog.remainingSec) + '  ·  ' + Math.floor(prog.ratio * 100) + '%';
        this.button(ctx, plot.watered ? 'Đã tưới' : 'Tưới nước', right - 236, y + 9, 108, 38, plot.watered ? 'disabled' : 'main');
        this.button(ctx, 'Bón · ' + FERTILIZE_COST_GOLD, right - 120, y + 9, 106, 38, 'gold');
      } else {
        const ready = prog.status === 'ready';
        detail = ready ? 'Đã chín  ·  +' + seed.harvestGold.toLocaleString() + ' vàng'
          : formatFarmDuration(seed.growSeconds) + '  ·  Thu về ' + seed.harvestGold.toLocaleString() + ' vàng';
        const label = ready ? 'Thu hoạch' : seed.costGold ? 'Gieo · ' + seed.costGold.toLocaleString() + ' vàng' : 'Gieo miễn phí';
        this.button(ctx, label, right - 196, y + 9, 182, 38, ready ? 'gold' : 'main', 15);
      }
    }
    this.text(ctx, title, rx + 66, y + 18, 16, '#173827', 700);
    this.text(ctx, detail, rx + 66, y + 40, 13, '#5a6654', 500);
  }

  public render(ctx: CanvasRenderingContext2D) {
    const { px, py, pw, ph } = this.getLayout();
    ctx.save();
    ctx.fillStyle = '#10291f';
    ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
    const meadow = this.farm3d.art.image('meadow');
    if (meadow) {
      ctx.globalAlpha = 0.16;
      ctx.drawImage(meadow, 0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
      ctx.globalAlpha = 1;
    }
    this.panel(ctx, px, py, pw, ph, 24, '#16372c', '#6a8260');
    this.photo(ctx, 'basket', px + 47, py + 31, 50);
    ctx.fillStyle = '#fff9e7';
    ctx.font = 'bold 32px Georgia, serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('Nông trại', px + 82, py + 31);
    const state = this.farm.getState();
    const metrics = [
      ['Ô đất', this.farm.getUnlockedPlotCount() + ' / ' + state.plots.length],
      ['Đã thu', state.totalHarvests.toLocaleString() + ' vụ'],
      ['Doanh thu', '+' + state.totalGoldEarned.toLocaleString()]
    ];
    metrics.forEach(([label, value], i) => {
      const x = px + 336 + i * 161;
      this.panel(ctx, x - 20, py + 17, 1, 29, 0, '#486653');
      this.text(ctx, label, x, py + 21, 12, '#c4d7bc', 500);
      this.text(ctx, value, x, py + 41, 16, '#fffbee', 700, 'left', 134);
    });
    this.panel(ctx, px + pw - 240, py + 13, 170, 36, 18, '#284c37', '#708353');
    this.text(ctx, this.store.profile.gold.toLocaleString() + ' vàng', px + pw - 155, py + 31, 17, '#ffda85', 700, 'center', 155);
    this.button(ctx, '×', px + pw - 46, py + 10, 36, 36, 'glass', 24);
    const now = Date.now();
    if (!this.isExpanded3D) this.renderCatalogue(ctx, now);
    this.renderWorld(ctx, now);
    this.renderDock(ctx, now);
    const pending = this.store.profile.pendingFarm?.length ? '  ·  Chờ đồng bộ' : '';
    this.text(ctx, this.feedbackMessage + pending, px + pw / 2, py + ph - 20, 14, this.feedbackColor, 600, 'center');
    ctx.restore();
  }

  public handleFishingTrigger(rngFn: () => number = Math.random): void {
    this.activeLeftTab = 'animals';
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
        this.farm3d.animals.feed(zoneId);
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
    this.activeLeftTab = 'crops';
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

    if (isPointInRect(screenX, screenY, px + pw - 46, py + 10, 36, 36)) {
      return false;
    }

    // 1. Tab Trồng Cây vs Chăn Nuôi (Gà•Bò•Cá) bên trái (khi không ở Toàn Cảnh)
    if (!this.isExpanded3D) {
      const tabW = (lw - 28) / 2;
      if (isPointInRect(screenX, screenY, lx + 10, ly + 8, tabW, 30)) {
        this.activeLeftTab = 'crops';
        this.selectedZoneId = null;
        this.sounds.playClick();
        return true;
      }
      if (isPointInRect(screenX, screenY, lx + 18 + tabW, ly + 8, tabW, 30)) {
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
            this.feedbackMessage = `Đã chọn hạt ${FARM_SEEDS[idx].name}. Chọn ô đất để gieo.`;
            this.feedbackColor = '#FEF08A';
            this.sounds.playClick();
            return true;
          }
        }
      } else {
        for (let idx = 0; idx < ZONES.length; idx++) {
          const zoneId = ZONES[idx];
          const sy = ly + 44 + idx * 140;
          if (!isPointInRect(screenX, screenY, lx + 10, sy, lw - 20, 128)) continue;
          this.selectedZoneId = zoneId;
          const unlocked = this.farm.getState().animals?.[zoneId].unlocked;
          if (unlocked && isPointInRect(screenX, screenY, lx + 148, sy + 76, 102, 38)) {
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
          if (isPointInRect(screenX, screenY, lx + 18, sy + 76, unlocked ? 122 : lw - 36, 38)) {
            this.performPrimaryZoneAction(zoneId);
          }
          return true;
        }
      }

      // 2. Nút Thu Hoạch Tất Cả (gom cả cây trồng lẫn Gà/Bò/Cá)
      if (isPointInRect(screenX, screenY, lx + 14, ly + lh - 50, lw - 28, 40)) {
        if (!this.farm.hasReadyHarvest()) return true;
        const res = this.farm.harvestAll();
        this.feedbackMessage = res.message;
        this.feedbackColor = res.count > 0 ? '#4ADE80' : '#FCA5A5';
        if (res.count > 0) {
          this.sounds.playGemProc();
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
      this.feedbackMessage = 'Đã đặt lại góc nhìn thẳng hàng (100%)!';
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
      if (!this.isPointIn3DViewport(screenX, screenY)) return true;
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

      for (const id of ZONES) {
        const pt = this.farm3d.projectZoneToViewport(id, viewX, viewY, viewW, viewH);
        const labelY = pt.y + 43 * this.farm3d.zoomLevel;
        if (isPointInRect(screenX, screenY, pt.x - 54, labelY - 12, 108, 24)) {
          this.performPrimaryZoneAction(id);
          return true;
        }
      }
      const next = plots.findIndex(plot => !plot.unlocked);
      if (next >= 0) {
        const pt = this.farm3d.projectPlotToViewport(next, viewX, viewY, viewW, viewH);
        if (isPointInRect(screenX, screenY, pt.x - 28, pt.y - 14, 56, 23)) {
          this.performPrimaryPlotAction(next);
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
