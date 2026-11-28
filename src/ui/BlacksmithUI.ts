import { PlayerStore } from '../systems/PlayerStore';
import { EquipmentItem, GemItem, EquipSlot } from '../types/game';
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
  drawTooltip
} from './GunnyTheme';

const EQUIP_PER_PAGE = 7;
const GEMS_PER_PAGE = 16;

/**
 * BlacksmithUI.ts - Popup Tiệm Rèn Cường Hóa & Khảm Ngọc chuẩn Gunny PC (2009-2012):
 * - Tab 1: Cường Hóa (+1 đến +12) có phân trang trang bị, banner kết quả, đường truyền năng lượng.
 * - Tab 2: Khảm Ngọc & Đục Lỗ có phân trang toàn bộ kho ngọc, đổi đồ nhanh.
 * - Tab 3: Hợp Thành Ngọc (3 viên cùng loại & cấp ghép lên 1 viên cấp cao).
 * - Đầy đủ Hover Tooltip trên toàn bộ nguyên liệu, lỗ khảm & ngọc.
 */
export class BlacksmithUI {
  private store: PlayerStore;
  private assetManager: UIAssetManager;
  private sounds: SoundManager;

  public activeTab: 'enhance' | 'socket' | 'synthesize' = 'enhance';
  public selectedEquip: EquipmentItem | null = null;
  public enhanceStoneCount: number = 3;
  public selectedCharmId: string | null = null;
  public useProtection: boolean = true;
  public selectedSocketIndex: number = 0;
  public selectedGemToSocket: GemItem | null = null;
  public selectedSynthEffectId: string = 'damage';
  public selectedSynthLevel: number = 1;

  public equipPage: number = 0;
  public gemPage: number = 0;

  public feedbackMessage: string = '';
  public feedbackColor: string = '#FACC15';
  private forgeFlashAt: number = 0;
  private forgeFlashSuccess: boolean = true;
  private enhanceBannerText: string = '';
  private enhanceBannerAt: number = 0;
  public hoverX: number = -1;
  public hoverY: number = -1;

  constructor(sounds: SoundManager) {
    this.store = PlayerStore.getInstance();
    this.assetManager = UIAssetManager.getInstance();
    this.sounds = sounds;
    this.selectedEquip = this.store.profile.equipped.weapon ?? null;
  }

  public setHover(x: number, y: number): void {
    this.hoverX = x;
    this.hoverY = y;
  }

  private isHover(x: number, y: number, w: number, h: number): boolean {
    return isPointInRect(this.hoverX, this.hoverY, x, y, w, h);
  }

  private getEligibleItems(): EquipmentItem[] {
    const items: EquipmentItem[] = [];
    for (const k in this.store.profile.equipped) {
      const eq = this.store.profile.equipped[k as EquipSlot];
      if (eq && ['weapon', 'hat', 'cloth'].includes(eq.slot)) items.push(eq);
    }
    for (const eq of this.store.profile.inventoryEquipment) {
      if (['weapon', 'hat', 'cloth'].includes(eq.slot)) items.push(eq);
    }
    return items;
  }

  public isPointInteractive(x: number, y: number): boolean {
    const pw = 960;
    const ph = 580;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;
    if (isPointInRect(x, y, px + pw - 42, py + 12, 30, 30)) return true;
    for (let i = 0; i < 3; i++) {
      if (isPointInRect(x, y, px + 24 + i * 190, py + 48, 180, 32)) return true;
    }
    const contentY = py + 82;
    if (this.activeTab === 'enhance') {
      const listW = 280;
      const forgeX = px + 24 + listW + 16;
      const forgeW = pw - 48 - listW - 16;
      const matY = contentY + 54 + 95;
      if (isPointInRect(x, y, px + 34, contentY + 36, listW - 20, 440)) return true;
      for (let i = 0; i < 3; i++) {
        if (isPointInRect(x, y, forgeX + 40 + i * 58, matY + 12, 48, 48)) return true;
      }
      if (isPointInRect(x, y, forgeX + 240, matY + 12, 48, 48)) return true;
      const protectY = matY + 105;
      if (isPointInRect(x, y, forgeX + 20, protectY - 14, 320, 28)) return true;
      if (isPointInRect(x, y, forgeX + forgeW / 2 - 100, protectY + 70, 200, 44)) return true;
    } else if (this.activeTab === 'socket') {
      if (isPointInRect(x, y, px + 44, contentY + 6, 880, 390)) return true;
    } else {
      if (isPointInRect(x, y, px + 44, contentY + 42, 820, 330)) return true;
    }
    return false;
  }

  public getEquipmentIcon(item: EquipmentItem): string {
    if (item.slot === 'weapon' && item.weaponId) return `weapon_${item.weaponId}`;
    if (item.slot === 'hat') return 'equip_hat';
    if (item.slot === 'cloth') return 'equip_cloth';
    if (item.slot === 'wing') return 'equip_wing';
    if (item.slot === 'ring1' || item.slot === 'ring2') return 'equip_ring';
    if (item.slot === 'bracelet1' || item.slot === 'bracelet2') return 'equip_bracelet';
    if ((item.slot as string) === 'necklace') return 'equip_necklace';
    return 'equip_hat';
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();

    ctx.fillStyle = 'rgba(12, 8, 4, 0.8)';
    ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

    const pw = 960;
    const ph = 580;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;

    drawBeveledPanel(ctx, px, py, pw, ph, { theme: 'wood', radius: 14, rivets: true, borderWidth: 7 });

    drawRibbonBanner(ctx, px + pw / 2, py - 14, 420, 42, 'TIỆM RÈN: CƯỜNG HÓA & KHẢM', 'gold');

    const closeX = px + pw - 42;
    const closeY = py + 12;
    drawGlossyButton(ctx, closeX, closeY, 30, 30, {
      theme: 'red',
      iconKey: 'icon_close',
      assetManager: this.assetManager,
      hovered: this.isHover(closeX, closeY, 30, 30),
      radius: 8
    });

    const tabs: { id: 'enhance' | 'socket' | 'synthesize'; label: string }[] = [
      { id: 'enhance', label: '1. Cường Hóa (+12)' },
      { id: 'socket', label: '2. Khảm Ngọc & Đục Lỗ' },
      { id: 'synthesize', label: '3. Hợp Thành Ngọc' }
    ];

    tabs.forEach((t, idx) => {
      const tx = px + 24 + idx * 190;
      const ty = py + 48;
      const isAct = this.activeTab === t.id;
      const hovered = this.isHover(tx, ty, 180, 32);

      const tGrad = ctx.createLinearGradient(tx, ty, tx, ty + 32);
      if (isAct) {
        tGrad.addColorStop(0, '#FEF08A');
        tGrad.addColorStop(0.5, '#F59E0B');
        tGrad.addColorStop(1, '#B45309');
      } else {
        tGrad.addColorStop(0, hovered ? '#6B3819' : '#4A2511');
        tGrad.addColorStop(1, '#261207');
      }
      ctx.fillStyle = tGrad;
      ctx.beginPath();
      ctx.roundRect(tx, ty, 180, 32, [8, 8, 0, 0]);
      ctx.fill();
      ctx.strokeStyle = isAct ? '#FEF9C3' : '#78350F';
      ctx.lineWidth = isAct ? 2 : 1.4;
      ctx.stroke();

      drawOutlinedText(ctx, t.label, tx + 90, ty + 18, {
        font: `800 12.5px ${GUNNY_FONT}`,
        fill: isAct ? '#FFFFFF' : '#FDE68A',
        stroke: '#2B180A',
        lineWidth: 2.5,
        align: 'center',
        baseline: 'middle'
      });
    });

    this.assetManager.drawIcon(ctx, 'gold_coin', px + pw - 178, py + 49, 24, 24);
    drawOutlinedText(ctx, `${this.store.profile.gold.toLocaleString()} Vàng`, px + pw - 148, py + 67, {
      font: `800 15px ${GUNNY_NUM_FONT}`,
      fill: '#FDE047',
      stroke: '#2B180A',
      lineWidth: 3
    });

    const contentY = py + 82;
    if (this.activeTab === 'enhance') {
      this.renderEnhanceTab(ctx, px + 24, contentY, pw - 48, ph - 96);
    } else if (this.activeTab === 'socket') {
      this.renderSocketTab(ctx, px + 24, contentY, pw - 48, ph - 96);
    } else {
      this.renderSynthesizeTab(ctx, px + 24, contentY, pw - 48, ph - 96);
    }

    this.renderHoverTooltip(ctx, px, py, pw, ph);

    ctx.restore();
  }

