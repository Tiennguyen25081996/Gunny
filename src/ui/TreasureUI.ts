import { PlayerStore, TreasureDropResult } from '../systems/PlayerStore';
import { DROP_ONLY_EQUIPMENT } from '../data/equipmentData';
import { UIAssetManager } from './uiAssets';
import { SoundManager } from '../core/SoundManager';
import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT } from '../physics/constants';
import {
  GUNNY_FONT,
  isPointInRect,
  drawBeveledPanel,
  drawRibbonBanner,
  drawGlossyButton,
  drawOutlinedText,
  drawTooltip
} from './GunnyTheme';

/**
 * TreasureUI.ts - Khu Săn Kho Báu & Quà Điểm Danh (Kiếm đồ Hiếm không cần mua Shop):
 * - Nhận Quà Điểm Danh miễn phí mỗi ngày (+2 Chìa khóa, +2 Đá, +1,000 Vàng).
 * - Dùng Chìa Khóa Kho Báu (kiếm qua trận thắng & Phó Bản Boss) để mở Rương x1 / x5.
 * - Hiển thị bảng Bảo Vật Độc Quyền từ Boss & Kho Báu kèm tooltip chỉ số.
 */
export class TreasureUI {
  private store: PlayerStore;
  private assetManager: UIAssetManager;
  private sounds: SoundManager;

  public lastDrops: TreasureDropResult[] = [];
  public feedbackText: string = '';
  public feedbackColor: string = '#4ADE80';
  private chestFlashAt: number = 0;
  public hoverX: number = -1;
  public hoverY: number = -1;

  constructor(sounds: SoundManager) {
    this.store = PlayerStore.getInstance();
    this.assetManager = UIAssetManager.getInstance();
    this.sounds = sounds;
  }

  public setHover(x: number, y: number): void {
    this.hoverX = x;
    this.hoverY = y;
  }

  private isHover(x: number, y: number, w: number, h: number): boolean {
    return isPointInRect(this.hoverX, this.hoverY, x, y, w, h);
  }

  public isPointInteractive(x: number, y: number): boolean {
    const pw = 920;
    const ph = 550;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;
    if (isPointInRect(x, y, px + pw - 42, py + 12, 30, 30)) return true;
    return isPointInRect(x, y, px + 24, py + 52, 370, ph - 82);
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 6, 3, 0.82)';
    ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

    const pw = 920;
    const ph = 550;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;

    drawBeveledPanel(ctx, px, py, pw, ph, { theme: 'wood', radius: 14, rivets: true, borderWidth: 7 });
    drawRibbonBanner(ctx, px + pw / 2, py - 14, 420, 42, 'KHO BÁU VUA GÀ • SĂN ĐỒ HIẾM', 'gold');

    const closeX = px + pw - 42;
    const closeY = py + 12;
    drawGlossyButton(ctx, closeX, closeY, 30, 30, {
      theme: 'red',
      iconKey: 'icon_close',
      assetManager: this.assetManager,
      hovered: this.isHover(closeX, closeY, 30, 30),
      radius: 8
    });

    // CỘT TRÁI: Rương Kho Báu & Nút Mở + Điểm Danh
    const lx = px + 24;
    const ly = py + 52;
    const lw = 370;
    const lh = ph - 82;
    drawBeveledPanel(ctx, lx, ly, lw, lh, { theme: 'forge', radius: 10, borderWidth: 4 });

    const keyCount = this.store.getTreasureKeyCount();
    const canClaimDaily = this.store.canClaimDailyGift();

