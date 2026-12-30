import { PlayerStore } from '../systems/PlayerStore';
import { EquipmentItem, GemItem, ConsumableItem, EquipSlot, ItemQuality } from '../types/game';
import { UIAssetManager } from './uiAssets';
import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT } from '../physics/constants';
import {
  GUNNY_FONT,
  GUNNY_NUM_FONT,
  isPointInRect,
  drawOutlinedText,
  drawChibiGunner,
  drawTooltip
} from './GunnyTheme';

import { equipmentIcon, previewOutfit } from '../data/equipmentVisuals';
import { drawGearWindow, drawGearButton, drawGearPanel, drawStage } from './GearTheme';

const COLUMNS = 7;
const ROWS = 5;
const CELL = 52;
const STEP_X = 66;
const STEP_Y = 60;
const CELLS_PER_PAGE = COLUMNS * ROWS;

export interface StageGlowProfile {
  tier: ItemQuality;
  tierLabel: string;
  coreRgb: string;
  rayRgb: string;
  rayCount: number;
  particleCount: number;
  wingRgb: string | null;
  ringCount: number;
  ringRgb: string | null;
  braceletOrbs: number;
  braceletRgb: string | null;
  armorShieldRgb: string | null;
  summaryLabel: string;
}

const QUALITY_RANK: Record<ItemQuality, number> = {
  common: 1,
  uncommon: 2,
  rare: 3,
  epic: 4,
  legendary: 5
};

function qualityToRgb(q: ItemQuality): string {
  if (q === 'legendary') return '250, 204, 21';
  if (q === 'epic') return '192, 132, 252';
  if (q === 'rare') return '56, 189, 248';
  if (q === 'uncommon') return '74, 222, 128';
  return '203, 213, 225';
}

export function computeStageGlowProfile(
  equipped: Partial<Record<EquipSlot, EquipmentItem>>,
  focusedEquip?: EquipmentItem | null
): StageGlowProfile {
  const allEquipped = Object.values(equipped).filter((e): e is EquipmentItem => Boolean(e));
  let maxRank = 1;

  for (const eq of allEquipped) {
    let r = QUALITY_RANK[eq.quality];
    if (eq.enhanceLevel >= 12) r = 5;
    else if (eq.enhanceLevel >= 9 && r < 4) r = 4;
    if (r > maxRank) maxRank = r;
  }

  // Nếu người chơi đang chọn riêng một món phụ kiện trong Túi Đồ, ưu tiên xem trước cấp bậc của món đó
  if (focusedEquip) {
    let fr = QUALITY_RANK[focusedEquip.quality];
    if (focusedEquip.enhanceLevel >= 12) fr = 5;
    maxRank = fr;
  }

  let tier: ItemQuality = 'common';
  let tierLabel = 'PHỔ THÔNG';
  let coreRgb = '203, 213, 225';
  let rayRgb = '226, 232, 240';
  let rayCount = 8;
  let particleCount = 6;

  if (maxRank === 5) {
    tier = 'legendary';
    tierLabel = 'HUYỀN THOẠI';
    coreRgb = '250, 204, 21';
    rayRgb = '251, 146, 60';
    rayCount = 16;
    particleCount = 18;
  } else if (maxRank === 4) {
    tier = 'epic';
    tierLabel = 'SỬ THI';
    coreRgb = '168, 85, 247';
    rayRgb = '216, 180, 254';
    rayCount = 14;
    particleCount = 14;
  } else if (maxRank === 3) {
    tier = 'rare';
    tierLabel = 'TINH ANH';
    coreRgb = '56, 189, 248';
    rayRgb = '186, 230, 253';
    rayCount = 12;
    particleCount = 10;
  } else if (maxRank === 2) {
    tier = 'uncommon';
    tierLabel = 'ƯU TÚ';
    coreRgb = '74, 222, 128';
    rayRgb = '187, 247, 208';
    rayCount = 10;
    particleCount = 8;
  }

  const wingItem = focusedEquip?.slot === 'wing' ? focusedEquip : equipped.wing;
  const ring1 = focusedEquip?.slot === 'ring1' ? focusedEquip : equipped.ring1;
  const ring2 = focusedEquip?.slot === 'ring2' ? focusedEquip : equipped.ring2;
  const br1 = focusedEquip?.slot === 'bracelet1' ? focusedEquip : equipped.bracelet1;
  const br2 = focusedEquip?.slot === 'bracelet2' ? focusedEquip : equipped.bracelet2;
  const hatItem = focusedEquip?.slot === 'hat' ? focusedEquip : equipped.hat;
  const clothItem = focusedEquip?.slot === 'cloth' ? focusedEquip : equipped.cloth;

  const rings = [ring1, ring2].filter((r): r is EquipmentItem => Boolean(r));
  let ringRgb: string | null = null;
  if (rings.length > 0) {
    const bestRing = rings.reduce((a, b) => (QUALITY_RANK[b.quality] > QUALITY_RANK[a.quality] ? b : a));
    ringRgb = qualityToRgb(bestRing.quality);
  }

  const bracelets = [br1, br2].filter((b): b is EquipmentItem => Boolean(b));
  let braceletRgb: string | null = null;
  if (bracelets.length > 0) {
    const bestBr = bracelets.reduce((a, b) => (QUALITY_RANK[b.quality] > QUALITY_RANK[a.quality] ? b : a));
    braceletRgb = qualityToRgb(bestBr.quality);
  }

  const armors = [hatItem, clothItem].filter((a): a is EquipmentItem => Boolean(a));
  let armorShieldRgb: string | null = null;
  if (armors.length > 0) {
    const bestArmor = armors.reduce((a, b) => (QUALITY_RANK[b.quality] > QUALITY_RANK[a.quality] ? b : a));
    armorShieldRgb = qualityToRgb(bestArmor.quality);
  }

  const tags: string[] = [tierLabel];
  if (wingItem) tags.push('CÁNH');
  if (rings.length > 0) tags.push(rings.length > 1 ? 'NHẪN x2' : 'NHẪN');
  if (bracelets.length > 0) tags.push(bracelets.length > 1 ? 'VÒNG x2' : 'VÒNG');
  if (armors.length > 0) tags.push('GIÁP');

  return {
    tier,
    tierLabel,
    coreRgb,
    rayRgb,
    rayCount,
    particleCount,
    wingRgb: wingItem ? qualityToRgb(wingItem.quality) : null,
    ringCount: rings.length,
    ringRgb,
    braceletOrbs: bracelets.length * 2,
    braceletRgb,
    armorShieldRgb,
    summaryLabel: tags.join(' • ')
  };
}

