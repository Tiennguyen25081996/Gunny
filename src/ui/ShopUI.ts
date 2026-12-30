import { AuthClient } from '../network/AuthClient';
import { PlayerStore, SHOP_CATALOG, type ShopOffer } from '../systems/PlayerStore';
import { STARTER_EQUIPMENT, DROP_ONLY_EQUIPMENT } from '../data/equipmentData';
import { UIAssetManager } from './uiAssets';
import { SoundManager } from '../core/SoundManager';
import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT } from '../physics/constants';
import { GUNNY_FONT, isPointInRect, drawGlossyButton, drawTooltip } from './GunnyTheme';
import { STORES, type Storefront } from './ShoppingStreet';
import { getArt } from './SceneArt';

const equipment = new Map([...STARTER_EQUIPMENT, ...DROP_ONLY_EQUIPMENT].map(item => [item.id, item]));
const statLabels: Record<string, string> = {
  atk: 'Tấn công', def: 'Phòng thủ', arm: 'Hộ giáp', dmg: 'Sát thương',
  agi: 'Nhanh nhẹn', luk: 'May mắn', hp: 'Sinh lực'
};

function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number,
  fill: string | CanvasGradient, stroke: string, radius = 17) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, max = 730) {
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${size}px ${GUNNY_FONT}`;
  ctx.fillText(text, x, y, max);
}

export class ShopUI {
  private purchasing = false;
  private store: PlayerStore;
  private assetManager: UIAssetManager;
  private sounds: SoundManager;
  private shop: Storefront = STORES.find(s => s.id === 'supplies')!;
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

  public open(shop: Storefront): void {
    this.shop = shop;
    this.feedbackMessage = '';
    this.setHover(-1, -1);
  }

  private cards() {
    const offers = SHOP_CATALOG.filter(o => (o.department ?? 'supplies') === this.shop.id);
    const compact = this.shop.id === 'supplies';
    const cols = Math.min(4, offers.length);
    const w = compact ? 202 : 220;
    const h = compact ? 186 : 344;
    const gap = compact ? 14 : 17;
    const left = (VIEWPORT_WIDTH - cols * (w + gap) + gap) / 2;
    return offers.map((offer, i) => {
      const x = left + (i % cols) * (w + gap);
      const y = compact ? 174 + Math.floor(i / cols) * (h + gap) : 192;
      const buy: [number, number, number, number] = [x + 17, y + h - (compact ? 46 : 62), w - 34, compact ? 35 : 46];
      return { offer, x, y, w, h, buy, compact };
    });
  }

  public isPointInteractive(x: number, y: number): boolean {
    return isPointInRect(x, y, 992, 82, 54, 48) || this.cards().some(c => isPointInRect(x, y, ...c.buy));
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    const interior = getArt('town/store');
    ctx.fillStyle = '#281524';
    ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
    if (interior) ctx.drawImage(interior, 0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
    ctx.fillStyle = '#170e233d';
    ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
    const { color, dark, name } = this.shop;
    panel(ctx, 380, 32, 440, 76, '#1b1225ec', '#ffce77', 28);
    label(ctx, 'TIỆM ' + name.toUpperCase(), 600, 70, 33, '#ffe09f');
    panel(ctx, 488, 115, 224, 42, '#251428ed', color);
    this.assetManager.drawIcon(ctx, 'gold_coin', 509, 122, 27, 27);
    label(ctx, this.store.profile.gold.toLocaleString('vi-VN') + ' vàng', 616, 137, 20, '#ffe886', 140);
    drawGlossyButton(ctx, 992, 82, 54, 48, {
      theme: 'red', iconKey: 'icon_close', assetManager: this.assetManager,
      hovered: this.isHover(992, 82, 54, 48), radius: 14
    });

    let tooltip: ShopOffer | undefined;
    for (const { x, y, w, h, offer, buy, compact } of this.cards()) {
      const hover = this.isHover(x, y, w, h);
      const cx = x + w / 2;
      const canBuy = this.store.profile.gold >= offer.priceGold && !this.purchasing;
      const top = ctx.createLinearGradient(x, y, x, y + h);
      top.addColorStop(0, dark);
      top.addColorStop(0.55, '#251939');
      top.addColorStop(1, '#160f25');
      ctx.save();
      ctx.shadowColor = '#16091dc0';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 6;
      panel(ctx, x, y, w, h, top, hover ? '#fff2ad' : color);
      ctx.restore();
      const iconSize = compact ? 60 : 104;
      const iconY = y + (compact ? 9 : 19);
      const glow = ctx.createRadialGradient(cx, iconY + iconSize / 2, 1, cx, iconY + iconSize / 2, iconSize * 0.8);
      glow.addColorStop(0, '#fff5cda6');
      glow.addColorStop(1, '#fff5cd00');
      ctx.fillStyle = glow;
      ctx.fillRect(x, y, w, iconSize * 1.45);
      this.assetManager.drawIcon(ctx, offer.icon, cx - iconSize / 2, iconY, iconSize, iconSize);
      label(ctx, offer.name, cx, y + (compact ? 85 : 150), compact ? 17 : 20, '#fff3cb', w - 20);
      const template = offer.equipmentId && equipment.get(offer.equipmentId);
      if (template) {
        label(ctx, 'Cường hóa +' + offer.level, cx, y + 180, 16, color);
        const stats = Object.entries(template.baseStats).map(([key, value]) => statLabels[key] + ' +' + value);
        for (let i = 0; i < stats.length; i += 2) {
          label(ctx, stats.slice(i, i + 2).join('  •  '), cx, y + 207 + i * 11, 14, '#efeaff', w - 22);
        }
      } else if (hover && !this.isHover(...buy)) {
        tooltip = offer;
      }
      const priceY = buy[1] - 22;
      this.assetManager.drawIcon(ctx, 'gold_coin', cx - 64, priceY - 12, 23, 23);
      label(ctx, offer.priceGold.toLocaleString('vi-VN') + ' vàng', cx + 14, priceY, 18, canBuy ? '#ffe47c' : '#ffafa4');
      drawGlossyButton(ctx, ...buy, {
        label: this.purchasing ? 'Đang mua…' : canBuy ? 'Mua' : 'Thiếu vàng',
        theme: canBuy ? 'gold' : 'slate', fontSize: compact ? 16 : 19,
        hovered: this.isHover(...buy), radius: 12
      });
    }
    panel(ctx, 220, 595, 760, 60, '#21132ced', '#ecad61');
    label(ctx, this.feedbackMessage || 'Vật phẩm đã mua được chuyển vào Túi đồ   •   Esc để ra phố', 600, 625, 19,
      this.feedbackMessage ? this.feedbackColor : '#fff2cc');
    if (tooltip) drawTooltip(ctx, this.hoverX, this.hoverY, tooltip.name, [tooltip.description], VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
    ctx.restore();
  }

  public handleClick(x: number, y: number): boolean {
    if (isPointInRect(x, y, 992, 82, 54, 48)) return false;
    const card = this.cards().find(c => isPointInRect(x, y, ...c.buy));
    if (card && this.store.profile.gold >= card.offer.priceGold) void this.purchase(card.offer);
    return true;
  }
}
