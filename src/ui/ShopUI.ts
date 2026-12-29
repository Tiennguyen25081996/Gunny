import { AuthClient } from '../network/AuthClient';
import { PlayerStore, SHOP_CATALOG, ShopOffer } from '../systems/PlayerStore';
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

/**
 * ShopUI.ts - Cửa Hàng Gunny PC Cổ Điển:
 * Cho phép dùng Vàng kiếm được từ chiến đấu để mua Đá Cường Hóa, Bùa May Mắn, Bùa Bảo Hộ, Mũi Khoan & Châu Báu.
 */
export class ShopUI {
  private purchasing = false;
  private store: PlayerStore;
  private assetManager: UIAssetManager;
  private sounds: SoundManager;
  public activeTab: 'all' | 'consumable' | 'gem' = 'all';
  public feedbackMessage: string = '';
  public feedbackColor: string = '#4ADE80';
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

  private showPurchase(success: boolean, message: string): void {
    this.feedbackMessage = message;
    this.feedbackColor = success ? '#4ADE80' : '#FCA5A5';
    if (success) this.sounds.playGemProc();
    else this.sounds.playTimerBeep();
  }

  private async purchase(offer: ShopOffer): Promise<void> {
    if (this.purchasing) return;
    if (!this.store.getSessionToken()) {
      const result = this.store.buyShopOffer(offer.id);
      this.showPurchase(result.success, result.message);
      return;
    }
    this.purchasing = true;
    this.feedbackMessage = 'Đang xác nhận giao dịch…';
    this.feedbackColor = '#FEF08A';
    const profile = this.store.profile;
    try {
      await AuthClient.resumeFarmSync();
      if (profile !== this.store.profile) return;
      const result = await AuthClient.buyShopOffer(offer.id);
      if (profile === this.store.profile) this.showPurchase(result.ok, result.message ?? 'Không thể mua vật phẩm.');
    } finally {
      this.purchasing = false;
    }
  }

  private getFilteredOffers(): ShopOffer[] {
    if (this.activeTab === 'all') return SHOP_CATALOG;
    return SHOP_CATALOG.filter((o) => o.category === this.activeTab);
  }