    // Số Chìa Khóa hiện có
    this.assetManager.drawIcon(ctx, 'treasure_key', lx + 20, ly + 18, 28, 28);
    drawOutlinedText(ctx, `Chìa Khóa Kho Báu: ${keyCount}`, lx + 56, ly + 38, {
      font: `800 15px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 2.5
    });

    // Hiệu ứng rương phát sáng
    const cx = lx + lw / 2;
    const cy = ly + 150;
    const flashAge = Date.now() - this.chestFlashAt;
    const pulse = (Math.sin(Date.now() / 240) + 1) / 2;
    const glowR = flashAge < 550 ? 96 : 74 + pulse * 10;
    const gGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, glowR);
    gGrad.addColorStop(0, flashAge < 550 ? 'rgba(254, 240, 138, 0.9)' : `rgba(250, 204, 21, ${0.42 + pulse * 0.2})`);
    gGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
    ctx.fill();

    const shakeX = flashAge < 350 ? Math.sin(Date.now() / 30) * 5 : 0;
    if (flashAge < 1100 && !this.store.getSettings().reducedMotion) {
      const p = flashAge / 1100;
      const spin = Date.now() / 1600;
      ctx.save();
      for (let r = 0; r < 10; r++) {
        const a = spin + (r * Math.PI * 2) / 10;
        const rayLen = 115;
        ctx.fillStyle = `rgba(254, 240, 138, ${0.32 * (1 - p)})`;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a - 0.1) * rayLen, cy + Math.sin(a - 0.1) * rayLen);
        ctx.lineTo(cx + Math.cos(a + 0.1) * rayLen, cy + Math.sin(a + 0.1) * rayLen);
        ctx.closePath();
        ctx.fill();
      }
      for (let s = 0; s < 16; s++) {
        const ang = (s / 16) * Math.PI * 2 + p * 0.9;
        const dist = 30 + p * 85;
        ctx.globalAlpha = Math.max(0, 1 - p);
        ctx.fillStyle = s % 2 === 0 ? '#FACC15' : '#4ADE80';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, 3.2 * (1 - p * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    this.assetManager.drawIcon(ctx, 'treasure_chest', cx - 64 + shakeX, cy - 64, 128, 128);

    // 3 nút: Điểm Danh Miễn Phí, Mở x1, Mở x5
    drawGlossyButton(ctx, lx + 24, ly + 236, lw - 48, 42, {
      theme: canClaimDaily ? 'green' : 'disabled',
      label: canClaimDaily ? 'NHẬN QUÀ NGÀY MIỄN PHÍ (+2 CHÌA)' : 'ĐÃ NHẬN QUÀ NGÀY HÔM NAY',
      hovered: canClaimDaily && this.isHover(lx + 24, ly + 236, lw - 48, 42),
      fontSize: 12.5,
      radius: 8
    });

    drawGlossyButton(ctx, lx + 24, ly + 288, 156, 44, {
      theme: keyCount >= 1 ? 'orange' : 'disabled',
      label: 'MỞ RƯƠNG x1',
      hovered: keyCount >= 1 && this.isHover(lx + 24, ly + 288, 156, 44),
      fontSize: 13.5,
      radius: 8
    });

    drawGlossyButton(ctx, lx + 190, ly + 288, 156, 44, {
      theme: keyCount >= 5 ? 'gold' : 'disabled',
      label: 'MỞ RƯƠNG x5',
      hovered: keyCount >= 5 && this.isHover(lx + 190, ly + 288, 156, 44),
      fontSize: 13.5,
      radius: 8
    });

    // Nguồn kiếm đồ không cần nạp/mua
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.roundRect(lx + 20, ly + 346, lw - 40, 108, 8);
    ctx.fill();
    ctx.font = `700 11.5px ${GUNNY_FONT}`;
    ctx.fillStyle = '#FDE68A';
    ctx.textAlign = 'left';
    ctx.fillText('CÁCH KIẾM ĐỒ KHÔNG CẦN MUA SHOP:', lx + 30, ly + 368);
    ctx.fillStyle = '#FEF3C7';
    ctx.fillText('• Thắng trận: +1 Chìa + 30% rớt thẳng Đồ Hiếm', lx + 30, ly + 388);
    ctx.fillText('• Thắng Phó Bản Boss: +2 Chìa + 65% rớt Đồ Hiếm', lx + 30, ly + 408);
    ctx.fillText('• Nhiệm Vụ Ngày & Điểm Danh: nhận Vàng + Chìa', lx + 30, ly + 428);
    ctx.fillText('• Phân rã đồ thừa ở Túi Đồ -> Đá Cường Hóa + Vàng', lx + 30, ly + 446);

    // CỘT PHẢI: Kết quả vừa mở & Bảng Bảo Vật Độc Quyền
    const rx = lx + lw + 16;
    const rw = pw - 48 - lw - 16;

    drawBeveledPanel(ctx, rx, ly, rw, 178, { theme: 'dark_wood', radius: 10, borderWidth: 4 });
    drawOutlinedText(ctx, 'CHIẾN LỢI PHẨM VỪA MỞ ĐƯỢC', rx + rw / 2, ly + 24, {
      font: `800 13.5px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 2.5,
      align: 'center'
    });

