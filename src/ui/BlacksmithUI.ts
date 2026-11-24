import { PlayerStore } from '../systems/PlayerStore';
import { EquipmentItem, GemItem, EquipSlot } from '../types/game';
import { UIAssetManager } from './uiAssets';
import { SoundManager } from '../core/SoundManager';
import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT } from '../physics/constants';

/**
 * BlacksmithUI.ts - Popup Tiệm Rèn Cường Hóa & Khảm Ngọc chuẩn Gunny (Mục 4.3 & 4.4):
 * - Tab 1: Cường Hóa (+1 đến +12) với tỉ lệ thành công, Đá cường hóa, Bùa may mắn & Bùa bảo hộ.
 * - Tab 2: Khảm Ngọc & Đục Lỗ (Mũi khoan Lv1-Lv4, 3 màu lỗ).
 * - Tab 3: Hợp Thành Ngọc (3 viên cùng loại & cấp ghép lên 1 viên cấp cao).
 */
export class BlacksmithUI {
  private store: PlayerStore;
  private assetManager: UIAssetManager;
  private sounds: SoundManager;

  public activeTab: 'enhance' | 'socket' | 'synthesize' = 'enhance';
  public selectedEquip: EquipmentItem | null = null;
  public enhanceStoneCount: number = 3; // Mặc định dùng 3 viên đá
  public selectedCharmId: string | null = null;
  public useProtection: boolean = true;
  public selectedSocketIndex: number = 0;
  public selectedGemToSocket: GemItem | null = null;
  public selectedSynthEffectId: string = 'damage';
  public selectedSynthLevel: number = 1;

  public feedbackMessage: string = '';
  public feedbackColor: string = '#FACC15';

  constructor(sounds: SoundManager) {
    this.store = PlayerStore.getInstance();
    this.assetManager = UIAssetManager.getInstance();
    this.sounds = sounds;

    // Mặc định chọn vũ khí đang mặc
    this.selectedEquip = this.store.profile.equipped.weapon ?? null;
  }

  public getEquipmentIcon(item: EquipmentItem): string {
    if (item.slot === 'weapon' && item.weaponId) {
      return `weapon_${item.weaponId}`;
    }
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

    // Lớp phủ mờ nền
    ctx.fillStyle = 'rgba(10, 15, 26, 0.88)';
    ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

    // Kích thước Popup Tiệm Rèn: 960 x 580 px
    const pw = 960;
    const ph = 580;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;

    // Viền đậm ngoài cùng
    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(px - 4, py - 4, pw + 8, ph + 8, 14);
    ctx.fill();

    // Khung kim loại đồng đỏ rực lửa Tiệm Rèn
    const forgeGrad = ctx.createLinearGradient(px, py, px, py + ph);
    forgeGrad.addColorStop(0, '#F59E0B');
    forgeGrad.addColorStop(0.3, '#D97706');
    forgeGrad.addColorStop(0.7, '#B45309');
    forgeGrad.addColorStop(1, '#451A03');
    ctx.fillStyle = forgeGrad;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 12);
    ctx.fill();

    // Lòng Popup nền than lò rèn
    ctx.fillStyle = '#18181B';
    ctx.beginPath();
    ctx.roundRect(px + 6, py + 6, pw - 12, ph - 12, 10);
    ctx.fill();

    // Tiêu đề Popup
    this.assetManager.drawIcon(ctx, 'icon_anvil', px + 20, py + 14, 28, 28);
    ctx.font = 'bold 22px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 4;
    ctx.strokeText('TIỆM RÈN: CƯỜNG HÓA & KHẢM CHÂU BÁU', px + 56, py + 36);
    ctx.fillStyle = '#FDE047';
    ctx.fillText('TIỆM RÈN: CƯỜNG HÓA & KHẢM CHÂU BÁU', px + 56, py + 36);

    // Nút đóng (X)
    const closeX = px + pw - 42;
    const closeY = py + 14;
    this.assetManager.drawIcon(ctx, 'icon_close', closeX, closeY, 28, 28);

    // 3 TAB CHỨC NĂNG TIỆM RÈN
    const tabs: { id: 'enhance' | 'socket' | 'synthesize'; label: string }[] = [
      { id: 'enhance', label: '1. Cường Hóa (+1 đến +12)' },
      { id: 'socket', label: '2. Khảm Ngọc & Đục Lỗ' },
      { id: 'synthesize', label: '3. Hợp Thành Ngọc' }
    ];

    tabs.forEach((t, idx) => {
      const tx = px + 24 + idx * 190;
      const ty = py + 48;
      const isAct = this.activeTab === t.id;

      ctx.fillStyle = isAct ? '#F59E0B' : '#27272A';
      ctx.beginPath();
      ctx.roundRect(tx, ty, 180, 32, [6, 6, 0, 0]);
      ctx.fill();
      ctx.strokeStyle = isAct ? '#FEF08A' : '#52525B';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.font = 'bold 12px sans-serif';
      ctx.fillStyle = isAct ? '#090D16' : '#E4E4E7';
      ctx.textAlign = 'center';
      ctx.fillText(t.label, tx + 90, ty + 21);
    });