  public isPointInteractive(x: number, y: number): boolean {
    const pw = 900;
    const ph = 540;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;

    if (isPointInRect(x, y, px + pw - 42, py + 12, 30, 30)) return true;
    for (let i = 0; i < 3; i++) {
      if (isPointInRect(x, y, px + 24 + i * 140, py + 48, 130, 30)) return true;
    }

    const offers = this.getFilteredOffers();
    const cardW = 202;
    const cardH = 186;
    const gap = 14;
    const startX = px + 24;
    const startY = py + 94;

    for (let idx = 0; idx < offers.length; idx++) {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      const cx = startX + col * (cardW + gap);
      const cy = startY + row * (cardH + gap);
      if (isPointInRect(x, y, cx + 20, cy + 140, cardW - 40, 34)) return true;
    }
    return false;
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();

    ctx.fillStyle = 'rgba(12, 8, 4, 0.8)';
    ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

    const pw = 900;
    const ph = 540;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;

    drawBeveledPanel(ctx, px, py, pw, ph, { theme: 'wood', radius: 14, rivets: true, borderWidth: 7 });
    drawRibbonBanner(ctx, px + pw / 2, py - 14, 380, 42, 'CỬA HÀNG GUNNY', 'gold');

    const closeX = px + pw - 42;
    const closeY = py + 12;
    drawGlossyButton(ctx, closeX, closeY, 30, 30, {
      theme: 'red',
      iconKey: 'icon_close',
      assetManager: this.assetManager,
      hovered: this.isHover(closeX, closeY, 30, 30),
      radius: 8
    });

    // Tabs lọc danh mục
    const tabs: { id: 'all' | 'consumable' | 'gem'; label: string }[] = [
      { id: 'all', label: 'Tất Cả' },
      { id: 'consumable', label: 'Đá & Bùa Rèn' },
      { id: 'gem', label: 'Châu Báu' }
    ];

    tabs.forEach((t, idx) => {
      const tx = px + 24 + idx * 140;
      const ty = py + 48;
      const isAct = this.activeTab === t.id;
      const hovered = this.isHover(tx, ty, 130, 30);

      const g = ctx.createLinearGradient(tx, ty, tx, ty + 30);
      if (isAct) {
        g.addColorStop(0, '#FEF08A');
        g.addColorStop(0.5, '#F59E0B');
        g.addColorStop(1, '#B45309');
      } else {
        g.addColorStop(0, hovered ? '#6B3819' : '#4A2511');
        g.addColorStop(1, '#261207');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(tx, ty, 130, 30, [7, 7, 0, 0]);
      ctx.fill();
      ctx.strokeStyle = isAct ? '#FEF9C3' : '#78350F';
      ctx.lineWidth = isAct ? 2 : 1.3;
      ctx.stroke();

      drawOutlinedText(ctx, t.label, tx + 65, ty + 16, {
        font: `800 12.5px ${GUNNY_FONT}`,
        fill: isAct ? '#FFFFFF' : '#FDE68A',
        stroke: '#2B180A',
        lineWidth: 2.5,
        align: 'center',
        baseline: 'middle'
      });
    });

    // Vàng hiện có
    this.assetManager.drawIcon(ctx, 'gold_coin', px + pw - 190, py + 48, 24, 24);
    drawOutlinedText(ctx, `${this.store.profile.gold.toLocaleString()} Vàng`, px + pw - 160, py + 66, {
      font: `800 16px ${GUNNY_NUM_FONT}`,
      fill: '#FDE047',
      stroke: '#2B180A',
      lineWidth: 3
    });

    // Lưới thẻ vật phẩm
    const offers = this.getFilteredOffers();
    const cardW = 202;
    const cardH = 186;
    const gap = 14;
    const startX = px + 24;
    const startY = py + 94;

    offers.forEach((offer, idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      const cx = startX + col * (cardW + gap);
      const cy = startY + row * (cardH + gap);
      const canAfford = this.store.profile.gold >= offer.priceGold;
      const cardHover = this.isHover(cx, cy, cardW, cardH);

      drawBeveledPanel(ctx, cx, cy, cardW, cardH, {
        theme: cardHover ? 'parchment' : 'dark_wood',
        radius: 10,
        borderWidth: 4
      });

      // Khung icon vật phẩm
      ctx.fillStyle = '#1E0F07';
      ctx.beginPath();
      ctx.roundRect(cx + cardW / 2 - 28, cy + 16, 56, 56, 9);
      ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      ctx.stroke();
      this.assetManager.drawIcon(ctx, offer.icon, cx + cardW / 2 - 22, cy + 22, 44, 44);

      drawOutlinedText(ctx, offer.name, cx + cardW / 2, cy + 92, {
        font: `800 13px ${GUNNY_FONT}`,
        fill: cardHover ? '#7C2D12' : '#FEF08A',
        stroke: cardHover ? '#FFFBEB' : '#2B180A',
        lineWidth: 2.5,
        align: 'center'
      });

      // Giá vàng
      this.assetManager.drawIcon(ctx, 'gold_coin', cx + 44, cy + 106, 20, 20);
      drawOutlinedText(ctx, `${offer.priceGold.toLocaleString()} Vàng`, cx + 68, cy + 121, {
        font: `800 13.5px ${GUNNY_NUM_FONT}`,
        fill: canAfford ? '#FACC15' : '#F87171',
        stroke: '#2B180A',
        lineWidth: 2.5
      });

      // Nút MUA
      const btnX = cx + 20;
      const btnY = cy + 140;
      drawGlossyButton(ctx, btnX, btnY, cardW - 40, 34, {
        theme: canAfford ? 'green' : 'disabled',
        label: canAfford ? 'MUA NGAY' : 'THIẾU VÀNG',
        hovered: canAfford && this.isHover(btnX, btnY, cardW - 40, 34),
        fontSize: 13,
        radius: 7
      });
    });

    // Thông báo giao dịch dưới đáy
    if (this.feedbackMessage) {
      drawOutlinedText(ctx, this.feedbackMessage, px + pw / 2, py + ph - 22, {
        font: `800 14.5px ${GUNNY_FONT}`,
        fill: this.feedbackColor,
        stroke: '#2B180A',
        lineWidth: 3,
        align: 'center'
      });
    }

    // Hover Tooltip
    for (let idx = 0; idx < offers.length; idx++) {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      const cx = startX + col * (cardW + gap);
      const cy = startY + row * (cardH + gap);
      if (this.isHover(cx, cy, cardW, cardH)) {
        const off = offers[idx];
        drawTooltip(
          ctx,
          this.hoverX,
          this.hoverY,
          off.name,
          [off.description, `Giá: ${off.priceGold.toLocaleString()} Vàng`],
          VIEWPORT_WIDTH,
          VIEWPORT_HEIGHT
        );
        break;
      }
    }

    ctx.restore();
  }

  public handleClick(screenX: number, screenY: number): boolean {
    const pw = 900;
    const ph = 540;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;

    if (isPointInRect(screenX, screenY, px + pw - 42, py + 12, 30, 30)) {
      return false;
    }

    const tabs: ('all' | 'consumable' | 'gem')[] = ['all', 'consumable', 'gem'];
    for (let i = 0; i < tabs.length; i++) {
      if (isPointInRect(screenX, screenY, px + 24 + i * 140, py + 48, 130, 30)) {
        this.activeTab = tabs[i];
        this.feedbackMessage = '';
        return true;
      }
    }

    const offers = this.getFilteredOffers();
    const cardW = 202;
    const cardH = 186;
    const gap = 14;
    const startX = px + 24;
    const startY = py + 94;

    for (let idx = 0; idx < offers.length; idx++) {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      const cx = startX + col * (cardW + gap);
      const cy = startY + row * (cardH + gap);
      if (isPointInRect(screenX, screenY, cx + 20, cy + 140, cardW - 40, 34)) {
        void this.purchase(offers[idx]);
        return true;
      }
    }

    return true;
  }
}