    if (this.lastDrops.length === 0) {
      ctx.font = `700 12.5px ${GUNNY_FONT}`;
      ctx.fillStyle = '#CBD5E1';
      ctx.textAlign = 'center';
      ctx.fillText('Hãy bấm "MỞ RƯƠNG" bên trái để thử vận may săn bảo vật!', rx + rw / 2, ly + 102);
    } else {
      const cardW = 86;
      const gap = 8;
      const startX = rx + (rw - (this.lastDrops.length * cardW + (this.lastDrops.length - 1) * gap)) / 2;
      this.lastDrops.forEach((drop, idx) => {
        const dx = startX + idx * (cardW + gap);
        const dy = ly + 44;
        ctx.fillStyle = '#1E1008';
        ctx.beginPath();
        ctx.roundRect(dx, dy, cardW, 114, 8);
        ctx.fill();
        ctx.strokeStyle = drop.qualityColor;
        ctx.lineWidth = 2;
        ctx.stroke();

        this.assetManager.drawIcon(ctx, drop.icon, dx + 19, dy + 12, 48, 48);
        ctx.font = `700 10px ${GUNNY_FONT}`;
        ctx.fillStyle = drop.qualityColor;
        ctx.textAlign = 'center';
        const shortName = drop.name.length > 14 ? `${drop.name.slice(0, 12)}..` : drop.name;
        ctx.fillText(shortName, dx + cardW / 2, dy + 82);
        ctx.fillStyle = '#FEF3C7';
        ctx.fillText(drop.kind === 'equipment' ? 'TRANG BỊ' : drop.kind === 'gem' ? 'CHÂU BÁU' : 'NGUYÊN LIỆU', dx + cardW / 2, dy + 99);
      });
    }