export class InventoryUI {
  private store: PlayerStore;
  private assetManager: UIAssetManager;
  public activeTab: 'equip' | 'gems' | 'consumables' = 'equip';
  public equipFilter: 'all' | 'weapon' | 'armor' | 'accessory' = 'all';
  public selectedItem: EquipmentItem | GemItem | ConsumableItem | null = null;
  public selectedSlot: EquipSlot | null = null;
  public gridPage: number = 0;
  private lastClickTime: number = 0;
  private cpDeltaValue: number = 0;
  private cpDeltaAt: number = 0;
  private feedbackText: string = '';
  private feedbackUntil: number = 0;
  public onEquipmentChange?: () => void;
  public hoverX: number = -1;
  public hoverY: number = -1;

  constructor() {
    this.store = PlayerStore.getInstance();
    this.assetManager = UIAssetManager.getInstance();
  }

  private runWithCpDelta(fn: () => void): void {
    const beforeCp = this.store.calculateStats().cp;
    fn();
    this.onEquipmentChange?.();
    const afterCp = this.store.calculateStats().cp;
    const diff = afterCp - beforeCp;
    if (diff !== 0) {
      this.cpDeltaValue = diff;
      this.cpDeltaAt = Date.now();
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
    const pw = 960;
    const ph = 580;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;
    if (isPointInRect(x, y, px + pw - 42, py + 12, 30, 30)) return true;
    const tabStartX = px + 440;
    for (let i = 0; i < 3; i++) {
      if (isPointInRect(x, y, tabStartX + i * 115, py + 52, 110, 32)) return true;
    }
    const gridStartX = px + 440 + 16;
    const gridStartY = py + 52 + 36 + 14;
    if (isPointInRect(x, y, gridStartX, gridStartY, (COLUMNS - 1) * STEP_X + CELL, (ROWS - 1) * STEP_Y + CELL)) return true;
    const gridBottomY = py + 52 + 36 + 340 - 28;
    if (isPointInRect(x, y, px + 440 + 360, gridBottomY, 84, 20)) return true;
    if (this.activeTab === 'equip' && isPointInRect(x, y, px + 454, gridBottomY, 220, 20)) return true;
    for (const s of this.getEquipSlotsLayout(px + 20, py + 52, 390)) {
      if (isPointInRect(x, y, s.sx, s.sy, 48, 48)) return true;
    }
    if (this.selectedItem) {
      const detailY = py + 52 + 36 + 340 + 12;
      const bx = px + 440 + 480 - 100 - 14;
      const by = detailY + 14;
      if (isPointInRect(x, y, bx, by, 100, 96)) return true;
    }
    return false;
  }

  private renderStageBackdropGlow(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    boxW: number,
    boxH: number,
    charX: number,
    charY: number,
    glow: StageGlowProfile
  ): void {
    const reduced = this.store.getSettings().reducedMotion;
    const now = reduced ? 0 : Date.now();
    const centerY = charY - 4;
    const { coreRgb, rayRgb, rayCount, particleCount } = glow;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x + 5, y + 5, boxW - 10, boxH - 10, 7);
    ctx.clip();

    ctx.globalAlpha *= 0.35;
    // 1. Quầng sáng trung tâm theo cấp bậc cao nhất / phụ kiện đang chọn
    const pulse = reduced ? 0.5 : (Math.sin(now / 480) + 1) / 2;
    const glowRadius = (glow.tier === 'legendary' ? 148 : 130) + pulse * 14;
    const radial = ctx.createRadialGradient(charX, centerY, 8, charX, centerY, glowRadius);
    radial.addColorStop(0, `rgba(255, 255, 255, ${0.42 + pulse * 0.12})`);
    radial.addColorStop(0.28, `rgba(${coreRgb}, ${0.42 + pulse * 0.14})`);
    radial.addColorStop(0.68, `rgba(${rayRgb}, 0.15)`);
    radial.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = radial;
    ctx.fillRect(x + 5, y + 5, boxW - 10, boxH - 10);

    // 2. Các tia sáng sân khấu xoay chậm theo cấp bậc
    const baseAngle = now / 4200;
    for (let i = 0; i < rayCount; i++) {
      const a0 = baseAngle + (i * Math.PI * 2) / rayCount;
      const halfSpread = glow.tier === 'legendary' ? 0.12 : 0.1;
      const len = 178;
      const rayGrad = ctx.createRadialGradient(charX, centerY, 10, charX, centerY, len);
      rayGrad.addColorStop(0, `rgba(${rayRgb}, ${i % 2 === 0 ? 0.3 : 0.15})`);
      rayGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(charX, centerY);
      ctx.lineTo(charX + Math.cos(a0 - halfSpread) * len, centerY + Math.sin(a0 - halfSpread) * len);
      ctx.lineTo(charX + Math.cos(a0 + halfSpread) * len, centerY + Math.sin(a0 + halfSpread) * len);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Cột ánh sáng dọc chiếu xuống bệ đứng
    const pillar = ctx.createLinearGradient(charX - 60, y + 5, charX + 60, y + 5);
    pillar.addColorStop(0, 'rgba(255, 255, 255, 0)');
    pillar.addColorStop(0.5, `rgba(${rayRgb}, 0.16)`);
    pillar.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = pillar;
    ctx.fillRect(charX - 60, y + 5, 120, charY + 34 - (y + 5));

    // 4. Hiệu ứng phụ kiện Mũ/Áo: Khiên lục giác hộ thể mờ sau lưng
    if (glow.armorShieldRgb) {
      ctx.save();
      ctx.translate(charX, centerY);
      ctx.beginPath();
      for (let s = 0; s < 6; s++) {
        const ang = (s * Math.PI) / 3 - Math.PI / 6;
        const rHex = 62 + pulse * 3;
        const hx = Math.cos(ang) * rHex;
        const hy = Math.sin(ang) * rHex;
        if (s === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(${glow.armorShieldRgb}, 0.34)`;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
    }

    // 5. Hiệu ứng phụ kiện Cánh: Vệt quang ảnh đôi cánh tỏa rộng sau lưng
    if (glow.wingRgb) {
      const flap = reduced ? 0 : Math.sin(now / 260) * 6;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(charX + side * 12, centerY + 6);
        ctx.quadraticCurveTo(charX + side * 86, centerY - 46 + flap, charX + side * 98, centerY + 4 + flap);
        ctx.quadraticCurveTo(charX + side * 66, centerY + 26, charX + side * 12, centerY + 14);
        ctx.closePath();
        ctx.fillStyle = `rgba(${glow.wingRgb}, 0.22)`;
        ctx.fill();
        ctx.strokeStyle = `rgba(${glow.wingRgb}, 0.48)`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 6. Hiệu ứng phụ kiện Nhẫn (1 hoặc 2 vòng quỹ đạo nghiêng)
    if (glow.ringCount > 0 && glow.ringRgb) {
      for (let rIdx = 0; rIdx < glow.ringCount; rIdx++) {
        ctx.save();
        ctx.translate(charX, centerY);
        const tilt = rIdx === 0 ? 0.32 : -0.32;
        ctx.rotate(tilt + (reduced ? 0 : (now / 3800) * (rIdx === 0 ? 1 : -1)));
        ctx.beginPath();
        ctx.ellipse(0, 0, 68, 22, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${glow.ringRgb}, 0.55)`;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 7. Hiệu ứng phụ kiện Vòng Tay (tinh cầu quỹ đạo quay quanh vòng hào quang)
    if (glow.braceletOrbs > 0 && glow.braceletRgb) {
      const orbSpin = now / 900;
      for (let o = 0; o < glow.braceletOrbs; o++) {
        const oa = orbSpin + (o * Math.PI * 2) / glow.braceletOrbs;
        const ox = charX + Math.cos(oa) * 58;
        const oy = centerY + Math.sin(oa) * 44;
        ctx.beginPath();
        ctx.arc(ox, oy, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${glow.braceletRgb}, 0.9)`;
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // 8. Hạt lấp lánh bay lên theo bậc
    for (let p = 0; p < particleCount; p++) {
      const t = (now / 2400 + p * 0.13) % 1;
      const px = charX - 72 + ((p * 29) % 144) + Math.sin(t * Math.PI * 2 + p) * 6;
      const py = charY + 32 - t * 124;
      const alpha = Math.sin(t * Math.PI) * 0.8;
      ctx.fillStyle = p % 2 === 0 ? `rgba(254, 240, 138, ${alpha})` : `rgba(${rayRgb}, ${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, 1.4 + (p % 2) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private getEquipSlotsLayout(x: number, y: number, boxW: number): { slot: EquipSlot; name: string; sx: number; sy: number }[] {
    return [
      { slot: 'hat', name: 'Nón', sx: x + 16, sy: y + 60 },
      { slot: 'cloth', name: 'Áo', sx: x + 16, sy: y + 120 },
      { slot: 'wing', name: 'Cánh', sx: x + 16, sy: y + 180 },
      { slot: 'ring1', name: 'Nhẫn 1', sx: x + 76, sy: y + 195 },
      { slot: 'weapon', name: 'Vũ khí', sx: x + boxW - 64, sy: y + 60 },
      { slot: 'bracelet1', name: 'Vòng 1', sx: x + boxW - 64, sy: y + 120 },
      { slot: 'bracelet2', name: 'Vòng 2', sx: x + boxW - 64, sy: y + 180 },
      { slot: 'ring2', name: 'Nhẫn 2', sx: x + boxW - 124, sy: y + 195 }
    ];
  }

  public getEquipmentIcon = equipmentIcon;

  public getConsumableIcon(item: ConsumableItem): string {
    if (item.type === 'enhance_stone') return 'enhance_stone';
    if (item.type === 'lucky_charm') return item.rateBonus === 25 ? 'lucky_charm_25' : 'lucky_charm_15';
    if (item.type === 'protection_charm') return 'protection_charm';
    if (item.type === 'drill') return item.level === 2 ? 'drill_2' : 'drill_1';
    if (item.type === 'treasure_key') return 'treasure_key';
    return item.type;
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    // A lobby weapon change or account switch can invalidate an earlier preview.
    if (this.selectedItem && 'enhanceLevel' in this.selectedItem) {
      const profile = this.store.profile;
      const valid = this.selectedSlot
        ? profile.equipped[this.selectedSlot] === this.selectedItem
        : profile.inventoryEquipment.includes(this.selectedItem);
      if (!valid) {
        this.selectedItem = null;
        this.selectedSlot = null;
      }
    }

    const pw = 960;
    const ph = 580;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;

    drawGearWindow(ctx, px, py, pw, ph, 'TÚI ĐỒ & TRANG BỊ', this.isHover(px + pw - 42, py + 12, 30, 30));

    // VẼ 2 CỘT CHÍNH
    this.renderLeftColumn(ctx, px + 20, py + 52);
    this.renderRightColumn(ctx, px + 440, py + 52);

    // Tooltip khi hover ô trang bị hoặc kho đồ
    this.renderHoverTooltip(ctx, px, py);

    ctx.restore();
  }

  private renderLeftColumn(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const prof = this.store.profile;
    const current = this.store.calculateStats();
    const trial = !this.selectedSlot && this.selectedItem && 'enhanceLevel' in this.selectedItem
      ? this.selectedItem : null;
    const equipped = trial ? { ...prof.equipped, [trial.slot]: trial } : prof.equipped;
    const stats = trial ? this.store.computeStatsForProfile({ ...prof, equipped }) : current;
    const delta = stats.cp - current.cp;
    const boxW = 390;
    const boxH = 260;

    drawStage(ctx, x, y, boxW, boxH);
    const charX = x + boxW / 2;
    const charY = y + 148;
    const glowProfile = computeStageGlowProfile(equipped, trial);
    this.renderStageBackdropGlow(ctx, x, y, boxW, boxH, charX, charY, glowProfile);

    drawOutlinedText(ctx, `LỰC CHIẾN  ${stats.cp.toLocaleString()}`, charX, y + 29, {
      font: `800 22px ${GUNNY_NUM_FONT}`,
      fill: '#FDE047',
      stroke: '#061123',
      lineWidth: 4,
      align: 'center'
    });

    // Số nhảy Lực Chiến (+CP / -CP) khi mặc/tháo đồ
    const deltaAge = Date.now() - this.cpDeltaAt;
    if (this.cpDeltaValue !== 0 && deltaAge < 1300) {
      const ratio = deltaAge / 1300;
      const isUp = this.cpDeltaValue > 0;
      ctx.save();
      ctx.globalAlpha = 1 - ratio * 0.8;
      drawOutlinedText(
        ctx,
        `${isUp ? '+' : ''}${this.cpDeltaValue.toLocaleString()} LC!`,
        x + boxW / 2 + 118,
        y + 26 - ratio * 16,
        {
          font: `800 15px ${GUNNY_NUM_FONT}`,
          fill: isUp ? '#4ADE80' : '#F87171',
          stroke: '#061123',
          lineWidth: 3,
          align: 'center'
        }
      );
      ctx.restore();
    }

    const expProg = this.store.getExpProgress();
    const expLabel = expProg.expToNext > 0 ? `${expProg.exp}/${expProg.expToNext}` : 'MAX';
    drawOutlinedText(ctx, `${prof.name} (Lv.${prof.level} • EXP ${expLabel})`, x + boxW / 2, y + 50, {
      font: `700 12px ${GUNNY_FONT}`,
      fill: '#BAE6FD',
      stroke: '#061123',
      lineWidth: 2.5,
      align: 'center'
    });

    ctx.fillStyle = '#06122f85';
    ctx.beginPath();
    ctx.ellipse(charX, charY + 49, 48, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    drawChibiGunner(ctx, {
      x: charX,
      y: charY,
      scale: 2.25,
      ...previewOutfit(equipped),
      reducedMotion: this.store.getSettings().reducedMotion,
      expression: 'happy',
      assetManager: this.assetManager
    });

    drawOutlinedText(ctx, trial ? `MẶC THỬ   ${delta > 0 ? '+' : ''}${delta.toLocaleString()} LC` : 'ĐANG TRANG BỊ', charX, y + 237, {
      font: `800 11px ${GUNNY_FONT}`,
      fill: trial ? (delta < 0 ? '#ff998f' : '#80ffe4') : '#fff0c3',
      stroke: '#0b1831', lineWidth: 3, align: 'center'
    });

    // 2. TÁM Ô TRANG BỊ BAO QUANH NHÂN VẬT
    const slots = this.getEquipSlotsLayout(x, y, boxW);
    for (const s of slots) {
      const eq = equipped[s.slot];
      const isSel = this.selectedSlot === s.slot || trial?.slot === s.slot;
      const hovered = this.isHover(s.sx, s.sy, 48, 48);

      let slotBg = '#0a1932';
      if (isSel) slotBg = 'rgba(56, 189, 248, 0.35)';
      else if (hovered) slotBg = '#254771';
      ctx.fillStyle = slotBg;
      ctx.beginPath();
      ctx.roundRect(s.sx, s.sy, 48, 48, 7);
      ctx.fill();

      if (eq) {
        const qColor = this.getQualityColor(eq.quality);
        let strokeColor = qColor;
        if (isSel) strokeColor = '#38BDF8';
        else if (hovered) strokeColor = '#FEF08A';
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = isSel || hovered ? 2.5 : 1.8;
        ctx.stroke();

        if (eq.quality === 'legendary') {
          const pulse = (Math.sin(Date.now() / 300) + 1) / 2;
          ctx.strokeStyle = `rgba(245, 158, 11, ${0.35 + 0.4 * pulse})`;
          ctx.lineWidth = 3;
          ctx.stroke();

          // Tia sáng quét chéo lấp lánh trên ô đồ Huyền Thoại
          const shim = ((Date.now() / 18) % 88) - 20;
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(s.sx + 2, s.sy + 2, 44, 44, 6);
          ctx.clip();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(s.sx + shim, s.sy);
          ctx.lineTo(s.sx + shim - 24, s.sy + 48);
          ctx.stroke();
          ctx.restore();
        }

        const iconKey = this.getEquipmentIcon(eq);
        this.assetManager.drawIcon(ctx, iconKey, s.sx + 4, s.sy + 4, 40, 40);

        if (eq.enhanceLevel > 0) {
          drawOutlinedText(ctx, `+${eq.enhanceLevel}`, s.sx + 45, s.sy + 13, {
            font: `800 12px ${GUNNY_NUM_FONT}`,
            fill: '#FACC15',
            stroke: '#061123',
            lineWidth: 2.5,
            align: 'right'
          });
        }

        // Chấm nhỏ hiển thị các lỗ khảm ngọc ở góc dưới trái ô trang bị
        if (eq.sockets && eq.sockets.length > 0) {
          eq.sockets.forEach((sk, sIdx) => {
            const dotX = s.sx + 7 + sIdx * 8;
            const dotY = s.sy + 42;
            ctx.beginPath();
            ctx.arc(dotX, dotY, 2.5, 0, Math.PI * 2);
            if (!sk.isOpen) {
              ctx.fillStyle = '#334155';
            } else if (sk.gem) {
              if (sk.gem.category === 'atk') ctx.fillStyle = '#F43F5E';
              else if (sk.gem.category === 'def') ctx.fillStyle = '#38BDF8';
              else ctx.fillStyle = '#C084FC';
            } else {
              ctx.fillStyle = '#090D16';
            }
            ctx.fill();
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 0.8;
            ctx.stroke();
          });
        }
      } else {
        ctx.strokeStyle = isSel ? '#38BDF8' : '#3d5c82';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.save();
        ctx.globalAlpha = 0.28;
        let watermark = 'equip_hat';
        if (s.slot === 'weapon') watermark = 'weapon_bazooka';
        else if (s.slot === 'cloth') watermark = 'equip_cloth';
        else if (s.slot === 'wing') watermark = 'equip_wing';
        else if (s.slot === 'ring1' || s.slot === 'ring2') watermark = 'equip_ring';
        else if (s.slot === 'bracelet1' || s.slot === 'bracelet2') watermark = 'equip_bracelet';
        this.assetManager.drawIcon(ctx, watermark, s.sx + 6, s.sy + 6, 36, 36);
        ctx.restore();

        ctx.font = `700 10px ${GUNNY_FONT}`;
        ctx.fillStyle = '#FDE68A';
        ctx.textAlign = 'center';
        ctx.fillText(s.name, s.sx + 24, s.sy + 44);
      }
    }

    // So sánh trực tiếp cả bảy thuộc tính, kể cả ngọc khảm.
    const statBoxY = y + boxH + 12;
    const statBoxH = 224;
    drawGearPanel(ctx, x, statBoxY, boxW, statBoxH);

    drawOutlinedText(ctx, trial ? 'THUỘC TÍNH KHI MẶC THỬ' : 'THUỘC TÍNH NHÂN VẬT', x + boxW / 2, statBoxY + 23, {
      font: `800 14px ${GUNNY_FONT}`, fill: '#ffe3a8', stroke: '#0a1832', lineWidth: 2, align: 'center'
    });

    const statRows = [
      { key: 'icon_sword', label: 'Tấn Công (ATK)', val: stats.atk, diff: stats.atk - current.atk, max: 600, color: '#ff8583' },
      { key: 'icon_shield', label: 'Phòng Thủ (DEF)', val: stats.def, diff: stats.def - current.def, max: 600, color: '#64caff' },
      { key: 'icon_boot', label: 'Nhanh Nhẹn (AGI)', val: stats.agi, diff: stats.agi - current.agi, max: 600, color: '#48e2b0' },
      { key: 'icon_clover', label: 'May Mắn (LUK)', val: stats.luk, diff: stats.luk - current.luk, max: 600, color: '#ffd370' },
      { key: 'icon_fire_dmg', label: 'Sát Thương (DMG)', val: stats.dmg, diff: stats.dmg - current.dmg, max: 700, color: '#ffac6b' },
      { key: 'icon_armor', label: 'Hộ Giáp (ARM)', val: stats.arm, diff: stats.arm - current.arm, max: 400, color: '#bf9bff' },
      { key: 'icon_heart', label: 'Máu Tối Đa (HP)', val: stats.hp, diff: stats.hp - current.hp, max: 4000, color: '#7ce29a' }
    ];

    statRows.forEach((r, idx) => {
      const sy = statBoxY + 46 + idx * 24;

      if (idx % 2 === 0) {
        ctx.fillStyle = 'rgba(100, 164, 255, 0.075)';
        ctx.beginPath();
        ctx.roundRect(x + 12, sy - 14, boxW - 24, 21, 4);
        ctx.fill();
      }

      this.assetManager.drawIcon(ctx, r.key, x + 16, sy - 13, 18, 18);

      ctx.font = `700 12.5px ${GUNNY_FONT}`;
      ctx.fillStyle = '#dceaff';
      ctx.textAlign = 'left';
      ctx.fillText(r.label, x + 40, sy);

      // Mini stat bar trực quan
      const sBarX = x + 195;
      const sBarW = 105;
      const sRatio = Math.min(1, r.val / r.max);
      ctx.fillStyle = '#061020';
      ctx.beginPath();
      ctx.roundRect(sBarX, sy - 9, sBarW, 8, 4);
      ctx.fill();
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.roundRect(sBarX, sy - 9, Math.max(4, sBarW * sRatio), 8, 4);
      ctx.fill();

      ctx.font = `800 14px ${GUNNY_NUM_FONT}`;
      ctx.fillStyle = r.color;
      ctx.textAlign = 'right';
      ctx.fillText(r.val.toLocaleString(), x + boxW - 18, sy);
      if (r.diff) {
        ctx.font = `800 12px ${GUNNY_NUM_FONT}`;
        ctx.fillStyle = r.diff > 0 ? '#67fdd4' : '#ff948c';
        ctx.fillText(`${r.diff > 0 ? '+' : ''}${r.diff}`, x + 186, sy);
      }
    });
  }

  private getFilteredEquipment(): EquipmentItem[] {
    const all = this.store.profile.inventoryEquipment;
    if (this.equipFilter === 'all') return all;
    if (this.equipFilter === 'weapon') return all.filter((e) => e.slot === 'weapon');
    if (this.equipFilter === 'armor') return all.filter((e) => e.slot === 'hat' || e.slot === 'cloth' || e.slot === 'wing');
    return all.filter((e) => e.slot === 'ring1' || e.slot === 'ring2' || e.slot === 'bracelet1' || e.slot === 'bracelet2');
  }

  private renderRightColumn(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const prof = this.store.profile;
    const colW = 480;

    // Danh mục kho đồ
    const tabs: { id: 'equip' | 'gems' | 'consumables'; label: string }[] = [
      { id: 'equip', label: 'Trang Bị' },
      { id: 'gems', label: 'Châu Báu' },
      { id: 'consumables', label: 'Đạo Cụ Rèn' }
    ];

    tabs.forEach((t, idx) => {
      const tx = x + idx * 115;
      const isAct = this.activeTab === t.id;
      const hovered = this.isHover(tx, y, 110, 32);
      drawGearButton(ctx, tx, y, 110, 30, {
        theme: isAct ? 'gold' : 'slate', label: t.label, hovered, radius: 7, fontSize: 13
      });
    });

    // VÀNG HIỆN CÓ GÓC PHẢI
    this.assetManager.drawIcon(ctx, 'gold_coin', x + colW - 134, y + 3, 24, 24);
    drawOutlinedText(ctx, `${prof.gold.toLocaleString()} Vàng`, x + colW - 104, y + 21, {
      font: `800 15px ${GUNNY_NUM_FONT}`,
      fill: '#FDE047',
      stroke: '#061123',
      lineWidth: 3
    });

    const gridY = y + 36;
    const gridH = 340;
    drawGearPanel(ctx, x, gridY, colW, gridH);

    const cellSize = CELL;
    const gridStartX = x + 16;
    const gridStartY = gridY + 14;

    let itemsToRender: (EquipmentItem | GemItem | ConsumableItem)[] = [];
    if (this.activeTab === 'equip') itemsToRender = this.getFilteredEquipment();
    else if (this.activeTab === 'gems') itemsToRender = prof.inventoryGems;
    else itemsToRender = prof.inventoryConsumables;

    const totalPages = Math.max(1, Math.ceil(itemsToRender.length / CELLS_PER_PAGE));
    this.gridPage = Math.max(0, Math.min(totalPages - 1, this.gridPage));

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLUMNS; col++) {
        const slotIdx = this.gridPage * CELLS_PER_PAGE + row * COLUMNS + col;
        const cx = gridStartX + col * STEP_X;
        const cy = gridStartY + row * STEP_Y;
        const item = itemsToRender[slotIdx];
        const hovered = this.isHover(cx, cy, cellSize, cellSize);

        // Khung vật phẩm
        ctx.fillStyle = hovered ? '#213c62' : '#0a172d';
        ctx.beginPath();
        ctx.roundRect(cx, cy, cellSize, cellSize, 6);
        ctx.fill();
        ctx.strokeStyle = hovered ? '#FACC15' : '#2c4669';
        ctx.lineWidth = hovered ? 1.8 : 1.2;
        ctx.stroke();

        if (item) {
          const isSelected = this.selectedItem?.id === item.id;
          if (isSelected) {
            ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
            ctx.fill();
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }

          if ('category' in item) {
            this.assetManager.drawIcon(ctx, `gem_${item.category}`, cx + 4, cy + 4, cellSize - 8, cellSize - 8);
            drawOutlinedText(ctx, `Lv${item.level}`, cx + cellSize - 3, cy + cellSize - 3, {
              font: `800 10px ${GUNNY_NUM_FONT}`,
              fill: '#FFFFFF',
              stroke: '#061123',
              lineWidth: 2,
              align: 'right'
            });
          } else if ('enhanceLevel' in item) {
            const iconKey = this.getEquipmentIcon(item);
            this.assetManager.drawIcon(ctx, iconKey, cx + 4, cy + 4, cellSize - 8, cellSize - 8);

            ctx.strokeStyle = isSelected ? '#FEF08A' : this.getQualityColor(item.quality);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(cx, cy, cellSize, cellSize, 6);
            ctx.stroke();

            if (item.enhanceLevel > 0) {
              drawOutlinedText(ctx, `+${item.enhanceLevel}`, cx + cellSize - 2, cy + 12, {
                font: `800 11px ${GUNNY_NUM_FONT}`,
                fill: '#FACC15',
                stroke: '#061123',
                lineWidth: 2.5,
                align: 'right'
              });
            }
            if (item.locked) {
              drawOutlinedText(ctx, 'K', cx + 4, cy + 12, {
                font: `800 9.5px ${GUNNY_NUM_FONT}`,
                fill: '#FCA5A5',
                stroke: '#061123',
                lineWidth: 2
              });
            }
          } else if ('count' in item) {
            const iconKey = this.getConsumableIcon(item);
            this.assetManager.drawIcon(ctx, iconKey, cx + 4, cy + 4, cellSize - 8, cellSize - 8);
            drawOutlinedText(ctx, `x${item.count}`, cx + cellSize - 2, cy + cellSize - 3, {
              font: `800 11px ${GUNNY_NUM_FONT}`,
              fill: '#FFFFFF',
              stroke: '#061123',
              lineWidth: 2.5,
              align: 'right'
            });
          }
        }
      }
    }

    // Bộ lọc nhanh cho Tab Trang Bị + Phân trang & Số lượng ở đáy khung lưới
    const pgY = gridY + gridH - 28;
    if (this.activeTab === 'equip') {
      const filters: { id: 'all' | 'weapon' | 'armor' | 'accessory'; label: string }[] = [
        { id: 'all', label: 'Tất cả' },
        { id: 'weapon', label: 'Vũ khí' },
        { id: 'armor', label: 'Giáp' },
        { id: 'accessory', label: 'Trang sức' }
      ];
      filters.forEach((f, idx) => {
        const fx = x + 14 + idx * 56;
        const active = this.equipFilter === f.id;
        drawGearButton(ctx, fx, pgY, 52, 20, {
          theme: active ? 'orange' : 'slate',
          label: f.label,
          hovered: this.isHover(fx, pgY, 52, 20),
          fontSize: 9.5,
          radius: 4
        });
      });
    }

    drawGearButton(ctx, x + 360, pgY, 26, 20, {
      theme: this.gridPage > 0 ? 'orange' : 'disabled',
      label: '◀',
      hovered: this.gridPage > 0 && this.isHover(x + 360, pgY, 26, 20),
      fontSize: 10,
      radius: 4
    });
    drawOutlinedText(ctx, `${this.gridPage + 1}/${totalPages}`, x + 402, pgY + 11, {
      font: `800 11px ${GUNNY_NUM_FONT}`,
      fill: '#FEF08A',
      stroke: '#061123',
      lineWidth: 2,
      align: 'center',
      baseline: 'middle'
    });
    drawGearButton(ctx, x + 418, pgY, 26, 20, {
      theme: this.gridPage < totalPages - 1 ? 'orange' : 'disabled',
      label: '▶',
      hovered: this.gridPage < totalPages - 1 && this.isHover(x + 418, pgY, 26, 20),
      fontSize: 10,
      radius: 4
    });

    drawOutlinedText(ctx, `Kho: ${itemsToRender.length} vật phẩm`, x + 350, pgY + 14, {
      font: `700 11px ${GUNNY_FONT}`,
      fill: '#FDE68A',
      stroke: '#061123',
      lineWidth: 2,
      align: 'right'
    });

    // 3. KHUNG CHI TIẾT ITEM & NÚT THAO TÁC BÊN DƯỚI
    const detailY = gridY + gridH + 12;
    const detailH = 124;
    drawGearPanel(ctx, x, detailY, colW, detailH, true);

    if (this.selectedItem) {
      const it = this.selectedItem;
      const prevX = x + 14;
      const prevY = detailY + 14;
      const prevSize = 64;

      const itemQualityColor = 'quality' in it ? this.getQualityColor(it.quality) : null;

      ctx.fillStyle = '#061123';
      ctx.beginPath();
      ctx.roundRect(prevX, prevY, prevSize, prevSize, 8);
      ctx.fill();
      ctx.strokeStyle = itemQualityColor ?? '#D97706';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      let iconKey = '';
      if ('category' in it) iconKey = `gem_${it.category}`;
      else if ('enhanceLevel' in it) iconKey = this.getEquipmentIcon(it as EquipmentItem);
      else if ('count' in it) iconKey = this.getConsumableIcon(it as ConsumableItem);
      if (iconKey) {
        this.assetManager.drawIcon(ctx, iconKey, prevX + 6, prevY + 6, prevSize - 12, prevSize - 12);
      }

      if ('enhanceLevel' in it && (it as EquipmentItem).enhanceLevel > 0) {
        drawOutlinedText(ctx, `+${(it as EquipmentItem).enhanceLevel}`, prevX + prevSize - 4, prevY + 15, {
          font: `800 13px ${GUNNY_NUM_FONT}`,
          fill: '#FACC15',
          stroke: '#061123',
          lineWidth: 3,
          align: 'right'
        });
      }

      const textX = prevX + prevSize + 14;
      let title = it.name;
      if ('enhanceLevel' in it && (it as EquipmentItem).enhanceLevel > 0) {
        title += ` (+${(it as EquipmentItem).enhanceLevel})`;
      }
      ctx.font = `800 15px ${GUNNY_FONT}`;
      ctx.textAlign = 'left';
      ctx.fillStyle = itemQualityColor ?? '#fadd9b';
      ctx.fillText(title, textX, detailY + 28, 264);

      ctx.font = `700 12px ${GUNNY_FONT}`;
      ctx.textAlign = 'left';
      if ('baseStats' in it) {
        const eq = it as EquipmentItem;
        const statParts: string[] = [];
        if (eq.baseStats.dmg) statParts.push(`S.Thương: +${eq.baseStats.dmg}`);
        if (eq.baseStats.arm) statParts.push(`Hộ giáp: +${eq.baseStats.arm}`);
        if (eq.baseStats.hp) statParts.push(`Máu: +${eq.baseStats.hp}`);
        if (eq.baseStats.atk) statParts.push(`Công: +${eq.baseStats.atk}`);
        if (eq.baseStats.def) statParts.push(`Thủ: +${eq.baseStats.def}`);
        if (eq.baseStats.agi) statParts.push(`Nhanh: +${eq.baseStats.agi}`);
        if (eq.baseStats.luk) statParts.push(`May: +${eq.baseStats.luk}`);
        ctx.fillStyle = '#9adfff';
        ctx.fillText(statParts.slice(0, 3).join('  |  '), textX, detailY + 48);
        if (statParts.length > 3) {
          ctx.fillStyle = '#c8b3ff';
          ctx.fillText(statParts.slice(3).join('  |  '), textX, detailY + 66);
        }
        ctx.font = `700 11px ${GUNNY_FONT}`;
        ctx.fillStyle = '#f8d697';
        const open = eq.sockets.filter(s => s.isOpen);
        const socketLabel = eq.sockets.length ? `   ·   Đã khảm ${open.filter(s => s.gem).length}/${open.length} ô mở` : '';
        ctx.fillText((this.selectedSlot ? 'Đang dùng' : 'Mặc thử') + socketLabel, textX, detailY + 86);
      } else if ('procChance' in it) {
        const gem = it as GemItem;
        ctx.fillStyle = '#9adfff';
        ctx.fillText(`Cấp: Lv${gem.level}  |  Tỉ lệ: ${Math.round(gem.procChance * 100)}%  |  Giá trị: +${gem.value}`, textX, detailY + 48);
      } else if ('count' in it) {
        const cons = it as ConsumableItem;
        ctx.fillStyle = '#9adfff';
        ctx.fillText(`Số lượng sở hữu: x${cons.count}`, textX, detailY + 48);
      }

      ctx.font = `600 11px ${GUNNY_FONT}`;
      ctx.fillStyle = '#b2c9e9';
      ctx.fillText(it.description, x + 14, detailY + 105, 'enhanceLevel' in it ? 340 : 445);

      // Nút MẶC ĐỒ / THÁO ĐỒ + KHÓA ĐỒ + PHÂN RÃ
      const bx = x + colW - 100 - 14;
      const by = detailY + 14;
      if ('enhanceLevel' in it && !this.selectedSlot) {
        drawGearButton(ctx, bx, by, 100, 32, {
          theme: 'green',
          label: 'MẶC ĐỒ',
          hovered: this.isHover(bx, by, 100, 32),
          fontSize: 12.5,
          radius: 7
        });
      } else if (this.selectedSlot) {
        drawGearButton(ctx, bx, by, 100, 32, {
          theme: 'red',
          label: 'THÁO ĐỒ',
          hovered: this.isHover(bx, by, 100, 32),
          fontSize: 12.5,
          radius: 7
        });
      }
      if ('enhanceLevel' in it) {
        const eq = it as EquipmentItem;
        drawGearButton(ctx, bx, by + 36, 100, 24, {
          theme: eq.locked ? 'orange' : 'slate',
          label: eq.locked ? 'MỞ KHÓA' : 'KHÓA ĐỒ',
          hovered: this.isHover(bx, by + 36, 100, 24),
          fontSize: 10.5,
          radius: 6
        });
        if (!this.selectedSlot) {
          drawGearButton(ctx, bx, by + 64, 100, 24, {
            theme: eq.locked ? 'disabled' : 'red',
            label: 'PHÂN RÃ',
            hovered: !eq.locked && this.isHover(bx, by + 64, 100, 24),
            fontSize: 10.5,
            radius: 6
          });
        }
      }
    } else {
      ctx.textAlign = 'center';
      ctx.font = `800 16px ${GUNNY_FONT}`;
      ctx.fillStyle = '#ffe5a9';
      ctx.fillText(this.activeTab === 'equip' ? 'Chọn trang bị để mặc thử' : 'Chọn vật phẩm để xem chi tiết', x + colW / 2, detailY + 54);
      ctx.font = `600 13px ${GUNNY_FONT}`;
      ctx.fillStyle = '#b8d3f5';
      ctx.fillText(this.activeTab === 'equip' ? 'Nhấp đúp để mặc hoặc tháo nhanh' : 'Mở tiệm rèn để sử dụng vật phẩm', x + colW / 2, detailY + 78);
    }

    if (this.feedbackText && Date.now() < this.feedbackUntil) {
      drawOutlinedText(ctx, this.feedbackText, x + colW / 2, detailY + detailH - 8, {
        font: `800 11.5px ${GUNNY_FONT}`,
        fill: '#9bf9e0',
        stroke: '#0a172d',
        lineWidth: 2,
        align: 'center'
      });
    }
  }

  private renderHoverTooltip(ctx: CanvasRenderingContext2D, px: number, py: number): void {
    const prof = this.store.profile;
    // Check 8 slots
    for (const s of this.getEquipSlotsLayout(px + 20, py + 52, 390)) {
      if (this.isHover(s.sx, s.sy, 48, 48)) {
        const eq = prof.equipped[s.slot];
        if (eq) {
          const openSocks = eq.sockets.filter((sk) => sk.isOpen).length;
          drawTooltip(
            ctx,
            this.hoverX,
            this.hoverY,
            `${eq.name}${eq.enhanceLevel > 0 ? ` (+${eq.enhanceLevel})` : ''}`,
            [eq.description, `Lỗ khảm: ${openSocks}/${eq.sockets.length} mở • Click đúp để tháo`],
            VIEWPORT_WIDTH,
            VIEWPORT_HEIGHT
          );
          return;
        }
      }
    }

    let list: (EquipmentItem | GemItem | ConsumableItem)[] = [];
    if (this.activeTab === 'equip') list = this.getFilteredEquipment();
    else if (this.activeTab === 'gems') list = prof.inventoryGems;
    else list = prof.inventoryConsumables;

    const gridStartX = px + 440 + 16;
    const gridStartY = py + 52 + 36 + 14;
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLUMNS; col++) {
        const idx = this.gridPage * CELLS_PER_PAGE + row * COLUMNS + col;
        const item = list[idx];
        if (!item) continue;
        const cx = gridStartX + col * STEP_X;
        const cy = gridStartY + row * STEP_Y;
        if (this.isHover(cx, cy, CELL, CELL)) {
          drawTooltip(ctx, this.hoverX, this.hoverY, item.name, [item.description], VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
          return;
        }
      }
    }
  }

  private getQualityColor(quality: string): string {
    switch (quality) {
      case 'uncommon':
        return '#60e9b5';
      case 'rare':
        return '#62ceff';
      case 'epic':
        return '#c495ff';
      case 'legendary':
        return '#ffbd56';
      default:
        return '#E2E8F0';
    }
  }

  public handleClick(screenX: number, screenY: number): boolean {
    const pw = 960;
    const ph = 580;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;

    const closeX = px + pw - 42;
    const closeY = py + 12;
    if (screenX >= closeX && screenX <= closeX + 30 && screenY >= closeY && screenY <= closeY + 30) {
      this.selectedItem = null;
      this.selectedSlot = null;
      return false;
    }

    const tabStartX = px + 440;
    for (let i = 0; i < 3; i++) {
      const tx = tabStartX + i * 115;
      if (screenX >= tx && screenX <= tx + 110 && screenY >= py + 52 && screenY <= py + 84) {
        const tabIds: ('equip' | 'gems' | 'consumables')[] = ['equip', 'gems', 'consumables'];
        this.activeTab = tabIds[i];
        this.gridPage = 0;
        this.selectedItem = null;
        this.selectedSlot = null;
        return true;
      }
    }

    const slots = this.getEquipSlotsLayout(px + 20, py + 52, 390);
    for (const s of slots) {
      if (screenX >= s.sx && screenX <= s.sx + 48 && screenY >= s.sy && screenY <= s.sy + 48) {
        const eq = this.store.profile.equipped[s.slot];
        if (eq) {
          const now = Date.now();
          if (this.selectedSlot === s.slot && now - this.lastClickTime < 350) {
            this.runWithCpDelta(() => this.store.unequipItem(s.slot));
            this.selectedItem = null;
            this.selectedSlot = null;
          } else {
            this.selectedSlot = s.slot;
            this.selectedItem = eq;
          }
          this.lastClickTime = now;
        }
        return true;
      }
    }

    const pgY = py + 52 + 36 + 340 - 28;
    if (this.activeTab === 'equip') {
      const filters: ('all' | 'weapon' | 'armor' | 'accessory')[] = ['all', 'weapon', 'armor', 'accessory'];
      for (let idx = 0; idx < filters.length; idx++) {
        const fx = px + 440 + 14 + idx * 56;
        if (isPointInRect(screenX, screenY, fx, pgY, 52, 20)) {
          this.equipFilter = filters[idx];
          this.gridPage = 0;
          this.selectedSlot = null;
          this.selectedItem = null;
          return true;
        }
      }
    }

    let activeListLen = 0;
    if (this.activeTab === 'equip') activeListLen = this.getFilteredEquipment().length;
    else if (this.activeTab === 'gems') activeListLen = this.store.profile.inventoryGems.length;
    else activeListLen = this.store.profile.inventoryConsumables.length;
    const totalPages = Math.max(1, Math.ceil(activeListLen / CELLS_PER_PAGE));

    if (isPointInRect(screenX, screenY, px + 440 + 360, pgY, 26, 20)) {
      this.gridPage = Math.max(0, this.gridPage - 1);
      return true;
    }
    if (isPointInRect(screenX, screenY, px + 440 + 418, pgY, 26, 20)) {
      this.gridPage = Math.min(totalPages - 1, this.gridPage + 1);
      return true;
    }

    const gridStartX = px + 440 + 16;
    const gridStartY = py + 52 + 36 + 14;
    const cellSize = CELL;

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLUMNS; col++) {
        const cx = gridStartX + col * STEP_X;
        const cy = gridStartY + row * STEP_Y;

        if (screenX >= cx && screenX <= cx + cellSize && screenY >= cy && screenY <= cy + cellSize) {
          const idx = this.gridPage * CELLS_PER_PAGE + row * COLUMNS + col;
          let list: (EquipmentItem | GemItem | ConsumableItem)[] = [];
          if (this.activeTab === 'equip') list = this.getFilteredEquipment();
          else if (this.activeTab === 'gems') list = this.store.profile.inventoryGems;
          else list = this.store.profile.inventoryConsumables;

          if (list[idx]) {
            const now = Date.now();
            if (this.selectedItem?.id === list[idx].id && 'enhanceLevel' in list[idx] && now - this.lastClickTime < 350) {
              this.runWithCpDelta(() => this.store.equipItem(list[idx] as EquipmentItem));
              this.selectedItem = null;
              this.selectedSlot = null;
            } else {
              this.selectedItem = list[idx];
              this.selectedSlot = null;
            }
            this.lastClickTime = now;
          }
          return true;
        }
      }
    }

    if (this.selectedItem && 'enhanceLevel' in this.selectedItem && !this.selectedSlot) {
      const detailY = py + 52 + 36 + 340 + 12;
      const bx = px + 440 + 480 - 100 - 14;
      const by = detailY + 14;
      if (screenX >= bx && screenX <= bx + 100 && screenY >= by && screenY <= by + 32) {
        this.runWithCpDelta(() => this.store.equipItem(this.selectedItem as EquipmentItem));
        this.selectedItem = null;
        return true;
      }
      if (isPointInRect(screenX, screenY, bx, by + 64, 100, 24)) {
        const res = this.store.salvageEquipment(this.selectedItem.id);
        this.feedbackText = res.message;
        this.feedbackUntil = Date.now() + 2200;
        if (res.success) {
          this.selectedItem = null;
        }
        return true;
      }
    }

    if (this.selectedSlot) {
      const detailY = py + 52 + 36 + 340 + 12;
      const bx = px + 440 + 480 - 100 - 14;
      const by = detailY + 14;
      if (screenX >= bx && screenX <= bx + 100 && screenY >= by && screenY <= by + 32) {
        if (this.selectedSlot) {
          const slot = this.selectedSlot;
          this.runWithCpDelta(() => this.store.unequipItem(slot));
        }
        this.selectedItem = null;
        this.selectedSlot = null;
        return true;
      }
    }

    if (this.selectedItem && 'enhanceLevel' in this.selectedItem) {
      const detailY = py + 52 + 36 + 340 + 12;
      const bx = px + 440 + 480 - 100 - 14;
      const by = detailY + 14 + 36;
      if (isPointInRect(screenX, screenY, bx, by, 100, 24)) {
        this.store.toggleItemLock(this.selectedItem.id);
        return true;
      }
    }

    return true;
  }
}
