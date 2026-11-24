import { PlayerStore } from '../systems/PlayerStore';
import { EquipmentItem, GemItem, ConsumableItem, EquipSlot } from '../types/game';
import { UIAssetManager } from './uiAssets';
import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT } from '../physics/constants';

/**
 * InventoryUI.ts - Popup Túi Đồ 2 Cột chuẩn Gunny Cổ Điển (Mục 4.2):
 * - Cột Trái: Nhân vật Chibi Live Preview + Lực Chiến + 8 Ô Trang Bị + Bảng 7 Chỉ Số.
 * - Cột Phải: Kho đồ 7x7 (49 ô) chia 3 Tab: Trang Bị | Châu Báu | Đạo Cụ.
 * - Tương tác click để xem chi tiết, mặc / tháo trang bị nhanh.
 */
export class InventoryUI {
  private store: PlayerStore;
  private assetManager: UIAssetManager;
  public activeTab: 'equip' | 'gems' | 'consumables' = 'equip';
  public selectedItem: EquipmentItem | GemItem | ConsumableItem | null = null;
  public selectedSlot: EquipSlot | null = null;
  private lastClickTime: number = 0;

  constructor() {
    this.store = PlayerStore.getInstance();
    this.assetManager = UIAssetManager.getInstance();
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();

    // Lớp phủ mờ nền
    ctx.fillStyle = 'rgba(10, 15, 26, 0.85)';
    ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

    // Kích thước Popup Túi đồ: 960 x 580 px
    const pw = 960;
    const ph = 580;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;

    // Viền đậm #2B180A
    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(px - 4, py - 4, pw + 8, ph + 8, 14);
    ctx.fill();

    // Khung kim loại vàng đồng beveled
    const goldGrad = ctx.createLinearGradient(px, py, px, py + ph);
    goldGrad.addColorStop(0, '#FEF08A');
    goldGrad.addColorStop(0.2, '#EAB308');
    goldGrad.addColorStop(0.6, '#B45309');
    goldGrad.addColorStop(1, '#78350F');
    ctx.fillStyle = goldGrad;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 12);
    ctx.fill();

    // Lòng Popup nền giấy da cổ ấm áp Gunny
    const innerW = pw - 12;
    const innerH = ph - 12;
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(px + 6, py + 6, innerW, innerH, 10);
    ctx.fill();

    // Tiêu đề Popup
    ctx.font = 'bold 22px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 4;
    ctx.strokeText('🎒 TÚI ĐỒ TRANG BỊ & CHÂU BÁU', px + 24, py + 36);
    ctx.fillStyle = '#FACC15';
    ctx.fillText('🎒 TÚI ĐỒ TRANG BỊ & CHÂU BÁU', px + 24, py + 36);

    // Nút đóng (X) góc trên phải
    const closeX = px + pw - 42;
    const closeY = py + 14;
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.roundRect(closeX, closeY, 28, 28, 6);
    ctx.fill();
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = 'bold 16px Impact, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText('✕', closeX + 14, closeY + 20);

    // VẼ 2 CỘT CHÍNH
    this.renderLeftColumn(ctx, px + 20, py + 52);
    this.renderRightColumn(ctx, px + 440, py + 52);