    // VÀNG HIỆN CÓ
    this.assetManager.drawIcon(ctx, 'gold_coin', px + pw - 170, py + 52, 22, 22);
    ctx.font = 'bold 14px Impact, sans-serif';
    ctx.fillStyle = '#FDE047';
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 3;
    ctx.strokeText(`${this.store.profile.gold.toLocaleString()} Vàng`, px + pw - 142, py + 68);
    ctx.fillText(`${this.store.profile.gold.toLocaleString()} Vàng`, px + pw - 142, py + 68);

    // NỘI DUNG TỪNG TAB
    const contentY = py + 82;
    if (this.activeTab === 'enhance') {
      this.renderEnhanceTab(ctx, px + 24, contentY, pw - 48, ph - 96);
    } else if (this.activeTab === 'socket') {
      this.renderSocketTab(ctx, px + 24, contentY, pw - 48, ph - 96);
    } else {
      this.renderSynthesizeTab(ctx, px + 24, contentY, pw - 48, ph - 96);
    }

    ctx.restore();
  }

  /**
   * TAB 1: CƯỜNG HÓA (+1 đến +12)
   */
  private renderEnhanceTab(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    // 1. Cột Trái: Danh sách Trang Bị có thể cường hóa (Vũ khí, Nón, Áo)
    const listW = 280;
    ctx.fillStyle = '#090D16';
    ctx.beginPath();
    ctx.roundRect(x, y, listW, h, 8);
    ctx.fill();
    ctx.strokeStyle = '#3F3F46';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = 'bold 13px Impact, sans-serif';
    ctx.fillStyle = '#FACC15';
    ctx.textAlign = 'left';
    ctx.fillText('CHỌN TRANG BỊ CƯỜNG HÓA:', x + 14, y + 24);

    const eligibleItems: EquipmentItem[] = [];
    for (const k in this.store.profile.equipped) {
      const eq = this.store.profile.equipped[k as EquipSlot];
      if (eq && ['weapon', 'hat', 'cloth'].includes(eq.slot)) {
        eligibleItems.push(eq);
      }
    }
    for (const eq of this.store.profile.inventoryEquipment) {
      if (['weapon', 'hat', 'cloth'].includes(eq.slot)) {
        eligibleItems.push(eq);
      }
    }

    eligibleItems.forEach((it, idx) => {
      const iy = y + 36 + idx * 52;
      const isSel = this.selectedEquip?.id === it.id;

      ctx.fillStyle = isSel ? 'rgba(245, 158, 11, 0.25)' : '#18181B';
      ctx.beginPath();
      ctx.roundRect(x + 10, iy, listW - 20, 44, 6);
      ctx.fill();
      ctx.strokeStyle = isSel ? '#F59E0B' : '#3F3F46';
      ctx.lineWidth = isSel ? 2 : 1;
      ctx.stroke();

      // Vẽ Icon SVG của trang bị bóng kính
      const iconKey = this.getEquipmentIcon(it);
      this.assetManager.drawIcon(ctx, iconKey, x + 16, iy + 6, 32, 32);

      ctx.font = 'bold 13px sans-serif';
      ctx.fillStyle = isSel ? '#FDE047' : '#FFFFFF';
      ctx.textAlign = 'left';
      ctx.fillText(it.name, x + 56, iy + 26);

      ctx.font = 'bold 13px Impact, sans-serif';
      ctx.fillStyle = '#F59E0B';
      ctx.textAlign = 'right';
      ctx.fillText(`+${it.enhanceLevel}`, x + listW - 24, iy + 26);
    });

    // 2. Cột Phải: Bàn Cường Hóa (Lò Rèn)
    const forgeX = x + listW + 16;
    const forgeW = w - listW - 16;

    ctx.fillStyle = '#090D16';
    ctx.beginPath();
    ctx.roundRect(forgeX, y, forgeW, h, 8);
    ctx.fill();
    ctx.strokeStyle = '#3F3F46';
    ctx.lineWidth = 1;
    ctx.stroke();

    if (this.selectedEquip) {
      const eq = this.selectedEquip;
      const curLvl = eq.enhanceLevel;

      // Trang bị trung tâm lò rèn
      ctx.font = 'bold 18px Impact, sans-serif';
      ctx.fillStyle = '#FDE047';
      ctx.textAlign = 'center';
      ctx.fillText(`${eq.name} (+${curLvl} -> +${Math.min(12, curLvl + 1)})`, forgeX + forgeW / 2, y + 36);

      // Ô trang bị trung tâm lò rèn kèm nhiệt độ rực lửa
      const slotX = forgeX + forgeW / 2 - 35;
      const slotY = y + 54;

      // Hào quang nhiệt lò rèn tỏa ra
      const heatPulse = (Math.sin(Date.now() / 250) + 1) / 2;
      const heatGrad = ctx.createRadialGradient(slotX + 35, slotY + 35, 15, slotX + 35, slotY + 35, 60);
      heatGrad.addColorStop(0, `rgba(249, 115, 22, ${0.35 + 0.25 * heatPulse})`);
      heatGrad.addColorStop(0.7, `rgba(220, 38, 38, ${0.15 + 0.15 * heatPulse})`);
      heatGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = heatGrad;
      ctx.beginPath();
      ctx.arc(slotX + 35, slotY + 35, 60, 0, Math.PI * 2);
      ctx.fill();

      // Tàn lửa lò rèn bay lơ lửng (Floating Ember Sparks)
      for (let e = 0; e < 6; e++) {
        const et = (Date.now() / 900 + e * 0.22) % 1;
        const ex = slotX + 8 + (e * 16) % 54 + Math.sin(et * Math.PI * 2) * 5;
        const ey = slotY + 68 - et * 58;
        const er = 1.5 + Math.sin(et * Math.PI) * 1.5;
        ctx.fillStyle = `rgba(253, 224, 71, ${0.85 * (1 - et)})`;
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#27272A';
      ctx.beginPath();
      ctx.roundRect(slotX, slotY, 70, 70, 10);
      ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Vẽ Icon Trang Bị SVG (Vũ khí, Nón hoặc Áo giáp)
      const forgeIcon = this.getEquipmentIcon(eq);
      this.assetManager.drawIcon(ctx, forgeIcon, slotX + 8, slotY + 8, 54, 54);

      ctx.font = 'bold 22px Impact, "Arial Black", sans-serif';
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 3;
      ctx.strokeText(`+${curLvl}`, slotX + 35, slotY + 44);
      ctx.fillStyle = '#FACC15';
      ctx.textAlign = 'center';
      ctx.fillText(`+${curLvl}`, slotX + 35, slotY + 44);

      // Ô đặt nguyên liệu: 3 Đá Cường Hóa + 1 Bùa May Mắn
      const matY = slotY + 95;
      ctx.font = 'bold 13px sans-serif';
      ctx.fillStyle = '#E4E4E7';
      ctx.textAlign = 'left';
      ctx.fillText('Nguyên liệu cường hóa:', forgeX + 40, matY);

      // Vẽ 3 ô Đá Cường Hóa
      const stoneConsumable = this.store.profile.inventoryConsumables.find((c) => c.type === 'enhance_stone');
      const stoneTotal = stoneConsumable?.count ?? 0;

      for (let i = 0; i < 3; i++) {
        const sx = forgeX + 40 + i * 58;
        const sy = matY + 12;

        ctx.fillStyle = i < this.enhanceStoneCount ? '#27272A' : '#18181B';
        ctx.beginPath();
        ctx.roundRect(sx, sy, 48, 48, 6);
        ctx.fill();
        ctx.strokeStyle = i < this.enhanceStoneCount ? '#F59E0B' : '#52525B';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        this.assetManager.drawIcon(ctx, 'enhance_stone', sx + 6, sy + 6, 36, 36);
      }

      ctx.font = '11px sans-serif';
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(`Kho: ${stoneTotal} viên Đá`, forgeX + 40, matY + 76);

      // Ô Bùa May Mắn
      const charmX = forgeX + 240;
      const charmY = matY + 12;
      ctx.fillStyle = '#27272A';
      ctx.beginPath();
      ctx.roundRect(charmX, charmY, 48, 48, 6);
      ctx.fill();
      ctx.strokeStyle = this.selectedCharmId ? '#EF4444' : '#52525B';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const charmKey = this.selectedCharmId === 'cons_lucky_25' ? 'lucky_charm_25' : (this.selectedCharmId ? 'lucky_charm_15' : 'lucky_charm_15');
      this.assetManager.drawIcon(ctx, charmKey, charmX + 6, charmY + 6, 36, 36);

      ctx.font = '11px sans-serif';
      ctx.fillStyle = '#94A3B8';
      const charmLabel = this.selectedCharmId === 'cons_lucky_25' ? 'Đã lắp Bùa +25%' : (this.selectedCharmId ? 'Đã lắp Bùa +15%' : 'Click để dùng Bùa');
      ctx.fillText(charmLabel, charmX - 10, matY + 76);

      // Checkbox Bùa Bảo Hộ kèm Icon Bảo Hộ SVG
      const protectY = matY + 105;
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(forgeX + 20, protectY - 11, 16, 16, 4);
      ctx.fill();
      ctx.strokeStyle = this.useProtection ? '#22C55E' : '#475569';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (this.useProtection) {
        this.assetManager.drawIcon(ctx, 'icon_check', forgeX + 22, protectY - 9, 12, 12);
      }

      // Icon Bùa bảo hộ SVG
      this.assetManager.drawIcon(ctx, 'protection_charm', forgeX + 44, protectY - 14, 22, 22);

      ctx.font = 'bold 12px sans-serif';
      ctx.fillStyle = this.useProtection ? '#22C55E' : '#A1A1AA';
      ctx.textAlign = 'left';
      ctx.fillText(`Dùng Bùa Bảo Hộ (Chống rớt cấp từ +6)`, forgeX + 72, protectY);

      // TỈ LỆ THÀNH CÔNG DỰ KIẾN
      let baseRate = 100;
      if (curLvl <= 2) baseRate = 95;
      else if (curLvl <= 4) baseRate = 75;
      else if (curLvl <= 6) baseRate = 50;
      else if (curLvl <= 8) baseRate = 35;
      else if (curLvl <= 10) baseRate = 22;
      else baseRate = 14;

      const rateBonus = this.selectedCharmId === 'cons_lucky_25' ? 25 : (this.selectedCharmId ? 15 : 0);
      const totalRate = Math.min(100, baseRate + this.enhanceStoneCount * 10 + rateBonus);
      const costGold = (curLvl + 1) * 600;

      ctx.font = 'bold 20px Impact, sans-serif';
      ctx.fillStyle = totalRate >= 60 ? '#22C55E' : totalRate >= 35 ? '#FACC15' : '#EF4444';
      ctx.textAlign = 'center';
      ctx.fillText(`TỈ LỆ THÀNH CÔNG: ${totalRate}%`, forgeX + forgeW / 2, protectY + 36);

      ctx.font = 'bold 13px sans-serif';
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText(`Chi phí: ${costGold.toLocaleString()} Vàng`, forgeX + forgeW / 2, protectY + 56);

      // NÚT CƯỜNG HÓA
      const btnW = 200;
      const btnH = 44;
      const bx = forgeX + forgeW / 2 - btnW / 2;
      const by = protectY + 70;

      ctx.fillStyle = '#EA580C';
      ctx.beginPath();
      ctx.roundRect(bx, by, btnW, btnH, 8);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = 'bold 18px Impact, sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.fillText('CƯỜNG HÓA NGAY', bx + btnW / 2, by + 28);

      // Thông báo kết quả cường hóa
      if (this.feedbackMessage) {
        ctx.font = 'bold 13px sans-serif';
        ctx.fillStyle = this.feedbackColor;
        ctx.fillText(this.feedbackMessage, forgeX + forgeW / 2, by + btnH + 20);
      }
    }
  }

  /**
   * TAB 2: KHẢM NGỌC & ĐỤC LỖ
   */
  private renderSocketTab(ctx: CanvasRenderingContext2D, x: number, y: number, _w: number, _h: number): void {
    if (!this.selectedEquip) {
      ctx.font = 'bold 16px sans-serif';
      ctx.fillStyle = '#EF4444';
      ctx.fillText('Vui lòng chọn một trang bị ở Tab Cường Hóa để khảm ngọc!', x + 20, y + 40);
      return;
    }
    const eq = this.selectedEquip;

    const eqIcon = this.getEquipmentIcon(eq);
    this.assetManager.drawIcon(ctx, eqIcon, x + 20, y + 8, 28, 28);

    ctx.font = 'bold 18px Impact, sans-serif';
    ctx.fillStyle = '#FDE047';
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 3;
    ctx.strokeText(`KHẢM NGỌC & ĐỤC LỖ: ${eq.name} (+${eq.enhanceLevel})`, x + 56, y + 28);
    ctx.fillText(`KHẢM NGỌC & ĐỤC LỖ: ${eq.name} (+${eq.enhanceLevel})`, x + 56, y + 28);

    // Vẽ 4 Lỗ Khảm
    const socketBoxY = y + 45;
    for (let i = 0; i < eq.sockets.length; i++) {
      const sock = eq.sockets[i];
      const sx = x + 20 + i * 220;
      const isSel = this.selectedSocketIndex === i;

      ctx.fillStyle = isSel ? '#27272A' : '#18181B';
      ctx.beginPath();
      ctx.roundRect(sx, socketBoxY, 205, 115, 8);
      ctx.fill();
      ctx.strokeStyle = isSel ? '#F59E0B' : '#3F3F46';
      ctx.lineWidth = isSel ? 2.5 : 1;
      ctx.stroke();

      ctx.font = 'bold 13px sans-serif';
      ctx.fillStyle = sock.category === 'atk' ? '#F43F5E' : sock.category === 'def' ? '#38BDF8' : '#C084FC';
      ctx.fillText(`Lỗ ${i + 1}: ${sock.category.toUpperCase()} (${sock.category === 'atk' ? 'Đỏ' : sock.category === 'def' ? 'Xanh' : 'Tím'})`, sx + 12, socketBoxY + 22);

      if (sock.isOpen) {
        if (sock.gem) {
          // Khung ngọc phát sáng viền kim hoàn
          ctx.beginPath();
          ctx.arc(sx + 32, socketBoxY + 52, 22, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(250, 204, 21, 0.15)';
          ctx.fill();
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          this.assetManager.drawIcon(ctx, `gem_${sock.gem.category}`, sx + 12, socketBoxY + 32, 40, 40);
          ctx.font = 'bold 11px sans-serif';
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(sock.gem.name, sx + 58, socketBoxY + 44);
          ctx.font = '10px sans-serif';
          ctx.fillStyle = '#22C55E';
          ctx.fillText(`+${sock.gem.value} ${sock.gem.effectId}`, sx + 58, socketBoxY + 60);

          // Nút THÁO NGỌC
          const rbx = sx + 12;
          const rby = socketBoxY + 78;
          ctx.fillStyle = '#DC2626';
          ctx.beginPath();
          ctx.roundRect(rbx, rby, 84, 24, 4);
          ctx.fill();
          ctx.strokeStyle = '#2B180A';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.font = 'bold 11px sans-serif';
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.fillText('THÁO NGỌC', rbx + 42, rby + 16);
          ctx.textAlign = 'left';
        } else {
          // Lỗ rỗng: Vẽ rãnh khảm phát sáng
          ctx.beginPath();
          ctx.arc(sx + 32, socketBoxY + 52, 18, 0, Math.PI * 2);
          ctx.fillStyle = '#090D16';
          ctx.fill();
          ctx.strokeStyle = sock.category === 'atk' ? '#F43F5E' : sock.category === 'def' ? '#38BDF8' : '#C084FC';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([3, 3]);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.font = '12px sans-serif';
          ctx.fillStyle = '#CBD5E1';
          ctx.fillText('Lỗ rỗng', sx + 58, socketBoxY + 46);
          ctx.font = '11px sans-serif';
          ctx.fillStyle = '#38BDF8';
          ctx.fillText('Chọn ngọc -> Khảm', sx + 58, socketBoxY + 62);
        }
      } else {
        ctx.font = '12px sans-serif';
        ctx.fillStyle = '#EF4444';
        ctx.fillText(`Khóa (Cần Mũi khoan Lv${sock.requiredDrillLevel})`, sx + 12, socketBoxY + 50);

        // Nút Đục Lỗ kèm icon Mũi Khoan SVG
        const dbx = sx + 12;
        const dby = socketBoxY + 74;

        // Vẽ icon Mũi khoan tương ứng
        const drillKey = sock.requiredDrillLevel >= 2 ? 'drill_2' : 'drill_1';
        this.assetManager.drawIcon(ctx, drillKey, dbx + 96, dby - 2, 28, 28);

        ctx.fillStyle = '#D97706';
        ctx.beginPath();
        ctx.roundRect(dbx, dby, 90, 26, 4);
        ctx.fill();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.font = 'bold 11px sans-serif';
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.fillText('ĐỤC LỖ', dbx + 45, dby + 17);
        ctx.textAlign = 'left';
      }
    }

    // Danh sách Ngọc trong kho để chọn khảm
    const gemListY = socketBoxY + 130;
    ctx.font = 'bold 15px Impact, sans-serif';
    ctx.fillStyle = '#FACC15';
    ctx.fillText('CHỌN VIÊN NGỌC TRONG KHO ĐỂ KHẢM (CLICK ĐỂ CHỌN):', x + 20, gemListY + 8);

    const gems = this.store.profile.inventoryGems;
    const cellSize = 44;
    const gap = 8;

    gems.slice(0, 16).forEach((g, idx) => {
      const gx = x + 20 + (idx % 8) * (cellSize + gap);
      const gy = gemListY + 20 + Math.floor(idx / 8) * (cellSize + gap);
      const isSel = this.selectedGemToSocket?.id === g.id;

      ctx.fillStyle = isSel ? 'rgba(245, 158, 11, 0.35)' : '#18181B';
      ctx.beginPath();
      ctx.roundRect(gx, gy, cellSize, cellSize, 6);
      ctx.fill();
      ctx.strokeStyle = isSel ? '#F59E0B' : '#3F3F46';
      ctx.lineWidth = isSel ? 2.5 : 1;
      ctx.stroke();

      this.assetManager.drawIcon(ctx, `gem_${g.category}`, gx + 4, gy + 4, cellSize - 8, cellSize - 8);

      ctx.font = 'bold 10px Impact, sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'right';
      ctx.fillText(`Lv${g.level}`, gx + cellSize - 2, gy + cellSize - 2);
    });

    // Nút KHẢM NGỌC
    if (this.selectedGemToSocket) {
      const btnX = x + 20;
      const btnY = gemListY + 145;
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.roundRect(btnX, btnY, 180, 36, 6);
      ctx.fill();
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = 'bold 14px Impact, sans-serif';
      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'center';
      ctx.fillText(`XÁC NHẬN KHẢM LỖ ${this.selectedSocketIndex + 1}`, btnX + 90, btnY + 23);
      ctx.textAlign = 'left';
    }

    // Thông báo phản hồi
    if (this.feedbackMessage) {
      ctx.font = 'bold 13px sans-serif';
      ctx.fillStyle = this.feedbackColor;
      ctx.textAlign = 'left';
      ctx.fillText(this.feedbackMessage, x + 220, gemListY + 168);
    }
  }

  /**
   * TAB 3: HỢP THÀNH NGỌC (3 viên cùng loại lên Lv+1)
   */
  private renderSynthesizeTab(ctx: CanvasRenderingContext2D, x: number, y: number, _w: number, _h: number): void {
    ctx.font = 'bold 18px Impact, sans-serif';
    ctx.fillStyle = '#FDE047';
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 3;
    ctx.strokeText('HỢP THÀNH CHÂU BÁU (3 VIÊN CÙNG CẤP -> 1 VIÊN CẤP CAO HƠN):', x + 20, y + 28);
    ctx.fillText('HỢP THÀNH CHÂU BÁU (3 VIÊN CÙNG CẤP -> 1 VIÊN CẤP CAO HƠN):', x + 20, y + 28);

    // 1. CHỌN LOẠI HIỆU ỨNG NGỌC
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

      ctx.fillStyle = isSel ? '#F59E0B' : '#27272A';
      ctx.beginPath();
      ctx.roundRect(bx, typeY, 125, 30, 6);
      ctx.fill();
      ctx.strokeStyle = isSel ? '#FEF08A' : '#52525B';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.font = 'bold 12px sans-serif';
      ctx.fillStyle = isSel ? '#090D16' : '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.fillText(eff.label, bx + 62, typeY + 20);
    });

    // 2. CHỌN CẤP ĐỘ NGUYÊN LIỆU (Lv1, Lv2, Lv3)
    const lvlY = typeY + 40;
    ctx.font = 'bold 13px sans-serif';
    ctx.fillStyle = '#CBD5E1';
    ctx.textAlign = 'left';
    ctx.fillText('Chọn Cấp Độ Nguyên Liệu:', x + 20, lvlY + 18);

    for (let lvl = 1; lvl <= 3; lvl++) {
      const lx = x + 200 + (lvl - 1) * 90;
      const isSel = this.selectedSynthLevel === lvl;

      ctx.fillStyle = isSel ? '#3B82F6' : '#27272A';
      ctx.beginPath();
      ctx.roundRect(lx, lvlY, 80, 26, 4);
      ctx.fill();
      ctx.strokeStyle = isSel ? '#93C5FD' : '#52525B';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.font = 'bold 12px sans-serif';
      ctx.fillStyle = isSel ? '#FFFFFF' : '#A1A1AA';
      ctx.textAlign = 'center';
      ctx.fillText(`Lv.${lvl} -> ${lvl + 1}`, lx + 40, lvlY + 18);
    }

    const synthY = lvlY + 45;
    // Đếm số lượng ngọc phù hợp
    const count = this.store.profile.inventoryGems.filter(
      (g) => g.effectId === this.selectedSynthEffectId && g.level === this.selectedSynthLevel
    ).length;

    const currentEff = effects.find((e) => e.id === this.selectedSynthEffectId);
    const gemCat = currentEff?.cat ?? 'atk';

    // Đường dẫn truyền năng lượng ma thuật (Transmutation Energy Rays)
    const resX = x + 580;
    const canSynth = count >= 3 && this.selectedSynthLevel < 4;

    ctx.save();
    for (let i = 0; i < 3; i++) {
      const ox = x + 160 + i * 110;
      ctx.beginPath();
      ctx.moveTo(ox + 40, synthY + 40);
      ctx.quadraticCurveTo((ox + resX) / 2, synthY + (i === 1 ? 10 : 70), resX + 45, synthY + 45);
      ctx.strokeStyle = canSynth ? 'rgba(250, 204, 21, 0.45)' : 'rgba(82, 82, 91, 0.3)';
      ctx.lineWidth = canSynth ? 2 : 1;
      ctx.setLineDash(canSynth ? [4, 4] : []);
      ctx.stroke();
    }
    ctx.restore();

    // 3 Ô Ngọc Nguyên Liệu
    for (let i = 0; i < 3; i++) {
      const ox = x + 160 + i * 110;
      ctx.fillStyle = i < count ? '#27272A' : '#18181B';
      ctx.beginPath();
      ctx.roundRect(ox, synthY, 80, 80, 8);
      ctx.fill();
      ctx.strokeStyle = i < count ? '#22C55E' : '#EF4444';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (i < count) {
        this.assetManager.drawIcon(ctx, `gem_${gemCat}`, ox + 10, synthY + 10, 60, 60);
      } else {
        ctx.font = '12px sans-serif';
        ctx.fillStyle = '#71717A';
        ctx.textAlign = 'center';
        ctx.fillText('Thiếu', ox + 40, synthY + 45);
      }
    }

    // Mũi tên hợp thành bằng SVG thủ công
    this.assetManager.drawIcon(ctx, 'icon_arrow_right', x + 512, synthY + 28, 36, 36);

    // Vòng tròn ma thuật xoay quanh ô Thành phẩm
    if (canSynth) {
      const circlePulse = (Math.sin(Date.now() / 250) + 1) / 2;
      ctx.beginPath();
      ctx.arc(resX + 45, synthY + 45, 54, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(250, 204, 21, ${0.4 + 0.5 * circlePulse})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Ô Thành Phẩm Dự Kiến
    ctx.fillStyle = '#27272A';
    ctx.beginPath();
    ctx.roundRect(resX, synthY, 90, 90, 8);
    ctx.fill();
    ctx.strokeStyle = canSynth ? '#F59E0B' : '#52525B';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    this.assetManager.drawIcon(ctx, `gem_${gemCat}`, resX + 15, synthY + 15, 60, 60);
    ctx.font = 'bold 12px Impact, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(`Lv${this.selectedSynthLevel + 1}`, resX + 45, synthY + 84);

    // Nút HỢP THÀNH
    const btnX = x + 340;
    const btnY = synthY + 115;

    ctx.fillStyle = canSynth ? '#F59E0B' : '#3F3F46';
    ctx.beginPath();
    ctx.roundRect(btnX, btnY, 180, 42, 8);
    ctx.fill();
    ctx.strokeStyle = canSynth ? '#FEF08A' : '#71717A';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = 'bold 16px Impact, sans-serif';
    ctx.fillStyle = canSynth ? '#090D16' : '#A1A1AA';
    ctx.textAlign = 'center';
    ctx.fillText(`HỢP THÀNH (${count}/3)`, btnX + 90, btnY + 27);

    // Thông báo phản hồi
    if (this.feedbackMessage) {
      ctx.font = 'bold 14px sans-serif';
      ctx.fillStyle = this.feedbackColor;
      ctx.textAlign = 'center';
      ctx.fillText(this.feedbackMessage, btnX + 90, btnY + 70);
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

    // TAB 1: CƯỜNG HÓA (+1 đến +12)
    if (this.activeTab === 'enhance') {
      const listW = 280;

      // Click chọn trang bị bên trái
      const eligibleItems: EquipmentItem[] = [];
      for (const k in this.store.profile.equipped) {
        const eq = this.store.profile.equipped[k as EquipSlot];
        if (eq && ['weapon', 'hat', 'cloth'].includes(eq.slot)) eligibleItems.push(eq);
      }
      for (const eq of this.store.profile.inventoryEquipment) {
        if (['weapon', 'hat', 'cloth'].includes(eq.slot)) eligibleItems.push(eq);
      }
      for (let idx = 0; idx < eligibleItems.length; idx++) {
        const iy = contentY + 36 + idx * 52;
        if (screenX >= px + 34 && screenX <= px + 24 + listW - 10 && screenY >= iy && screenY <= iy + 44) {
          this.selectedEquip = eligibleItems[idx];
          this.feedbackMessage = '';
          return true;
        }
      }

      if (this.selectedEquip) {
        const forgeX = px + 24 + listW + 16;
        const forgeW = pw - 48 - listW - 16;
        const slotY = contentY + 54;
        const matY = slotY + 95;

        // Click chọn số lượng đá cường hóa (1, 2, 3)
        for (let i = 0; i < 3; i++) {
          const sx = forgeX + 40 + i * 58;
          const sy = matY + 12;
          if (screenX >= sx && screenX <= sx + 48 && screenY >= sy && screenY <= sy + 48) {
            this.enhanceStoneCount = i + 1;
            return true;
          }
        }

        // Click chọn Bùa May Mắn: chuyển đổi linh hoạt bùa 15% / 25% / hủy dùng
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

        // Click checkbox Bùa Bảo Hộ
        const protectY = matY + 105;
        if (screenX >= forgeX + 20 && screenX <= forgeX + 340 && screenY >= protectY - 14 && screenY <= protectY + 14) {
          this.useProtection = !this.useProtection;
          return true;
        }

        // Click nút Cường Hóa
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
          this.feedbackColor = res.success ? '#22C55E' : '#EF4444';
          this.sounds.playHammerStrike(res.success);
          return true;
        }
      }
    }

    // TAB 2: KHẢM NGỌC & ĐỤC LỖ
    if (this.activeTab === 'socket' && this.selectedEquip) {
      const eq = this.selectedEquip;
      const socketBoxY = contentY + 45;

      // Click vào các lỗ khảm (0 -> 3)
      for (let i = 0; i < eq.sockets.length; i++) {
        const sock = eq.sockets[i];
        const sx = px + 24 + 20 + i * 220;

        // Click chọn socket
        if (screenX >= sx && screenX <= sx + 205 && screenY >= socketBoxY && screenY <= socketBoxY + 115) {
          this.selectedSocketIndex = i;

          // Nếu click vào nút ĐỤC LỖ khi bị khóa
          if (!sock.isOpen) {
            const dbx = sx + 12;
            const dby = socketBoxY + 74;
            if (screenX >= dbx && screenX <= dbx + 90 && screenY >= dby && screenY <= dby + 26) {
              const drilled = this.store.drillSocket(eq, i);
              if (drilled) {
                this.feedbackMessage = `Đục mở Lỗ ${i + 1} thành công!`;
                this.feedbackColor = '#22C55E';
                this.sounds.playHammerStrike(true);
              } else {
                this.feedbackMessage = `Thiếu Mũi khoan Lv${sock.requiredDrillLevel} để mở lỗ này!`;
                this.feedbackColor = '#EF4444';
                this.sounds.playTimerBeep();
              }
              return true;
            }
          }

          // Nếu click vào nút THÁO NGỌC
          if (sock.isOpen && sock.gem) {
            const rbx = sx + 12;
            const rby = socketBoxY + 78;
            if (screenX >= rbx && screenX <= rbx + 84 && screenY >= rby && screenY <= rby + 24) {
              this.store.removeGemFromSocket(eq, i);
              this.feedbackMessage = `Đã tháo ngọc khỏi Lỗ ${i + 1}!`;
              this.feedbackColor = '#38BDF8';
              this.sounds.playGemProc();
              return true;
            }
          }
          return true;
        }
      }

      // Click chọn ngọc trong kho
      const gemListY = socketBoxY + 130;
      const cellSize = 44;
      const gap = 8;
      const gems = this.store.profile.inventoryGems;

      for (let idx = 0; idx < Math.min(16, gems.length); idx++) {
        const gx = px + 24 + 20 + (idx % 8) * (cellSize + gap);
        const gy = gemListY + 20 + Math.floor(idx / 8) * (cellSize + gap);

        if (screenX >= gx && screenX <= gx + cellSize && screenY >= gy && screenY <= gy + cellSize) {
          this.selectedGemToSocket = gems[idx];
          return true;
        }
      }

      // Click nút "XÁC NHẬN KHẢM"
      if (this.selectedGemToSocket) {
        const btnX = px + 24 + 20;
        const btnY = gemListY + 145;
        if (screenX >= btnX && screenX <= btnX + 180 && screenY >= btnY && screenY <= btnY + 36) {
          const sock = eq.sockets[this.selectedSocketIndex];
          if (!sock || !sock.isOpen) {
            this.feedbackMessage = `Lỗ ${this.selectedSocketIndex + 1} chưa được mở khóa!`;
            this.feedbackColor = '#EF4444';
            this.sounds.playTimerBeep();
            return true;
          }
          if (sock.category !== this.selectedGemToSocket.category) {
            this.feedbackMessage = `Màu ngọc không khớp với Lỗ ${sock.category.toUpperCase()}!`;
            this.feedbackColor = '#EF4444';
            this.sounds.playTimerBeep();
            return true;
          }

          this.store.socketGem(eq, this.selectedSocketIndex, this.selectedGemToSocket);
          this.feedbackMessage = `Khảm thành công ${this.selectedGemToSocket.name} vào Lỗ ${this.selectedSocketIndex + 1}!`;
          this.feedbackColor = '#22C55E';
          this.selectedGemToSocket = null;
          this.sounds.playGemProc();
          return true;
        }
      }
    }

    // TAB 3: HỢP THÀNH NGỌC
    if (this.activeTab === 'synthesize') {
      const typeY = contentY + 42;
      const effects = ['damage', 'armor_pierce', 'lifesteal', 'damage_reduce', 'absorb', 'atk_stat'];

      // Click chọn hiệu ứng ngọc
      for (let idx = 0; idx < effects.length; idx++) {
        const bx = px + 24 + 20 + idx * 135;
        if (screenX >= bx && screenX <= bx + 125 && screenY >= typeY && screenY <= typeY + 30) {
          this.selectedSynthEffectId = effects[idx];
          this.feedbackMessage = '';
          return true;
        }
      }

      // Click chọn cấp độ (Lv1, Lv2, Lv3)
      const lvlY = typeY + 40;
      for (let lvl = 1; lvl <= 3; lvl++) {
        const lx = px + 24 + 200 + (lvl - 1) * 90;
        if (screenX >= lx && screenX <= lx + 80 && screenY >= lvlY && screenY <= lvlY + 26) {
          this.selectedSynthLevel = lvl;
          this.feedbackMessage = '';
          return true;
        }
      }

      // Click nút "HỢP THÀNH NGAY"
      const synthY = lvlY + 45;
      const btnX = px + 24 + 340;
      const btnY = synthY + 115;
      if (screenX >= btnX && screenX <= btnX + 180 && screenY >= btnY && screenY <= btnY + 42) {
        const res = this.store.synthesizeGems(this.selectedSynthEffectId, this.selectedSynthLevel);
        if (res.success && res.resultGem) {
          this.feedbackMessage = `Hợp thành thành công: ${res.resultGem.name}!`;
          this.feedbackColor = '#22C55E';
          this.sounds.playHammerStrike(true);
        } else {
          this.feedbackMessage = 'Không đủ 3 viên ngọc cùng loại và cấp để hợp thành!';
          this.feedbackColor = '#EF4444';
          this.sounds.playTimerBeep();
        }
        return true;
      }
    }

    return true;
  }
}