  private renderEnhanceTab(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    const listW = 280;
    drawBeveledPanel(ctx, x, y, listW, h, { theme: 'dark_wood', radius: 10, borderWidth: 4 });

    drawOutlinedText(ctx, 'CHỌN TRANG BỊ:', x + 16, y + 26, {
      font: `800 13.5px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 2.5
    });

    const eligibleItems = this.getEligibleItems();
    const totalPages = Math.max(1, Math.ceil(eligibleItems.length / EQUIP_PER_PAGE));
    this.equipPage = Math.max(0, Math.min(totalPages - 1, this.equipPage));
    const pageItems = eligibleItems.slice(this.equipPage * EQUIP_PER_PAGE, (this.equipPage + 1) * EQUIP_PER_PAGE);

    pageItems.forEach((it, idx) => {
      const iy = y + 36 + idx * 52;
      const isSel = this.selectedEquip?.id === it.id;
      const hovered = this.isHover(x + 10, iy, listW - 20, 44);

      const g = ctx.createLinearGradient(x + 10, iy, x + 10, iy + 44);
      if (isSel) {
        g.addColorStop(0, '#FEF3C7');
        g.addColorStop(1, '#FDE68A');
      } else {
        g.addColorStop(0, hovered ? '#5C2F16' : '#3B1E0E');
        g.addColorStop(1, '#231006');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x + 10, iy, listW - 20, 44, 7);
      ctx.fill();

      let itemStroke = '#78350F';
      if (isSel) itemStroke = '#F59E0B';
      else if (hovered) itemStroke = '#FACC15';
      ctx.strokeStyle = itemStroke;
      ctx.lineWidth = isSel ? 2.2 : 1.4;
      ctx.stroke();

      const iconKey = this.getEquipmentIcon(it);
      this.assetManager.drawIcon(ctx, iconKey, x + 16, iy + 6, 32, 32);

      ctx.font = `800 12.5px ${GUNNY_FONT}`;
      ctx.fillStyle = isSel ? '#451A03' : '#FEF3C7';
      ctx.textAlign = 'left';
      ctx.fillText(it.name, x + 56, iy + 27);

      drawOutlinedText(ctx, `+${it.enhanceLevel}`, x + listW - 22, iy + 27, {
        font: `800 14px ${GUNNY_NUM_FONT}`,
        fill: '#FACC15',
        stroke: '#2B180A',
        lineWidth: 2.5,
        align: 'right'
      });
    });

    // Điều khiển phân trang danh sách trang bị
    const pageY = y + h - 38;
    drawGlossyButton(ctx, x + 16, pageY, 34, 24, {
      theme: this.equipPage > 0 ? 'orange' : 'disabled',
      label: '◀',
      hovered: this.equipPage > 0 && this.isHover(x + 16, pageY, 34, 24),
      fontSize: 12,
      radius: 5
    });
    drawOutlinedText(ctx, `Trang ${this.equipPage + 1}/${totalPages}`, x + listW / 2, pageY + 13, {
      font: `700 12px ${GUNNY_FONT}`,
      fill: '#FDE68A',
      stroke: '#2B180A',
      lineWidth: 2,
      align: 'center',
      baseline: 'middle'
    });
    drawGlossyButton(ctx, x + listW - 50, pageY, 34, 24, {
      theme: this.equipPage < totalPages - 1 ? 'orange' : 'disabled',
      label: '▶',
      hovered: this.equipPage < totalPages - 1 && this.isHover(x + listW - 50, pageY, 34, 24),
      fontSize: 12,
      radius: 5
    });

    // 2. Bàn Cường Hóa (Lò Rèn Rực Lửa)
    const forgeX = x + listW + 16;
    const forgeW = w - listW - 16;
    drawBeveledPanel(ctx, forgeX, y, forgeW, h, { theme: 'forge', radius: 10, rivets: true, borderWidth: 4 });

    if (this.selectedEquip) {
      const eq = this.selectedEquip;
      const curLvl = eq.enhanceLevel;

      drawOutlinedText(ctx, `${eq.name}  (+${curLvl} ➔ +${Math.min(12, curLvl + 1)})`, forgeX + forgeW / 2, y + 34, {
        font: `800 18px ${GUNNY_FONT}`,
        fill: '#FEF08A',
        stroke: '#2B180A',
        lineWidth: 3.5,
        align: 'center'
      });

      const nextLvl = Math.min(12, curLvl + 1);
      const statLine =
        eq.slot === 'weapon'
          ? `Sát thương cộng thêm: +${curLvl * 10}% ➔ +${nextLvl * 10}%`
          : `Hộ giáp & Máu: +${curLvl * 10}% ➔ +${nextLvl * 10}%`;
      ctx.font = `700 11.5px ${GUNNY_FONT}`;
      ctx.fillStyle = '#86EFAC';
      ctx.textAlign = 'center';
      ctx.fillText(statLine, forgeX + forgeW / 2, y + 50);

      this.assetManager.drawIcon(ctx, 'icon_anvil', forgeX + 44, y + 62, 42, 42);
      this.assetManager.drawIcon(ctx, 'icon_anvil', forgeX + forgeW - 86, y + 62, 42, 42, true);

      const flashElapsed = Date.now() - this.forgeFlashAt;
      if (this.forgeFlashAt > 0 && flashElapsed < 550) {
        const flashAlpha = (1 - flashElapsed / 550) * 0.55;
        ctx.save();
        ctx.globalAlpha = flashAlpha;
        ctx.fillStyle = this.forgeFlashSuccess ? '#FEF08A' : '#EF4444';
        ctx.beginPath();
        ctx.arc(forgeX + forgeW / 2, y + 89, 75 + flashElapsed * 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const slotX = forgeX + forgeW / 2 - 35;
      const slotY = y + 54;
      const matY = slotY + 95;

      // Đường truyền năng lượng
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 4]);
      for (let i = 0; i < this.enhanceStoneCount; i++) {
        const sx = forgeX + 40 + i * 58 + 24;
        const sy = matY + 12;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx, slotY + 75, slotX + 35, slotY + 70);
        ctx.stroke();
      }
      if (this.selectedCharmId) {
        const cx = forgeX + 240 + 24;
        const cy = matY + 12;
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.quadraticCurveTo(cx, slotY + 75, slotX + 35, slotY + 70);
        ctx.stroke();
      }
      ctx.restore();

      const heatPulse = (Math.sin(Date.now() / 240) + 1) / 2;
      const heatGrad = ctx.createRadialGradient(slotX + 35, slotY + 35, 14, slotX + 35, slotY + 35, 64);
      heatGrad.addColorStop(0, `rgba(249, 115, 22, ${0.42 + 0.25 * heatPulse})`);
      heatGrad.addColorStop(0.7, `rgba(220, 38, 38, ${0.18 + 0.15 * heatPulse})`);
      heatGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = heatGrad;
      ctx.beginPath();
      ctx.arc(slotX + 35, slotY + 35, 64, 0, Math.PI * 2);
      ctx.fill();

      for (let e = 0; e < 7; e++) {
        const et = (Date.now() / 900 + e * 0.2) % 1;
        const ex = slotX + 6 + ((e * 17) % 58) + Math.sin(et * Math.PI * 2) * 6;
        const ey = slotY + 68 - et * 60;
        ctx.fillStyle = `rgba(253, 224, 71, ${0.9 * (1 - et)})`;
        ctx.beginPath();
        ctx.arc(ex, ey, 1.5 + Math.sin(et * Math.PI) * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Hiệu ứng tia lửa rèn nổ tung khi vừa bấm Cường Hóa
      const sparkElapsed = Date.now() - this.forgeFlashAt;
      if (this.forgeFlashAt > 0 && sparkElapsed < 850 && !this.store.getSettings().reducedMotion) {
        const p = sparkElapsed / 850;
        const sparkColor = this.forgeFlashSuccess ? '#FDE047' : '#F87171';
        ctx.save();
        for (let s = 0; s < 14; s++) {
          const ang = (s / 14) * Math.PI * 2 + p * 0.8;
          const dist = 26 + p * 66;
          const sx = slotX + 35 + Math.cos(ang) * dist;
          const sy = slotY + 35 + Math.sin(ang) * dist;
          ctx.globalAlpha = Math.max(0, 1 - p);
          ctx.fillStyle = sparkColor;
          ctx.beginPath();
          ctx.arc(sx, sy, 3.2 * (1 - p * 0.5), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.fillStyle = '#1E0F07';
      ctx.beginPath();
      ctx.roundRect(slotX, slotY, 70, 70, 12);
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 3;
      ctx.stroke();

      const forgeIcon = this.getEquipmentIcon(eq);
      this.assetManager.drawIcon(ctx, forgeIcon, slotX + 8, slotY + 8, 54, 54);

      drawOutlinedText(ctx, `+${curLvl}`, slotX + 64, slotY + 20, {
        font: `800 18px ${GUNNY_NUM_FONT}`,
        fill: '#FACC15',
        stroke: '#2B180A',
        lineWidth: 3.5,
        align: 'right'
      });

      drawOutlinedText(ctx, 'Nguyên liệu cường hóa (Click ô để chỉnh số Đá / Bùa):', forgeX + 40, matY, {
        font: `700 12.5px ${GUNNY_FONT}`,
        fill: '#FDE68A',
        stroke: '#2B180A',
        lineWidth: 2
      });

      const stoneConsumable = this.store.profile.inventoryConsumables.find((c) => c.type === 'enhance_stone');
      const stoneTotal = stoneConsumable?.count ?? 0;

      for (let i = 0; i < 3; i++) {
        const sx = forgeX + 40 + i * 58;
        const sy = matY + 12;
        const active = i < this.enhanceStoneCount;
        const hovered = this.isHover(sx, sy, 48, 48);

        ctx.fillStyle = active ? '#4A2511' : '#1E0F07';
        ctx.beginPath();
        ctx.roundRect(sx, sy, 48, 48, 7);
        ctx.fill();
        let stoneStroke = '#52525B';
        if (active) stoneStroke = '#F59E0B';
        else if (hovered) stoneStroke = '#FACC15';
        ctx.strokeStyle = stoneStroke;
        ctx.lineWidth = active || hovered ? 2 : 1.4;
        ctx.stroke();

        ctx.save();
        if (!active) ctx.globalAlpha = 0.35;
        this.assetManager.drawIcon(ctx, 'enhance_stone', sx + 6, sy + 6, 36, 36);
        ctx.restore();
      }

      ctx.font = `700 11.5px ${GUNNY_FONT}`;
      ctx.fillStyle = stoneTotal < this.enhanceStoneCount ? '#FCA5A5' : '#FCD34D';
      ctx.textAlign = 'left';
      const stoneMsg =
        stoneTotal < this.enhanceStoneCount
          ? `Kho Đá: ${stoneTotal} (Thiếu! Vào SHOP [S])`
          : `Kho Đá: ${stoneTotal} viên`;
      ctx.fillText(stoneMsg, forgeX + 40, matY + 76);

      const charmX = forgeX + 240;
      const charmY = matY + 12;
      const charmHover = this.isHover(charmX, charmY, 48, 48);
      ctx.fillStyle = this.selectedCharmId ? '#450A0A' : '#1E0F07';
      ctx.beginPath();
      ctx.roundRect(charmX, charmY, 48, 48, 7);
      ctx.fill();
      let charmStroke = '#52525B';
      if (this.selectedCharmId) charmStroke = '#EF4444';
      else if (charmHover) charmStroke = '#FACC15';
      ctx.strokeStyle = charmStroke;
      ctx.lineWidth = this.selectedCharmId || charmHover ? 2 : 1.4;
      ctx.stroke();

      const charmKey = this.selectedCharmId === 'cons_lucky_25' ? 'lucky_charm_25' : 'lucky_charm_15';
      ctx.save();
      if (!this.selectedCharmId) ctx.globalAlpha = 0.45;
      this.assetManager.drawIcon(ctx, charmKey, charmX + 6, charmY + 6, 36, 36);
      ctx.restore();

      ctx.font = `700 11.5px ${GUNNY_FONT}`;
      ctx.fillStyle = this.selectedCharmId ? '#FCA5A5' : '#CBD5E1';
      let charmLabel = 'Click lắp Bùa May Mắn';
      if (this.selectedCharmId === 'cons_lucky_25') charmLabel = 'Bùa May Mắn +25%';
      else if (this.selectedCharmId) charmLabel = 'Bùa May Mắn +15%';
      ctx.fillText(charmLabel, charmX - 10, matY + 76);

      const protectY = matY + 105;
      ctx.fillStyle = '#1E0F07';
      ctx.beginPath();
      ctx.roundRect(forgeX + 20, protectY - 11, 18, 18, 4);
      ctx.fill();
      ctx.strokeStyle = this.useProtection ? '#22C55E' : '#78350F';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      if (this.useProtection) {
        this.assetManager.drawIcon(ctx, 'icon_check', forgeX + 22, protectY - 9, 14, 14);
      }
      this.assetManager.drawIcon(ctx, 'protection_charm', forgeX + 44, protectY - 14, 22, 22);

      ctx.font = `700 12.5px ${GUNNY_FONT}`;
      ctx.fillStyle = this.useProtection ? '#86EFAC' : '#A1A1AA';
      ctx.textAlign = 'left';
      ctx.fillText('Dùng Bùa Bảo Hộ (Chống rớt cấp từ +6)', forgeX + 72, protectY + 1);

      let baseRate = 100;
      if (curLvl <= 2) baseRate = 95;
      else if (curLvl <= 4) baseRate = 75;
      else if (curLvl <= 6) baseRate = 50;
      else if (curLvl <= 8) baseRate = 35;
      else if (curLvl <= 10) baseRate = 22;
      else baseRate = 14;

      let rateBonus = 0;
      if (this.selectedCharmId === 'cons_lucky_25') rateBonus = 25;
      else if (this.selectedCharmId) rateBonus = 15;
      const totalRate = Math.min(100, baseRate + this.enhanceStoneCount * 10 + rateBonus);
      const costGold = (curLvl + 1) * 600;

      const rateBarW = 280;
      const rateBarX = forgeX + forgeW / 2 - rateBarW / 2;
      const rateBarY = protectY + 22;
      ctx.fillStyle = '#090D16';
      ctx.beginPath();
      ctx.roundRect(rateBarX, rateBarY, rateBarW, 20, 10);
      ctx.fill();
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      let rateColor = '#EF4444';
      if (totalRate >= 60) rateColor = '#22C55E';
      else if (totalRate >= 35) rateColor = '#F59E0B';
      ctx.fillStyle = rateColor;
      ctx.beginPath();
      ctx.roundRect(rateBarX + 2, rateBarY + 2, ((rateBarW - 4) * totalRate) / 100, 16, 8);
      ctx.fill();

      drawOutlinedText(ctx, `TỈ LỆ THÀNH CÔNG: ${totalRate}%`, forgeX + forgeW / 2, rateBarY + 11, {
        font: `800 13px ${GUNNY_FONT}`,
        fill: '#FFFFFF',
        stroke: '#2B180A',
        lineWidth: 2.5,
        align: 'center',
        baseline: 'middle'
      });

      ctx.font = `700 12.5px ${GUNNY_FONT}`;
      ctx.fillStyle = '#FEF08A';
      ctx.textAlign = 'center';
      ctx.fillText(`Chi phí: ${costGold.toLocaleString()} Vàng`, forgeX + forgeW / 2, protectY + 58);

      const btnW = 200;
      const btnH = 44;
      const bx = forgeX + forgeW / 2 - btnW / 2;
      const by = protectY + 70;
      drawGlossyButton(ctx, bx, by, btnW, btnH, {
        theme: 'orange',
        label: 'CƯỜNG HÓA NGAY',
        hovered: this.isHover(bx, by, btnW, btnH),
        fontSize: 17,
        radius: 9
      });

      if (this.feedbackMessage) {
        drawOutlinedText(ctx, this.feedbackMessage, forgeX + forgeW / 2, by + btnH + 22, {
          font: `800 13.5px ${GUNNY_FONT}`,
          fill: this.feedbackColor,
          stroke: '#2B180A',
          lineWidth: 2.5,
          align: 'center'
        });
      }

      // Banner nổi thông báo kết quả cường hóa trong 1.8 giây
      const bannerAge = Date.now() - this.enhanceBannerAt;
      if (this.enhanceBannerText && bannerAge < 1800) {
        const bAlpha = bannerAge > 1400 ? (1800 - bannerAge) / 400 : 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, bAlpha));
        drawRibbonBanner(
          ctx,
          forgeX + forgeW / 2,
          y + 128,
          360,
          36,
          this.enhanceBannerText,
          this.forgeFlashSuccess ? 'gold' : 'red'
        );
        ctx.restore();
      }
    }
  }

  private renderSocketTab(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    drawBeveledPanel(ctx, x, y, w, h, { theme: 'dark_wood', radius: 10, borderWidth: 4 });

    if (!this.selectedEquip) {
      ctx.font = `700 16px ${GUNNY_FONT}`;
      ctx.fillStyle = '#FCA5A5';
      ctx.fillText('Vui lòng chọn một trang bị để khảm ngọc!', x + 20, y + 40);
      return;
    }
    const eq = this.selectedEquip;

    const eqIcon = this.getEquipmentIcon(eq);
    this.assetManager.drawIcon(ctx, eqIcon, x + 20, y + 10, 28, 28);

    drawOutlinedText(ctx, `KHẢM NGỌC & ĐỤC LỖ: ${eq.name} (+${eq.enhanceLevel})`, x + 56, y + 30, {
      font: `800 17px ${GUNNY_FONT}`,
      fill: '#FDE047',
      stroke: '#2B180A',
      lineWidth: 3
    });

    // Nút đổi nhanh trang bị ngay trong Tab 2
    const switchX = x + w - 155;
    const switchY = y + 10;
    drawGlossyButton(ctx, switchX, switchY, 135, 26, {
      theme: 'blue',
      label: 'ĐỔI TRANG BỊ ↻',
      hovered: this.isHover(switchX, switchY, 135, 26),
      fontSize: 11.5,
      radius: 6
    });

    const socketBoxY = y + 45;
    for (let i = 0; i < eq.sockets.length; i++) {
      const sock = eq.sockets[i];
      const sx = x + 20 + i * 220;
      const isSel = this.selectedSocketIndex === i;
      const hovered = this.isHover(sx, socketBoxY, 205, 115);

      let sockBg = '#231006';
      if (isSel) sockBg = '#4A2511';
      else if (hovered) sockBg = '#3B1E0E';
      ctx.fillStyle = sockBg;
      ctx.beginPath();
      ctx.roundRect(sx, socketBoxY, 205, 115, 8);
      ctx.fill();
      let sockStroke = '#78350F';
      if (isSel) sockStroke = '#FACC15';
      else if (hovered) sockStroke = '#FDE047';
      ctx.strokeStyle = sockStroke;
      ctx.lineWidth = isSel ? 2.5 : 1.4;
      ctx.stroke();

      let catColor = '#C084FC';
      let catLabel = 'THUỘC TÍNH (Tím)';
      if (sock.category === 'atk') {
        catColor = '#FB7185';
        catLabel = 'CÔNG (Đỏ)';
      } else if (sock.category === 'def') {
        catColor = '#38BDF8';
        catLabel = 'THỦ (Xanh)';
      }
      ctx.font = `800 12.5px ${GUNNY_FONT}`;
      ctx.fillStyle = catColor;
      ctx.textAlign = 'left';
      ctx.fillText(`Lỗ ${i + 1}: ${catLabel}`, sx + 12, socketBoxY + 22);

      if (sock.isOpen) {
        if (sock.gem) {
          ctx.beginPath();
          ctx.arc(sx + 32, socketBoxY + 52, 22, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
          ctx.fill();
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          this.assetManager.drawIcon(ctx, `gem_${sock.gem.category}`, sx + 12, socketBoxY + 32, 40, 40);
          ctx.font = `700 11px ${GUNNY_FONT}`;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(sock.gem.name, sx + 58, socketBoxY + 44);
          ctx.font = `700 10.5px ${GUNNY_FONT}`;
          ctx.fillStyle = '#4ADE80';
          ctx.fillText(`+${sock.gem.value} ${sock.gem.effectId}`, sx + 58, socketBoxY + 60);

          const rbx = sx + 12;
          const rby = socketBoxY + 78;
          drawGlossyButton(ctx, rbx, rby, 84, 24, {
            theme: 'red',
            label: 'THÁO NGỌC',
            hovered: this.isHover(rbx, rby, 84, 24),
            fontSize: 10.5,
            radius: 5
          });
        } else {
          ctx.beginPath();
          ctx.arc(sx + 32, socketBoxY + 52, 18, 0, Math.PI * 2);
          ctx.fillStyle = '#090D16';
          ctx.fill();
          ctx.strokeStyle = catColor;
          ctx.lineWidth = 1.5;
          ctx.setLineDash([3, 3]);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.font = `700 12px ${GUNNY_FONT}`;
          ctx.fillStyle = '#FDE68A';
          ctx.fillText('Lỗ trống', sx + 58, socketBoxY + 46);
          ctx.font = `600 11px ${GUNNY_FONT}`;
          ctx.fillStyle = '#7DD3FC';
          ctx.fillText('Chọn ngọc ➔ Khảm', sx + 58, socketBoxY + 62);
        }
      } else {
        ctx.font = `700 11.5px ${GUNNY_FONT}`;
        ctx.fillStyle = '#FCA5A5';
        ctx.fillText(`Khóa (Cần Khoan Lv${sock.requiredDrillLevel})`, sx + 12, socketBoxY + 50);

        const dbx = sx + 12;
        const dby = socketBoxY + 74;
        const drillKey = sock.requiredDrillLevel >= 2 ? 'drill_2' : 'drill_1';
        this.assetManager.drawIcon(ctx, drillKey, dbx + 96, dby - 2, 28, 28);

        drawGlossyButton(ctx, dbx, dby, 90, 26, {
          theme: 'orange',
          label: 'ĐỤC LỖ',
          hovered: this.isHover(dbx, dby, 90, 26),
          fontSize: 11,
          radius: 5
        });
      }
    }

    const gemListY = socketBoxY + 130;
    const gems = this.store.profile.inventoryGems;
    const totalGemPages = Math.max(1, Math.ceil(gems.length / GEMS_PER_PAGE));
    this.gemPage = Math.max(0, Math.min(totalGemPages - 1, this.gemPage));
    const pageGems = gems.slice(this.gemPage * GEMS_PER_PAGE, (this.gemPage + 1) * GEMS_PER_PAGE);

    drawOutlinedText(ctx, `CHỌN VIÊN NGỌC TRONG KHO ĐỂ KHẢM (${gems.length} viên):`, x + 20, gemListY + 8, {
      font: `800 14.5px ${GUNNY_FONT}`,
      fill: '#FACC15',
      stroke: '#2B180A',
      lineWidth: 2.5
    });

    // Nút phân trang kho ngọc
    const pgY = gemListY - 10;
    drawGlossyButton(ctx, x + w - 160, pgY, 30, 22, {
      theme: this.gemPage > 0 ? 'orange' : 'disabled',
      label: '◀',
      hovered: this.gemPage > 0 && this.isHover(x + w - 160, pgY, 30, 22),
      fontSize: 11,
      radius: 4
    });
    drawOutlinedText(ctx, `${this.gemPage + 1}/${totalGemPages}`, x + w - 95, pgY + 12, {
      font: `800 12px ${GUNNY_NUM_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 2,
      align: 'center',
      baseline: 'middle'
    });
    drawGlossyButton(ctx, x + w - 60, pgY, 30, 22, {
      theme: this.gemPage < totalGemPages - 1 ? 'orange' : 'disabled',
      label: '▶',
      hovered: this.gemPage < totalGemPages - 1 && this.isHover(x + w - 60, pgY, 30, 22),
      fontSize: 11,
      radius: 4
    });

    const cellSize = 44;
    const gap = 8;

    pageGems.forEach((g, idx) => {
      const gx = x + 20 + (idx % 8) * (cellSize + gap);
      const gy = gemListY + 20 + Math.floor(idx / 8) * (cellSize + gap);
      const isSel = this.selectedGemToSocket?.id === g.id;
      const hovered = this.isHover(gx, gy, cellSize, cellSize);

      let gemCellBg = '#1E0F07';
      if (isSel) gemCellBg = 'rgba(245, 158, 11, 0.35)';
      else if (hovered) gemCellBg = '#4A2511';
      ctx.fillStyle = gemCellBg;
      ctx.beginPath();
      ctx.roundRect(gx, gy, cellSize, cellSize, 7);
      ctx.fill();
      let gemCellStroke = '#78350F';
      if (isSel) gemCellStroke = '#FEF08A';
      else if (hovered) gemCellStroke = '#FACC15';
      ctx.strokeStyle = gemCellStroke;
      ctx.lineWidth = isSel ? 2.5 : 1.4;
      ctx.stroke();

      this.assetManager.drawIcon(ctx, `gem_${g.category}`, gx + 4, gy + 4, cellSize - 8, cellSize - 8);

      drawOutlinedText(ctx, `Lv${g.level}`, gx + cellSize - 3, gy + cellSize - 3, {
        font: `800 10px ${GUNNY_NUM_FONT}`,
        fill: '#FFFFFF',
        stroke: '#2B180A',
        lineWidth: 2,
        align: 'right'
      });
    });

    if (this.selectedGemToSocket) {
      const btnX = x + 20;
      const btnY = gemListY + 145;
      drawGlossyButton(ctx, btnX, btnY, 190, 36, {
        theme: 'green',
        label: `XÁC NHẬN KHẢM LỖ ${this.selectedSocketIndex + 1}`,
        hovered: this.isHover(btnX, btnY, 190, 36),
        fontSize: 12.5,
        radius: 7
      });
    }

    if (this.feedbackMessage) {
      drawOutlinedText(ctx, this.feedbackMessage, x + 225, gemListY + 168, {
        font: `800 13px ${GUNNY_FONT}`,
        fill: this.feedbackColor,
        stroke: '#2B180A',
        lineWidth: 2.5
      });
    }
  }

  private renderSynthesizeTab(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    drawBeveledPanel(ctx, x, y, w, h, { theme: 'forge', radius: 10, borderWidth: 4 });

    drawOutlinedText(ctx, 'HỢP THÀNH CHÂU BÁU (3 VIÊN CÙNG CẤP ➔ 1 VIÊN CẤP CAO HƠN):', x + 20, y + 28, {
      font: `800 16px ${GUNNY_FONT}`,
      fill: '#FDE047',
      stroke: '#2B180A',
      lineWidth: 3
    });

    const effects = [
      { id: 'damage', label: 'Sát Thương', cat: 'atk' },
      { id: 'armor_pierce', label: 'Xuyên Giáp', cat: 'atk' },
      { id: 'lifesteal', label: 'Hút Máu', cat: 'atk' },
      { id: 'damage_reduce', label: 'Giảm Thương', cat: 'def' },
      { id: 'absorb', label: 'Hấp Thụ', cat: 'def' },
      { id: 'atk_stat', label: 'Công Kích', cat: 'stat' }
    ];

    const typeY = y + 42;
    effects.forEach((eff, idx) => {
      const bx = x + 20 + idx * 135;
      const isSel = this.selectedSynthEffectId === eff.id;
      drawGlossyButton(ctx, bx, typeY, 125, 30, {
        theme: isSel ? 'orange' : 'slate',
        label: eff.label,
        hovered: this.isHover(bx, typeY, 125, 30),
        fontSize: 12,
        radius: 6
      });
    });

    const lvlY = typeY + 40;
    ctx.font = `700 13px ${GUNNY_FONT}`;
    ctx.fillStyle = '#FDE68A';
    ctx.textAlign = 'left';
    ctx.fillText('Chọn Cấp Độ Nguyên Liệu:', x + 20, lvlY + 18);

    for (let lvl = 1; lvl <= 3; lvl++) {
      const lx = x + 200 + (lvl - 1) * 90;
      const isSel = this.selectedSynthLevel === lvl;
      drawGlossyButton(ctx, lx, lvlY, 80, 26, {
        theme: isSel ? 'blue' : 'slate',
        label: `Lv.${lvl}→${lvl + 1}`,
        hovered: this.isHover(lx, lvlY, 80, 26),
        fontSize: 11.5,
        radius: 5
      });
    }

    const synthY = lvlY + 45;
    const count = this.store.profile.inventoryGems.filter(
      (g) => g.effectId === this.selectedSynthEffectId && g.level === this.selectedSynthLevel
    ).length;

    const currentEff = effects.find((e) => e.id === this.selectedSynthEffectId);
    const gemCat = currentEff?.cat ?? 'atk';
    const resX = x + 580;
    const canSynth = count >= 3 && this.selectedSynthLevel < 4;

    ctx.save();
    for (let i = 0; i < 3; i++) {
      const ox = x + 160 + i * 110;
      ctx.beginPath();
      ctx.moveTo(ox + 40, synthY + 40);
      ctx.quadraticCurveTo((ox + resX) / 2, synthY + (i === 1 ? 10 : 70), resX + 45, synthY + 45);
      ctx.strokeStyle = canSynth ? 'rgba(250, 204, 21, 0.55)' : 'rgba(120, 53, 15, 0.45)';
      ctx.lineWidth = canSynth ? 2.5 : 1.2;
      ctx.setLineDash(canSynth ? [5, 4] : []);
      ctx.stroke();
    }
    ctx.restore();

    for (let i = 0; i < 3; i++) {
      const ox = x + 160 + i * 110;
      ctx.fillStyle = i < count ? '#3B1E0E' : '#180A05';
      ctx.beginPath();
      ctx.roundRect(ox, synthY, 80, 80, 9);
      ctx.fill();
      ctx.strokeStyle = i < count ? '#22C55E' : '#EF4444';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      if (i < count) {
        this.assetManager.drawIcon(ctx, `gem_${gemCat}`, ox + 10, synthY + 10, 60, 60);
      } else {
        ctx.font = `700 12px ${GUNNY_FONT}`;
        ctx.fillStyle = '#94A3B8';
        ctx.textAlign = 'center';
        ctx.fillText('Thiếu', ox + 40, synthY + 45);
      }
    }

    this.assetManager.drawIcon(ctx, 'icon_arrow_right', x + 512, synthY + 28, 36, 36);

    if (canSynth) {
      const circlePulse = (Math.sin(Date.now() / 250) + 1) / 2;
      ctx.beginPath();
      ctx.arc(resX + 45, synthY + 45, 54, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(250, 204, 21, ${0.4 + 0.5 * circlePulse})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    ctx.fillStyle = '#2B1408';
    ctx.beginPath();
    ctx.roundRect(resX, synthY, 90, 90, 10);
    ctx.fill();
    ctx.strokeStyle = canSynth ? '#FACC15' : '#78350F';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    this.assetManager.drawIcon(ctx, `gem_${gemCat}`, resX + 15, synthY + 15, 60, 60);
    drawOutlinedText(ctx, `Lv${this.selectedSynthLevel + 1}`, resX + 45, synthY + 83, {
      font: `800 12px ${GUNNY_NUM_FONT}`,
      fill: '#FFFFFF',
      stroke: '#2B180A',
      lineWidth: 2.5,
      align: 'center'
    });

    const btnX = x + 340;
    const btnY = synthY + 115;
    drawGlossyButton(ctx, btnX, btnY, 180, 42, {
      theme: canSynth ? 'orange' : 'disabled',
      label: `HỢP THÀNH (${count}/3)`,
      hovered: canSynth && this.isHover(btnX, btnY, 180, 42),
      fontSize: 15.5,
      radius: 9
    });

    if (this.feedbackMessage) {
      drawOutlinedText(ctx, this.feedbackMessage, btnX + 90, btnY + 70, {
        font: `800 14px ${GUNNY_FONT}`,
        fill: this.feedbackColor,
        stroke: '#2B180A',
        lineWidth: 2.5,
        align: 'center'
      });
    }
  }

  private renderHoverTooltip(ctx: CanvasRenderingContext2D, px: number, py: number, pw: number, _ph: number): void {
    const x = px + 24;
    const contentY = py + 82;

    if (this.activeTab === 'enhance') {
      const listW = 280;
      const eligibleItems = this.getEligibleItems();
      const pageItems = eligibleItems.slice(this.equipPage * EQUIP_PER_PAGE, (this.equipPage + 1) * EQUIP_PER_PAGE);
      for (let idx = 0; idx < pageItems.length; idx++) {
        const iy = contentY + 36 + idx * 52;
        if (this.isHover(x + 10, iy, listW - 20, 44)) {
          const it = pageItems[idx];
          drawTooltip(
            ctx,
            this.hoverX,
            this.hoverY,
            `${it.name} (+${it.enhanceLevel})`,
            [it.description, `Click để đưa lên Lò Rèn cường hóa`],
            VIEWPORT_WIDTH,
            VIEWPORT_HEIGHT
          );
          return;
        }
      }

      const forgeX = x + listW + 16;
      const matY = contentY + 54 + 95;
      for (let i = 0; i < 3; i++) {
        if (this.isHover(forgeX + 40 + i * 58, matY + 12, 48, 48)) {
          drawTooltip(
            ctx,
            this.hoverX,
            this.hoverY,
            `Đá Cường Hóa (${i + 1} viên)`,
            ['Mỗi viên Đá cộng thêm +10% tỉ lệ thành công.', 'Click ô để chọn dùng 1, 2 hoặc 3 viên.'],
            VIEWPORT_WIDTH,
            VIEWPORT_HEIGHT
          );
          return;
        }
      }
      if (this.isHover(forgeX + 240, matY + 12, 48, 48)) {
        drawTooltip(
          ctx,
          this.hoverX,
          this.hoverY,
          'Bùa May Mắn (+15% / +25%)',
          ['Tăng trực tiếp tỉ lệ thành công khi đập đồ.', 'Click để xoay vòng Bùa +15% ➔ +25% ➔ Tắt.'],
          VIEWPORT_WIDTH,
          VIEWPORT_HEIGHT
        );
        return;
      }
      const protectY = matY + 105;
      if (this.isHover(forgeX + 20, protectY - 14, 320, 28)) {
        drawTooltip(
          ctx,
          this.hoverX,
          this.hoverY,
          'Bùa Bảo Hộ',
          ['Bảo vệ trang bị không bị rớt cấp khi thất bại từ mốc +6 trở lên.'],
          VIEWPORT_WIDTH,
          VIEWPORT_HEIGHT
        );
      }
    } else if (this.activeTab === 'socket' && this.selectedEquip) {
      const eq = this.selectedEquip;
      const socketBoxY = contentY + 45;
      for (let i = 0; i < eq.sockets.length; i++) {
        const sx = x + 20 + i * 220;
        if (this.isHover(sx, socketBoxY, 205, 115)) {
          const sock = eq.sockets[i];
          const lines = sock.isOpen
            ? sock.gem
              ? [sock.gem.description, `Click để chọn lỗ hoặc bấm THÁO NGỌC.`]
              : [`Lỗ ${sock.category.toUpperCase()} trống.`, `Chọn viên ngọc cùng màu bên dưới để khảm.`]
            : [`Lỗ đang khóa.`, `Cần Mũi Khoan cấp ${sock.requiredDrillLevel} trở lên để mở.`];
          drawTooltip(ctx, this.hoverX, this.hoverY, `Lỗ Khảm #${i + 1}`, lines, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
          return;
        }
      }

      const gemListY = socketBoxY + 130;
      const gems = this.store.profile.inventoryGems;
      const pageGems = gems.slice(this.gemPage * GEMS_PER_PAGE, (this.gemPage + 1) * GEMS_PER_PAGE);
      for (let idx = 0; idx < pageGems.length; idx++) {
        const gx = x + 20 + (idx % 8) * 52;
        const gy = gemListY + 20 + Math.floor(idx / 8) * 52;
        if (this.isHover(gx, gy, 44, 44)) {
          const g = pageGems[idx];
          drawTooltip(
            ctx,
            this.hoverX,
            this.hoverY,
            g.name,
            [g.description, `Loại lỗ: ${g.category.toUpperCase()} • Tỉ lệ kích hoạt: ${Math.round(g.procChance * 100)}%`],
            VIEWPORT_WIDTH,
            VIEWPORT_HEIGHT
          );
          return;
        }
      }
    } else if (this.activeTab === 'synthesize' && pw > 0) {
      const typeY = contentY + 42;
      const effTips = [
        'Tăng % sát thương gây ra khi bắn trúng',
        'Bỏ qua 100% DEF & ARM của đối thủ',
        'Hồi HP theo % sát thương gây ra',
        'Giảm % sát thương khi bị đánh trúng',
        'Chuyển đòn đánh thành hồi máu',
        'Cộng thẳng chỉ số Công Kích cơ bản'
      ];
      for (let idx = 0; idx < effTips.length; idx++) {
        const bx = x + 20 + idx * 135;
        if (this.isHover(bx, typeY, 125, 30)) {
          drawTooltip(ctx, this.hoverX, this.hoverY, 'Công Dụng Ngọc', [effTips[idx]], VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
          return;
        }
      }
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
      return false;
    }

    for (let i = 0; i < 3; i++) {
      const tx = px + 24 + i * 190;
      if (screenX >= tx && screenX <= tx + 180 && screenY >= py + 48 && screenY <= py + 80) {
        const tabList: ('enhance' | 'socket' | 'synthesize')[] = ['enhance', 'socket', 'synthesize'];
        this.activeTab = tabList[i];
        this.feedbackMessage = '';
        return true;
      }
    }

    const contentY = py + 82;
    const contentH = ph - 96;

    if (this.activeTab === 'enhance') {
      const listW = 280;
      const eligibleItems = this.getEligibleItems();
      const totalPages = Math.max(1, Math.ceil(eligibleItems.length / EQUIP_PER_PAGE));

      // Click phân trang danh sách trang bị
      const pageY = contentY + contentH - 38;
      if (isPointInRect(screenX, screenY, px + 24 + 16, pageY, 34, 24)) {
        this.equipPage = Math.max(0, this.equipPage - 1);
        return true;
      }
      if (isPointInRect(screenX, screenY, px + 24 + listW - 50, pageY, 34, 24)) {
        this.equipPage = Math.min(totalPages - 1, this.equipPage + 1);
        return true;
      }

      const pageItems = eligibleItems.slice(this.equipPage * EQUIP_PER_PAGE, (this.equipPage + 1) * EQUIP_PER_PAGE);
      for (let idx = 0; idx < pageItems.length; idx++) {
        const iy = contentY + 36 + idx * 52;
        if (screenX >= px + 34 && screenX <= px + 24 + listW - 10 && screenY >= iy && screenY <= iy + 44) {
          this.selectedEquip = pageItems[idx];
          this.feedbackMessage = '';
          return true;
        }
      }

      if (this.selectedEquip) {
        const forgeX = px + 24 + listW + 16;
        const forgeW = pw - 48 - listW - 16;
        const slotY = contentY + 54;
        const matY = slotY + 95;

        for (let i = 0; i < 3; i++) {
          const sx = forgeX + 40 + i * 58;
          const sy = matY + 12;
          if (screenX >= sx && screenX <= sx + 48 && screenY >= sy && screenY <= sy + 48) {
            this.enhanceStoneCount = i + 1;
            return true;
          }
        }

        const charmX = forgeX + 240;
        const charmY = matY + 12;
        if (screenX >= charmX && screenX <= charmX + 48 && screenY >= charmY && screenY <= charmY + 48) {
          const has15 = this.store.profile.inventoryConsumables.some((c) => c.id === 'cons_lucky_15' && c.count > 0);
          const has25 = this.store.profile.inventoryConsumables.some((c) => c.id === 'cons_lucky_25' && c.count > 0);

          if (!this.selectedCharmId) {
            if (has15) this.selectedCharmId = 'cons_lucky_15';
            else if (has25) this.selectedCharmId = 'cons_lucky_25';
          } else if (this.selectedCharmId === 'cons_lucky_15') {
            if (has25) this.selectedCharmId = 'cons_lucky_25';
            else this.selectedCharmId = null;
          } else {
            this.selectedCharmId = null;
          }
          return true;
        }

        const protectY = matY + 105;
        if (screenX >= forgeX + 20 && screenX <= forgeX + 340 && screenY >= protectY - 14 && screenY <= protectY + 14) {
          this.useProtection = !this.useProtection;
          return true;
        }

        const btnW = 200;
        const btnH = 44;
        const bx = forgeX + forgeW / 2 - btnW / 2;
        const by = protectY + 70;
        if (screenX >= bx && screenX <= bx + btnW && screenY >= by && screenY <= by + btnH) {
          const res = this.store.enhanceItem(
            this.selectedEquip,
            this.enhanceStoneCount,
            this.selectedCharmId,
            this.useProtection
          );
          this.feedbackMessage = res.message;
          this.feedbackColor = res.success ? '#4ADE80' : '#FCA5A5';
          this.forgeFlashAt = Date.now();
          this.forgeFlashSuccess = res.success;
          this.enhanceBannerAt = Date.now();
          this.enhanceBannerText = res.success
            ? `CƯỜNG HÓA +${res.newLevel} THÀNH CÔNG!`
            : `CƯỜNG HÓA THẤT BẠI!`;
          this.sounds.playHammerStrike(res.success);
          return true;
        }
      }
    }

    if (this.activeTab === 'socket' && this.selectedEquip) {
      const contentW = pw - 48;
      // Nút đổi nhanh trang bị
      const switchX = px + 24 + contentW - 155;
      const switchY = contentY + 10;
      if (isPointInRect(screenX, screenY, switchX, switchY, 135, 26)) {
        const eligible = this.getEligibleItems();
        if (eligible.length > 0) {
          const curIdx = eligible.findIndex((item) => item.id === this.selectedEquip?.id);
          this.selectedEquip = eligible[(curIdx + 1) % eligible.length];
          this.feedbackMessage = `Đang xem lỗ khảm: ${this.selectedEquip.name}`;
          this.feedbackColor = '#FEF08A';
        }
        return true;
      }

      const eq = this.selectedEquip;
      const socketBoxY = contentY + 45;

      for (let i = 0; i < eq.sockets.length; i++) {
        const sock = eq.sockets[i];
        const sx = px + 24 + 20 + i * 220;

        if (screenX >= sx && screenX <= sx + 205 && screenY >= socketBoxY && screenY <= socketBoxY + 115) {
          this.selectedSocketIndex = i;

          if (!sock.isOpen) {
            const dbx = sx + 12;
            const dby = socketBoxY + 74;
            if (screenX >= dbx && screenX <= dbx + 90 && screenY >= dby && screenY <= dby + 26) {
              const drilled = this.store.drillSocket(eq, i);
              if (drilled) {
                this.feedbackMessage = `Đục mở Lỗ ${i + 1} thành công!`;
                this.feedbackColor = '#4ADE80';
                this.sounds.playHammerStrike(true);
              } else {
                this.feedbackMessage = `Thiếu Mũi khoan Lv${sock.requiredDrillLevel} để mở lỗ này!`;
                this.feedbackColor = '#FCA5A5';
                this.sounds.playTimerBeep();
              }
              return true;
            }
          }

          if (sock.isOpen && sock.gem) {
            const rbx = sx + 12;
            const rby = socketBoxY + 78;
            if (screenX >= rbx && screenX <= rbx + 84 && screenY >= rby && screenY <= rby + 24) {
              this.store.removeGemFromSocket(eq, i);
              this.feedbackMessage = `Đã tháo ngọc khỏi Lỗ ${i + 1}!`;
              this.feedbackColor = '#7DD3FC';
              this.sounds.playGemProc();
              return true;
            }
          }
          return true;
        }
      }

      const gemListY = socketBoxY + 130;
      const gems = this.store.profile.inventoryGems;
      const totalGemPages = Math.max(1, Math.ceil(gems.length / GEMS_PER_PAGE));

      // Click nút phân trang kho ngọc
      const pgY = gemListY - 10;
      if (isPointInRect(screenX, screenY, px + 24 + contentW - 160, pgY, 30, 22)) {
        this.gemPage = Math.max(0, this.gemPage - 1);
        return true;
      }
      if (isPointInRect(screenX, screenY, px + 24 + contentW - 60, pgY, 30, 22)) {
        this.gemPage = Math.min(totalGemPages - 1, this.gemPage + 1);
        return true;
      }

      const cellSize = 44;
      const gap = 8;
      const pageGems = gems.slice(this.gemPage * GEMS_PER_PAGE, (this.gemPage + 1) * GEMS_PER_PAGE);

      for (let idx = 0; idx < pageGems.length; idx++) {
        const gx = px + 24 + 20 + (idx % 8) * (cellSize + gap);
        const gy = gemListY + 20 + Math.floor(idx / 8) * (cellSize + gap);

        if (screenX >= gx && screenX <= gx + cellSize && screenY >= gy && screenY <= gy + cellSize) {
          this.selectedGemToSocket = pageGems[idx];
          return true;
        }
      }

      if (this.selectedGemToSocket) {
        const btnX = px + 24 + 20;
        const btnY = gemListY + 145;
        if (screenX >= btnX && screenX <= btnX + 190 && screenY >= btnY && screenY <= btnY + 36) {
          const sock = eq.sockets[this.selectedSocketIndex];
          if (!sock || !sock.isOpen) {
            this.feedbackMessage = `Lỗ ${this.selectedSocketIndex + 1} chưa được mở khóa!`;
            this.feedbackColor = '#FCA5A5';
            this.sounds.playTimerBeep();
            return true;
          }
          if (sock.category !== this.selectedGemToSocket.category) {
            this.feedbackMessage = `Màu ngọc không khớp với Lỗ ${sock.category.toUpperCase()}!`;
            this.feedbackColor = '#FCA5A5';
            this.sounds.playTimerBeep();
            return true;
          }

          this.store.socketGem(eq, this.selectedSocketIndex, this.selectedGemToSocket);
          this.feedbackMessage = `Khảm thành công ${this.selectedGemToSocket.name} vào Lỗ ${this.selectedSocketIndex + 1}!`;
          this.feedbackColor = '#4ADE80';
          this.selectedGemToSocket = null;
          this.sounds.playGemProc();
          return true;
        }
      }
    }

    if (this.activeTab === 'synthesize') {
      const typeY = contentY + 42;
      const effects = ['damage', 'armor_pierce', 'lifesteal', 'damage_reduce', 'absorb', 'atk_stat'];

      for (let idx = 0; idx < effects.length; idx++) {
        const bx = px + 24 + 20 + idx * 135;
        if (screenX >= bx && screenX <= bx + 125 && screenY >= typeY && screenY <= typeY + 30) {
          this.selectedSynthEffectId = effects[idx];
          this.feedbackMessage = '';
          return true;
        }
      }

      const lvlY = typeY + 40;
      for (let lvl = 1; lvl <= 3; lvl++) {
        const lx = px + 24 + 200 + (lvl - 1) * 90;
        if (screenX >= lx && screenX <= lx + 80 && screenY >= lvlY && screenY <= lvlY + 26) {
          this.selectedSynthLevel = lvl;
          this.feedbackMessage = '';
          return true;
        }
      }

      const synthY = lvlY + 45;
      const btnX = px + 24 + 340;
      const btnY = synthY + 115;
      if (screenX >= btnX && screenX <= btnX + 180 && screenY >= btnY && screenY <= btnY + 42) {
        const res = this.store.synthesizeGems(this.selectedSynthEffectId, this.selectedSynthLevel);
        if (res.success && res.resultGem) {
          this.feedbackMessage = `Hợp thành thành công: ${res.resultGem.name}!`;
          this.feedbackColor = '#4ADE80';
          this.sounds.playHammerStrike(true);
        } else {
          this.feedbackMessage = 'Không đủ 3 viên ngọc cùng loại và cấp để hợp thành!';
          this.feedbackColor = '#FCA5A5';
          this.sounds.playTimerBeep();
        }
        return true;
      }
    }

    return true;
  }
}