    ctx.restore();
  }

  /**
   * CỘT TRÁI:
   * - Nhân vật Live Preview + Lực Chiến (CP)
   * - 8 Ô trang bị bao quanh
   * - Bảng 7 chỉ số RPG
   */
  private renderLeftColumn(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const stats = this.store.calculateStats();
    const prof = this.store.profile;

    // 1. Khung xem nhân vật Chibi
    const boxW = 390;
    const boxH = 260;

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(x, y, boxW, boxH, 8);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // LỰC CHIẾN (CP) TO RÕ NỔI BẬT CHUẨN FLASH
    ctx.font = 'bold 24px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 4;
    ctx.strokeText(`⚡ LỰC CHIẾN: ${stats.cp.toLocaleString()} ⚡`, x + boxW / 2, y + 32);
    ctx.fillStyle = '#FDE047';
    ctx.fillText(`⚡ LỰC CHIẾN: ${stats.cp.toLocaleString()} ⚡`, x + boxW / 2, y + 32);

    // Tên và Level
    ctx.font = 'bold 13px sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(`${prof.name} (Lv.${prof.level})`, x + boxW / 2, y + 52);

    // Vẽ Chibi Avatar trung tâm kèm VÒNG SÁNG CƯỜNG HÓA
    const charX = x + boxW / 2;
    const charY = y + 145;
    this.renderChibiPreview(ctx, charX, charY, prof.equipped.weapon?.enhanceLevel ?? 0);

    // 2. TÁM Ô TRANG BỊ BAO QUANH NHÂN VẬT
    const slots: { slot: EquipSlot; name: string; sx: number; sy: number }[] = [
      { slot: 'hat', name: 'Nón', sx: x + 16, sy: y + 60 },
      { slot: 'cloth', name: 'Áo', sx: x + 16, sy: y + 120 },
      { slot: 'wing', name: 'Cánh', sx: x + 16, sy: y + 180 },
      { slot: 'ring1', name: 'Nhẫn 1', sx: x + 76, sy: y + 195 },
      { slot: 'weapon', name: 'Vũ khí', sx: x + boxW - 66, sy: y + 60 },
      { slot: 'bracelet1', name: 'Vòng 1', sx: x + boxW - 66, sy: y + 120 },
      { slot: 'bracelet2', name: 'Vòng 2', sx: x + boxW - 66, sy: y + 180 },
      { slot: 'ring2', name: 'Nhẫn 2', sx: x + boxW - 126, sy: y + 195 }
    ];

    for (const s of slots) {
      const eq = prof.equipped[s.slot];
      const isSel = this.selectedSlot === s.slot;

      ctx.fillStyle = isSel ? 'rgba(56, 189, 248, 0.3)' : '#1E293B';
      ctx.beginPath();
      ctx.roundRect(s.sx, s.sy, 48, 48, 6);
      ctx.fill();

      // Hào quang phẩm chất quanh ô trang bị
      if (eq) {
        const qColor = this.getQualityColor(eq.quality);
        ctx.strokeStyle = isSel ? '#38BDF8' : qColor;
        ctx.lineWidth = isSel ? 2.5 : 1.5;
        ctx.stroke();

        if (eq.quality === 'legendary') {
          // Hào quang vàng cam nhấp nháy cho đồ Hoàng Kim
          const pulse = (Math.sin(Date.now() / 300) + 1) / 2;
          ctx.strokeStyle = `rgba(245, 158, 11, ${0.3 + 0.4 * pulse})`;
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = isSel ? '#38BDF8' : '#475569';
        ctx.lineWidth = isSel ? 2 : 1;
        ctx.stroke();
      }

      if (eq) {
        if (s.slot === 'weapon' && eq.weaponId) {
          // Vẽ icon Vũ khí SVG bóng kính
          this.assetManager.drawIcon(ctx, `weapon_${eq.weaponId}`, s.sx + 4, s.sy + 4, 40, 40);
        } else {
          // Vẽ tên trang bị viết tắt
          ctx.font = 'bold 11px sans-serif';
          ctx.fillStyle = this.getQualityColor(eq.quality);
          ctx.textAlign = 'center';
          ctx.fillText(s.name, s.sx + 24, s.sy + 26);
        }

        // Cấp cường hóa +X góc trên phải viền đen sắc nét
        if (eq.enhanceLevel > 0) {
          ctx.font = 'bold 12px Impact, "Arial Black", sans-serif';
          ctx.textAlign = 'right';
          ctx.strokeStyle = '#2B180A';
          ctx.lineWidth = 2.5;
          ctx.strokeText(`+${eq.enhanceLevel}`, s.sx + 46, s.sy + 13);
          ctx.fillStyle = '#FACC15';
          ctx.fillText(`+${eq.enhanceLevel}`, s.sx + 46, s.sy + 13);
        }
      } else {
        ctx.font = '10px sans-serif';
        ctx.fillStyle = '#64748B';
        ctx.textAlign = 'center';
        ctx.fillText(s.name, s.sx + 24, s.sy + 28);
      }
    }

    // 3. BẢNG 7 CHỈ SỐ RPG CHUẨN GUNNY (Mục 4.1)
    const statBoxY = y + boxH + 12;
    const statBoxH = 220;

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(x, statBoxY, boxW, statBoxH, 8);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = 'bold 13px Impact, sans-serif';
    ctx.fillStyle = '#FACC15';
    ctx.textAlign = 'left';
    ctx.fillText('📊 THUỘC TÍNH NHÂN VẬT (7 CHỈ SỐ RPG)', x + 16, statBoxY + 22);

    const statRows = [
      { key: 'icon_sword', label: 'Tấn Công (ATK):', val: stats.atk, color: '#EF4444' },
      { key: 'icon_shield', label: 'Phòng Thủ (DEF):', val: stats.def, color: '#38BDF8' },
      { key: 'icon_boot', label: 'Nhanh Nhẹn (AGI):', val: stats.agi, color: '#4ADE80' },
      { key: 'icon_clover', label: 'May Mắn (LUK):', val: stats.luk, color: '#FACC15' },
      { key: 'icon_fire_dmg', label: 'Sát Thương (DMG):', val: stats.dmg, color: '#F97316' },
      { key: 'icon_armor', label: 'Hộ Giáp (ARM):', val: stats.arm, color: '#A855F7' },
      { key: 'icon_heart', label: 'Máu Tối Đa (HP):', val: stats.hp, color: '#22C55E' }
    ];

    statRows.forEach((r, idx) => {
      const sy = statBoxY + 46 + idx * 24;

      // Nền sọc xen kẽ nhẹ
      if (idx % 2 === 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
        ctx.fillRect(x + 10, sy - 14, boxW - 20, 22);
      }

      // Vẽ Icon SVG chỉ số RPG
      this.assetManager.drawIcon(ctx, r.key, x + 14, sy - 13, 18, 18);

      ctx.font = '12px sans-serif';
      ctx.fillStyle = '#CBD5E1';
      ctx.textAlign = 'left';
      ctx.fillText(r.label, x + 38, sy);

      ctx.font = 'bold 13px Impact, sans-serif';
      ctx.fillStyle = r.color;
      ctx.textAlign = 'right';
      ctx.fillText(r.val.toLocaleString(), x + boxW - 20, sy);
    });
  }

  /**
   * CỘT PHẢI:
   * - 3 Tab: Trang Bị | Châu Báu | Đạo Cụ
   * - Lưới 7x7 (49 ô)
   * - Vàng hiện có & Tooltip chi tiết
   */
  private renderRightColumn(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const prof = this.store.profile;
    const colW = 480;

    // 1. THANH CHUYỂN TAB (3 Tab)
    const tabs: { id: 'equip' | 'gems' | 'consumables'; label: string }[] = [
      { id: 'equip', label: 'Trang Bị' },
      { id: 'gems', label: 'Châu Báu (Ngọc)' },
      { id: 'consumables', label: 'Đạo Cụ Rèn' }
    ];

    tabs.forEach((t, idx) => {
      const tx = x + idx * 115;
      const isAct = this.activeTab === t.id;

      ctx.fillStyle = isAct ? '#38BDF8' : '#1E293B';
      ctx.beginPath();
      ctx.roundRect(tx, y, 110, 32, [6, 6, 0, 0]);
      ctx.fill();
      ctx.strokeStyle = isAct ? '#E0F2FE' : '#475569';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.font = 'bold 12px sans-serif';
      ctx.fillStyle = isAct ? '#0F172A' : '#CBD5E1';
      ctx.textAlign = 'center';
      ctx.fillText(t.label, tx + 55, y + 21);
    });

    // VÀNG HIỆN CÓ GÓC PHẢI
    this.assetManager.drawIcon(ctx, 'gold_coin', x + colW - 130, y + 4, 24, 24);
    ctx.font = 'bold 15px Impact, sans-serif';
    ctx.fillStyle = '#FDE047';
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 3;
    ctx.strokeText(`${prof.gold.toLocaleString()} Vàng`, x + colW - 100, y + 22);
    ctx.fillText(`${prof.gold.toLocaleString()} Vàng`, x + colW - 100, y + 22);

    // 2. KHUNG KHO ĐỒ LƯỚI 7x7 (49 Ô)
    const gridY = y + 36;
    const gridH = 340;
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(x, gridY, colW, gridH, 8);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const cellSize = 42;
    const gap = 5;
    const gridStartX = x + 16;
    const gridStartY = gridY + 16;

    // Lấy danh sách item tương ứng tab
    let itemsToRender: (EquipmentItem | GemItem | ConsumableItem)[] = [];
    if (this.activeTab === 'equip') itemsToRender = prof.inventoryEquipment;
    else if (this.activeTab === 'gems') itemsToRender = prof.inventoryGems;
    else itemsToRender = prof.inventoryConsumables;

    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 7; col++) {
        const slotIdx = row * 7 + col;
        const cx = gridStartX + col * (cellSize + gap);
        const cy = gridStartY + row * (cellSize + gap);
        const item = itemsToRender[slotIdx];

        // Ô rỗng
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.roundRect(cx, cy, cellSize, cellSize, 5);
        ctx.fill();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1;
        ctx.stroke();

        if (item) {
          const isSelected = this.selectedItem && 'id' in item && item.id === (this.selectedItem as any).id;
          if (isSelected) {
            ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
            ctx.fill();
            ctx.strokeStyle = '#38BDF8';
            ctx.lineWidth = 2;
            ctx.stroke();
          }

          if ('category' in item) {
            // Là Ngọc: vẽ icon theo category (atk, def, stat)
            this.assetManager.drawIcon(ctx, `gem_${item.category}`, cx + 4, cy + 4, cellSize - 8, cellSize - 8);
            // Cấp ngọc
            ctx.font = 'bold 10px Impact, sans-serif';
            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'right';
            ctx.strokeStyle = '#2B180A';
            ctx.lineWidth = 2;
            ctx.strokeText(`Lv${item.level}`, cx + cellSize - 2, cy + cellSize - 2);
            ctx.fillText(`Lv${item.level}`, cx + cellSize - 2, cy + cellSize - 2);
          } else if ('enhanceLevel' in item) {
            // Là Trang bị: vẽ tên viết tắt & viền phẩm chất
            ctx.strokeStyle = this.getQualityColor(item.quality);
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.font = 'bold 9px sans-serif';
            ctx.fillStyle = this.getQualityColor(item.quality);
            ctx.textAlign = 'center';
            ctx.fillText(item.name.substring(0, 4), cx + cellSize / 2, cy + 24);

            if (item.enhanceLevel > 0) {
              ctx.font = 'bold 10px Impact, sans-serif';
              ctx.fillStyle = '#FACC15';
              ctx.textAlign = 'right';
              ctx.fillText(`+${item.enhanceLevel}`, cx + cellSize - 2, cy + 10);
            }
          } else if ('count' in item) {
            // Đạo cụ rèn: vẽ icon
            this.assetManager.drawIcon(ctx, item.type, cx + 4, cy + 4, cellSize - 8, cellSize - 8);
            // Số lượng
            ctx.font = 'bold 10px Impact, sans-serif';
            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'right';
            ctx.strokeStyle = '#2B180A';
            ctx.lineWidth = 2;
            ctx.strokeText(`x${item.count}`, cx + cellSize - 2, cy + cellSize - 2);
            ctx.fillText(`x${item.count}`, cx + cellSize - 2, cy + cellSize - 2);
          }
        }
      }
    }

    // 3. KHUNG CHI TIẾT ITEM & NÚT THAO TÁC BÊN DƯỚI
    const detailY = gridY + gridH + 12;
    const detailH = 120;
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(x, detailY, colW, detailH, 8);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (this.selectedItem) {
      const it = this.selectedItem;
      ctx.font = 'bold 14px Impact, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FACC15';
      ctx.fillText(it.name, x + 16, detailY + 26);

      ctx.font = '12px sans-serif';
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(it.description, x + 16, detailY + 50);

      // Nếu là trang bị trong kho: có nút "MẶC"
      if ('enhanceLevel' in it && !this.selectedSlot) {
        const btnW = 110;
        const btnH = 34;
        const bx = x + colW - btnW - 16;
        const by = detailY + 40;

        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.roundRect(bx, by, btnW, btnH, 6);
        ctx.fill();
        ctx.strokeStyle = '#2B180A';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.font = 'bold 13px Impact, sans-serif';
        ctx.fillStyle = '#0F172A';
        ctx.textAlign = 'center';
        ctx.fillText('MẶC ĐỒ', bx + btnW / 2, by + 22);
      } else if (this.selectedSlot) {
        // Nếu là trang bị đang mặc trên người: có nút "THÁO ĐỒ"
        const btnW = 110;
        const btnH = 34;
        const bx = x + colW - btnW - 16;
        const by = detailY + 40;

        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.roundRect(bx, by, btnW, btnH, 6);
        ctx.fill();
        ctx.strokeStyle = '#2B180A';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.font = 'bold 13px Impact, sans-serif';
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.fillText('THÁO ĐỒ', bx + btnW / 2, by + 22);
      }
    } else {
      ctx.font = '13px sans-serif';
      ctx.fillStyle = '#64748B';
      ctx.textAlign = 'center';
      ctx.fillText('Chọn một vật phẩm bất kỳ để xem thông tin chi tiết', x + colW / 2, detailY + 65);
    }
  }

  /**
   * Vẽ nhân vật Chibi live preview có VÒNG SÁNG CƯỜNG HÓA (+7 đến +12)
   */
  private renderChibiPreview(ctx: CanvasRenderingContext2D, x: number, y: number, enhanceLevel: number): void {
    ctx.save();

    // VÒNG SÁNG CƯỜNG HÓA CHUẨN GUNNY (Visual Aura)
    if (enhanceLevel >= 12) {
      // Vòng sáng Kim Hoàng / Đỏ Rực xoay quanh
      const time = Date.now() / 400;
      ctx.beginPath();
      ctx.ellipse(x, y + 10, 48, 22, time, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(x, y + 10, 42, 18, -time, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (enhanceLevel >= 10) {
      // Hào quang vàng cam có hạt sáng
      ctx.beginPath();
      ctx.arc(x, y, 40, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.2)';
      ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (enhanceLevel >= 7) {
      // Hào quang xanh lam nhẹ
      ctx.beginPath();
      ctx.arc(x, y, 36, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.15)';
      ctx.fill();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Vẽ Chibi
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#FED7AA';
    ctx.fill();
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Mũ Chibi màu đỏ
    ctx.beginPath();
    ctx.arc(x, y - 5, 22, Math.PI, 0, false);
    ctx.fillStyle = '#EF4444';
    ctx.fill();
    ctx.stroke();

    // Mắt to tròn đen
    ctx.beginPath();
    ctx.arc(x + 5, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 6, y - 1, 1.5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    ctx.restore();
  }

  private getQualityColor(quality: string): string {
    switch (quality) {
      case 'uncommon': return '#22C55E';
      case 'rare': return '#38BDF8';
      case 'epic': return '#C084FC';
      case 'legendary': return '#F59E0B';
      default: return '#E2E8F0';
    }
  }

  public handleClick(screenX: number, screenY: number): boolean {
    const pw = 960;
    const ph = 580;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;

    // Click nút đóng (X)
    const closeX = px + pw - 42;
    const closeY = py + 14;
    if (screenX >= closeX && screenX <= closeX + 28 && screenY >= closeY && screenY <= closeY + 28) {
      return false; // Đóng popup
    }

    // Click chuyển tab
    const tabStartX = px + 440;
    for (let i = 0; i < 3; i++) {
      const tx = tabStartX + i * 115;
      if (screenX >= tx && screenX <= tx + 110 && screenY >= py + 52 && screenY <= py + 84) {
        const tabIds: ('equip' | 'gems' | 'consumables')[] = ['equip', 'gems', 'consumables'];
        this.activeTab = tabIds[i];
        this.selectedItem = null;
        this.selectedSlot = null;
        return true;
      }
    }

    // Click vào 8 ô trang bị bên trái
    const boxW = 400;
    const slots: { slot: EquipSlot; sx: number; sy: number }[] = [
      { slot: 'hat', sx: px + 24 + 16, sy: py + 52 + 60 },
      { slot: 'cloth', sx: px + 24 + 16, sy: py + 52 + 120 },
      { slot: 'wing', sx: px + 24 + 16, sy: py + 52 + 180 },
      { slot: 'ring1', sx: px + 24 + 76, sy: py + 52 + 195 },
      { slot: 'weapon', sx: px + 24 + boxW - 66, sy: py + 52 + 60 },
      { slot: 'bracelet1', sx: px + 24 + boxW - 66, sy: py + 52 + 120 },
      { slot: 'bracelet2', sx: px + 24 + boxW - 66, sy: py + 52 + 180 },
      { slot: 'ring2', sx: px + 24 + boxW - 126, sy: py + 52 + 195 }
    ];

    for (const s of slots) {
      if (screenX >= s.sx && screenX <= s.sx + 48 && screenY >= s.sy && screenY <= s.sy + 48) {
        const eq = this.store.profile.equipped[s.slot];
        if (eq) {
          const now = Date.now();
          if (this.selectedSlot === s.slot && now - this.lastClickTime < 350) {
            // Double click tháo đồ
            this.store.unequipItem(s.slot);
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

    // Click chọn item trong lưới 7x7
    const gridStartX = px + 440 + 16;
    const gridStartY = py + 52 + 36 + 16;
    const cellSize = 42;
    const gap = 5;

    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 7; col++) {
        const cx = gridStartX + col * (cellSize + gap);
        const cy = gridStartY + row * (cellSize + gap);

        if (screenX >= cx && screenX <= cx + cellSize && screenY >= cy && screenY <= cy + cellSize) {
          const idx = row * 7 + col;
          let list: (EquipmentItem | GemItem | ConsumableItem)[] = [];
          if (this.activeTab === 'equip') list = this.store.profile.inventoryEquipment;
          else if (this.activeTab === 'gems') list = this.store.profile.inventoryGems;
          else list = this.store.profile.inventoryConsumables;

          if (list[idx]) {
            const now = Date.now();
            if (this.selectedItem?.id === list[idx].id && 'enhanceLevel' in list[idx] && now - this.lastClickTime < 350) {
              // Double click mặc đồ nhanh
              this.store.equipItem(list[idx] as EquipmentItem);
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

    // Click nút "MẶC ĐỒ" nếu đang chọn trang bị trong kho
    if (this.selectedItem && 'enhanceLevel' in this.selectedItem && !this.selectedSlot) {
      const detailY = py + 52 + 36 + 340 + 12;
      const bx = px + 440 + 480 - 110 - 16;
      const by = detailY + 40;
      if (screenX >= bx && screenX <= bx + 110 && screenY >= by && screenY <= by + 34) {
        this.store.equipItem(this.selectedItem as EquipmentItem);
        this.selectedItem = null;
        return true;
      }
    }

    // Click nút "THÁO ĐỒ" nếu đang chọn trang bị trên người
    if (this.selectedSlot) {
      const detailY = py + 52 + 36 + 340 + 12;
      const bx = px + 440 + 480 - 110 - 16;
      const by = detailY + 40;
      if (screenX >= bx && screenX <= bx + 110 && screenY >= by && screenY <= by + 34) {
        this.store.unequipItem(this.selectedSlot);
        this.selectedItem = null;
        this.selectedSlot = null;
        return true;
      }
    }

    return true; // Vẫn đang mở popup
  }
}