    // Bảng danh sách đồ độc quyền rơi từ Rương & Boss
    const poolY = ly + 190;
    const poolH = lh - 190;
    drawBeveledPanel(ctx, rx, poolY, rw, poolH, { theme: 'parchment', radius: 10, borderWidth: 4 });
    drawOutlinedText(ctx, 'BẢO VẬT ĐỘC QUYỀN (CHỈ RƠI TỪ BOSS & RƯƠNG — KHÔNG BÁN SHOP)', rx + rw / 2, poolY + 22, {
      font: `800 12px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#7C2D12',
      lineWidth: 2.8,
      align: 'center'
    });

    let hoveredDrop: (typeof DROP_ONLY_EQUIPMENT)[number] | null = null;
    DROP_ONLY_EQUIPMENT.forEach((eq, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const bx = rx + 16 + col * 234;
      const by = poolY + 38 + row * 74;
      const hovered = this.isHover(bx, by, 224, 66);
      if (hovered) hoveredDrop = eq;

      ctx.fillStyle = hovered ? '#FDE68A' : '#FEF3C7';
      ctx.beginPath();
      ctx.roundRect(bx, by, 224, 66, 8);
      ctx.fill();
      ctx.strokeStyle = eq.quality === 'legendary' ? '#F59E0B' : '#A855F7';
      ctx.lineWidth = hovered ? 2.4 : 1.6;
      ctx.stroke();

      let iconKey = `equip_${eq.slot}`;
      if (eq.slot === 'weapon') iconKey = `weapon_${eq.weaponId ?? 'bazooka'}`;
      else if (eq.slot === 'ring2') iconKey = 'equip_ring';
      else if (eq.slot === 'bracelet2') iconKey = 'equip_bracelet';
      this.assetManager.drawIcon(ctx, iconKey, bx + 8, by + 11, 44, 44);

      ctx.font = `800 11.5px ${GUNNY_FONT}`;
      ctx.fillStyle = eq.quality === 'legendary' ? '#B45309' : '#6B21A8';
      ctx.textAlign = 'left';
      ctx.fillText(eq.name, bx + 58, by + 25);

      ctx.font = `700 10.5px ${GUNNY_FONT}`;
      ctx.fillStyle = '#451A03';
      ctx.fillText(`+${eq.enhanceLevel} • ${eq.quality === 'legendary' ? 'HUYỀN THOẠI' : 'SỬ THI'}`, bx + 58, by + 44);
    });

    if (this.feedbackText) {
      drawOutlinedText(ctx, this.feedbackText, px + pw / 2, py + ph - 14, {
        font: `800 13px ${GUNNY_FONT}`,
        fill: this.feedbackColor,
        stroke: '#2B180A',
        lineWidth: 2.5,
        align: 'center'
      });
    }

    if (hoveredDrop) {
      const d = hoveredDrop as (typeof DROP_ONLY_EQUIPMENT)[number];
      const st = d.baseStats;
      const parts: string[] = [];
      if (st.dmg) parts.push(`DMG +${st.dmg}`);
      if (st.arm) parts.push(`ARM +${st.arm}`);
      if (st.hp) parts.push(`HP +${st.hp}`);
      if (st.atk) parts.push(`ATK +${st.atk}`);
      if (st.def) parts.push(`DEF +${st.def}`);
      if (st.agi) parts.push(`AGI +${st.agi}`);
      if (st.luk) parts.push(`LUK +${st.luk}`);
      drawTooltip(ctx, this.hoverX, this.hoverY, d.name, [d.description, parts.join(' | ')], VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
    }

    ctx.restore();
  }

  public handleClick(screenX: number, screenY: number): boolean {
    const pw = 920;
    const ph = 550;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;

    if (isPointInRect(screenX, screenY, px + pw - 42, py + 12, 30, 30)) {
      return false;
    }

    const lx = px + 24;
    const ly = py + 52;
    const lw = 370;

    if (isPointInRect(screenX, screenY, lx + 24, ly + 236, lw - 48, 42)) {
      const res = this.store.claimDailyGift();
      this.feedbackText = res.message;
      this.feedbackColor = res.success ? '#4ADE80' : '#FCA5A5';
      if (res.success) this.sounds.playGemProc();
      else this.sounds.playTimerBeep();
      return true;
    }

    if (isPointInRect(screenX, screenY, lx + 24, ly + 288, 156, 44)) {
      const res = this.store.openTreasureChest(1);
      this.feedbackText = res.message;
      this.feedbackColor = res.success ? '#FACC15' : '#FCA5A5';
      if (res.success) {
        this.lastDrops = res.rewards;
        this.chestFlashAt = Date.now();
        this.sounds.playGemProc();
      } else {
        this.sounds.playTimerBeep();
      }
      return true;
    }

    if (isPointInRect(screenX, screenY, lx + 190, ly + 288, 156, 44)) {
      const res = this.store.openTreasureChest(5);
      this.feedbackText = res.message;
      this.feedbackColor = res.success ? '#FACC15' : '#FCA5A5';
      if (res.success) {
        this.lastDrops = res.rewards;
        this.chestFlashAt = Date.now();
        this.sounds.playGemProc();
      } else {
        this.sounds.playTimerBeep();
      }
      return true;
    }

    return true;
  }
}
