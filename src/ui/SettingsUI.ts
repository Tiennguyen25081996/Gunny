import { PlayerStore, getDefaultSettings } from '../systems/PlayerStore';
import { GameSettings } from '../types/game';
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
  drawOutlinedText
} from './GunnyTheme';

/**
 * SettingsUI.ts - Popup Cài Đặt, Nhiệm Vụ Ngày & Thành Tích chuẩn Gunny PC:
 * - Tab 1: Cài Đặt (Âm lượng Master/BGM/SFX, Reduced Motion, Quỹ Đạo, Gió, Rung Màn Hình, Touch HUD, High Contrast, Reset).
 * - Tab 2: Nhiệm Vụ & Thành Tích (Quests nhận Vàng + Bảng Chiến Tích + Tỉ lệ phần thưởng).
 * - Tab 3: Phím Tắt Điều Khiển (Read-only).
 */
export class SettingsUI {
  private store: PlayerStore;
  private assetManager: UIAssetManager;
  private sounds: SoundManager;

  public activeTab: 'settings' | 'quests' | 'keys' = 'settings';
  public confirmResetArmed: boolean = false;
  public feedbackMessage: string = '';
  public feedbackColor: string = '#4ADE80';
  public hoverX: number = -1;
  public hoverY: number = -1;
  public onTouchModeChanged?: () => void;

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
    const pw = 880;
    const ph = 540;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;

    if (isPointInRect(x, y, px + pw - 42, py + 12, 30, 30)) return true;
    for (let i = 0; i < 3; i++) {
      if (isPointInRect(x, y, px + 24 + i * 180, py + 48, 170, 30)) return true;
    }
    return isPointInRect(x, y, px + 24, py + 84, pw - 48, ph - 104);
  }

  public syncSoundVolumes(): void {
    const s = this.store.getSettings();
    this.sounds.setMasterVolume(s.masterVolume);
    this.sounds.setBgmVolume(s.bgmVolume);
    this.sounds.setSfxVolume(s.sfxVolume);
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();

    ctx.fillStyle = 'rgba(12, 8, 4, 0.8)';
    ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

    const pw = 880;
    const ph = 540;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;

    drawBeveledPanel(ctx, px, py, pw, ph, { theme: 'wood', radius: 14, rivets: true, borderWidth: 7 });
    drawRibbonBanner(ctx, px + pw / 2, py - 14, 410, 42, 'CÀI ĐẶT • NHIỆM VỤ • PHÍM TẮT', 'blue');

    const closeX = px + pw - 42;
    const closeY = py + 12;
    drawGlossyButton(ctx, closeX, closeY, 30, 30, {
      theme: 'red',
      iconKey: 'icon_close',
      assetManager: this.assetManager,
      hovered: this.isHover(closeX, closeY, 30, 30),
      radius: 8
    });

    const tabs: { id: 'settings' | 'quests' | 'keys'; label: string }[] = [
      { id: 'settings', label: '1. Cài Đặt Hệ Thống' },
      { id: 'quests', label: '2. Nhiệm Vụ & Thành Tích' },
      { id: 'keys', label: '3. Phím Tắt' }
    ];

    tabs.forEach((t, idx) => {
      const tx = px + 24 + idx * 180;
      const ty = py + 48;
      const isAct = this.activeTab === t.id;
      const hovered = this.isHover(tx, ty, 170, 30);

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
      ctx.roundRect(tx, ty, 170, 30, [7, 7, 0, 0]);
      ctx.fill();
      ctx.strokeStyle = isAct ? '#FEF9C3' : '#78350F';
      ctx.lineWidth = isAct ? 2 : 1.3;
      ctx.stroke();

      drawOutlinedText(ctx, t.label, tx + 85, ty + 16, {
        font: `800 12px ${GUNNY_FONT}`,
        fill: isAct ? '#FFFFFF' : '#FDE68A',
        stroke: '#2B180A',
        lineWidth: 2.5,
        align: 'center',
        baseline: 'middle'
      });
    });

    const cx = px + 24;
    const cy = py + 84;
    const cw = pw - 48;
    const ch = ph - 106;

    if (this.activeTab === 'settings') {
      this.renderSettingsTab(ctx, cx, cy, cw, ch);
    } else if (this.activeTab === 'quests') {
      this.renderQuestsTab(ctx, cx, cy, cw, ch);
    } else {
      this.renderKeysTab(ctx, cx, cy, cw, ch);
    }

    if (this.feedbackMessage) {
      drawOutlinedText(ctx, this.feedbackMessage, px + pw / 2, py + ph - 18, {
        font: `800 13.5px ${GUNNY_FONT}`,
        fill: this.feedbackColor,
        stroke: '#2B180A',
        lineWidth: 2.5,
        align: 'center'
      });
    }

    ctx.restore();
  }

  private renderSettingsTab(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    drawBeveledPanel(ctx, x, y, w, h, { theme: 'dark_wood', radius: 10, borderWidth: 4 });
    const s = this.store.getSettings();

    // Cột trái: 3 Slider âm lượng
    drawOutlinedText(ctx, 'ÂM LƯỢNG TRÒ CHƠI (Click thanh để chỉnh)', x + 20, y + 28, {
      font: `800 14px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 2.5
    });

    const sliders: { key: 'masterVolume' | 'bgmVolume' | 'sfxVolume'; label: string; val: number }[] = [
      { key: 'masterVolume', label: 'Âm Lượng Tổng (Master)', val: s.masterVolume },
      { key: 'bgmVolume', label: 'Nhạc Nền (BGM)', val: s.bgmVolume },
      { key: 'sfxVolume', label: 'Hiệu Ứng (SFX)', val: s.sfxVolume }
    ];

    sliders.forEach((sl, idx) => {
      const sy = y + 58 + idx * 54;
      ctx.font = `700 12.5px ${GUNNY_FONT}`;
      ctx.fillStyle = '#FEF3C7';
      ctx.textAlign = 'left';
      ctx.fillText(`${sl.label}: ${Math.round(sl.val * 100)}%`, x + 20, sy);

      const barX = x + 20;
      const barY = sy + 10;
      const barW = 340;
      const barH = 16;

      ctx.fillStyle = '#090D16';
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 8);
      ctx.fill();
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const fillGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
      fillGrad.addColorStop(0, '#22C55E');
      fillGrad.addColorStop(1, '#FACC15');
      ctx.fillStyle = fillGrad;
      ctx.beginPath();
      ctx.roundRect(barX + 2, barY + 2, Math.max(4, (barW - 4) * sl.val), barH - 4, 6);
      ctx.fill();

      // Nút kéo tròn
      const knobX = barX + (barW - 8) * sl.val + 4;
      ctx.beginPath();
      ctx.arc(knobX, barY + barH / 2, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#FEF08A';
      ctx.fill();
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Nút Khôi phục mặc định & Reset Profile có xác nhận
    const defBtnX = x + 20;
    const defBtnY = y + h - 62;
    drawGlossyButton(ctx, defBtnX, defBtnY, 165, 38, {
      theme: 'blue',
      label: 'KHÔI PHỤC MẶC ĐỊNH',
      hovered: this.isHover(defBtnX, defBtnY, 165, 38),
      fontSize: 12,
      radius: 7
    });

    const resetBtnX = x + 196;
    drawGlossyButton(ctx, resetBtnX, defBtnY, 170, 38, {
      theme: 'red',
      label: this.confirmResetArmed ? 'XÁC NHẬN RESET?' : 'XÓA SAVE TÂN THỦ',
      hovered: this.isHover(resetBtnX, defBtnY, 170, 38),
      fontSize: 12,
      radius: 7
    });

    // Cột phải: Các Toggles UX / Accessibility
    const rx = x + 410;
    drawOutlinedText(ctx, 'HIỂN THỊ & TRỢ NĂNG', rx, y + 28, {
      font: `800 14px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 2.5
    });

    const toggles: { label: string; valueText: string; active: boolean }[] = [
      { label: 'Đường ngắm quỹ đạo thật', valueText: s.trajectoryPreview ? 'BẬT' : 'TẮT', active: s.trajectoryPreview },
      { label: 'Vệt gió bay trên sân đấu', valueText: s.ambientWind ? 'BẬT' : 'TẮT', active: s.ambientWind },
      { label: 'Rung màn hình khi nổ', valueText: s.screenShake ? 'BẬT' : 'TẮT', active: s.screenShake },
      { label: 'Giảm chuyển động (Reduced Motion)', valueText: s.reducedMotion ? 'BẬT' : 'TẮT', active: s.reducedMotion },
      { label: 'Tương phản cao (High Contrast)', valueText: s.highContrast ? 'BẬT' : 'TẮT', active: s.highContrast },
      { label: 'Giao diện thiết bị (PC / Mobile)', valueText: (s.uiMode ?? 'auto').toUpperCase(), active: s.uiMode !== 'desktop' }
    ];

    toggles.forEach((tg, idx) => {
      const ty = y + 46 + idx * 52;
      const bw = 390;
      const bh = 42;
      const hovered = this.isHover(rx, ty, bw, bh);

      ctx.fillStyle = hovered ? '#3B1E0E' : '#231006';
      ctx.beginPath();
      ctx.roundRect(rx, ty, bw, bh, 8);
      ctx.fill();
      ctx.strokeStyle = hovered ? '#FACC15' : '#78350F';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.font = `700 13px ${GUNNY_FONT}`;
      ctx.fillStyle = '#FEF3C7';
      ctx.textAlign = 'left';
      ctx.fillText(tg.label, rx + 14, ty + 26);

      drawGlossyButton(ctx, rx + bw - 82, ty + 6, 70, 30, {
        theme: tg.active ? 'green' : 'slate',
        label: tg.valueText,
        fontSize: 11.5,
        radius: 6
      });
    });
  }

  private renderQuestsTab(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    const leftW = 460;
    drawBeveledPanel(ctx, x, y, leftW, h, { theme: 'parchment', radius: 10, borderWidth: 4 });
    drawOutlinedText(ctx, 'NHIỆM VỤ HÀNG NGÀY', x + leftW / 2, y + 26, {
      font: `800 15px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#7C2D12',
      lineWidth: 3,
      align: 'center'
    });

    const quests = this.store.getQuests();
    quests.forEach((q, idx) => {
      const qy = y + 44 + idx * 82;
      const qx = x + 16;
      const qw = leftW - 32;
      const qh = 72;

      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.roundRect(qx, qy, qw, qh, 8);
      ctx.fill();
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.font = `800 13.5px ${GUNNY_FONT}`;
      ctx.fillStyle = '#451A03';
      ctx.textAlign = 'left';
      ctx.fillText(q.title, qx + 12, qy + 24);

      ctx.font = `700 12px ${GUNNY_FONT}`;
      ctx.fillStyle = '#B45309';
      ctx.fillText(`Tiến độ: ${q.progress} / ${q.target}  •  Thưởng: +${q.rewardGold} Vàng`, qx + 12, qy + 44);

      // Progress bar
      ctx.fillStyle = '#FDE68A';
      ctx.fillRect(qx + 12, qy + 52, 230, 8);
      ctx.fillStyle = '#16A34A';
      ctx.fillRect(qx + 12, qy + 52, 230 * Math.min(1, q.progress / q.target), 8);

      const canClaim = q.progress >= q.target && !q.claimed;
      const btnX = qx + qw - 118;
      const btnY = qy + 18;
      let label = 'CHƯA XONG';
      let theme: 'green' | 'gold' | 'disabled' = 'disabled';
      if (q.claimed) {
        label = 'ĐÃ NHẬN';
      } else if (canClaim) {
        label = 'NHẬN THƯỞNG';
        theme = 'green';
      }
      drawGlossyButton(ctx, btnX, btnY, 106, 36, {
        theme,
        label,
        hovered: canClaim && this.isHover(btnX, btnY, 106, 36),
        fontSize: 11.5,
        radius: 6
      });
    });

    // Bảng tỉ lệ thưởng minh bạch
    ctx.font = `700 11.5px ${GUNNY_FONT}`;
    ctx.fillStyle = '#78350F';
    ctx.textAlign = 'left';
    ctx.fillText('Tỉ lệ thưởng sau trận: Thắng 1,500-4,000 Vàng + 2 Đá + 40% Ngọc; Thua 500 Vàng.', x + 16, y + h - 22);

    // Cột phải: Thành tích xạ thủ
    const rx = x + leftW + 14;
    const rw = w - leftW - 14;
    drawBeveledPanel(ctx, rx, y, rw, h, { theme: 'dark_wood', radius: 10, borderWidth: 4 });
    drawOutlinedText(ctx, 'THÀNH TÍCH XẠ THỦ', rx + rw / 2, y + 26, {
      font: `800 15px ${GUNNY_FONT}`,
      fill: '#FDE047',
      stroke: '#2B180A',
      lineWidth: 3,
      align: 'center'
    });

    const ach = this.store.getAchievements();
    const rows = [
      { label: 'Tổng số trận thắng', val: `${ach.totalWins}` },
      { label: 'Chuỗi thắng hiện tại', val: `${ach.winStreak}` },
      { label: 'Chuỗi thắng cao nhất', val: `${ach.bestWinStreak}` },
      { label: 'Kỷ lục Chí Mạng', val: `${ach.maxCritDamage.toLocaleString()} DMG` },
      { label: 'Tổng số phát bắn trúng', val: `${ach.totalHits}` },
      { label: 'Số lần Cường Hóa', val: `${ach.totalEnhances}` }
    ];

    rows.forEach((r, idx) => {
      const ry = y + 58 + idx * 48;
      ctx.fillStyle = idx % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.2)';
      ctx.beginPath();
      ctx.roundRect(rx + 14, ry - 18, rw - 28, 36, 6);
      ctx.fill();

      ctx.font = `700 13px ${GUNNY_FONT}`;
      ctx.fillStyle = '#FDE68A';
      ctx.textAlign = 'left';
      ctx.fillText(r.label, rx + 24, ry + 5);

      drawOutlinedText(ctx, r.val, rx + rw - 24, ry + 5, {
        font: `800 14px ${GUNNY_NUM_FONT}`,
        fill: '#4ADE80',
        stroke: '#2B180A',
        lineWidth: 2,
        align: 'right'
      });
    });
  }

  private renderKeysTab(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    drawBeveledPanel(ctx, x, y, w, h, { theme: 'parchment', radius: 10, borderWidth: 4 });
    drawOutlinedText(ctx, 'DANH SÁCH PHÍM TẮT ĐIỀU KHIỂN (READ-ONLY)', x + w / 2, y + 28, {
      font: `800 15px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#7C2D12',
      lineWidth: 3,
      align: 'center'
    });

    const binds = [
      ['← / → hoặc A / D', 'Di chuyển trái / phải theo độ dốc địa hình'],
      ['↑ / ↓ hoặc W / S', 'Chỉnh góc bắn trong giới hạn của vũ khí'],
      ['Giữ Space (hoặc giữ nút BẮN)', 'Nạp lực 0–100 và thả ra để khai hỏa'],
      ['Phím 1 – 6', 'Đạo cụ +2, +1, 3 Tia, +50%, +30%, +10%'],
      ['F / Z / X / C', 'Máy bay giấy / Hồi máu / Đạn băng / Tàng hình'],
      ['B / P / H', 'Bật POW (100% Nộ) / Bỏ lượt (Pass) / Về tâm Camera'],
      ['B / R / S / O (ở Sảnh)', 'Mở nhanh Túi Đồ / Tiệm Rèn / Shop / Cài Đặt'],
      ['G / Esc', 'Mở bảng Công Thức Góc / Đóng popup hiện tại']
    ];

    binds.forEach(([k, desc], idx) => {
      const by = y + 52 + idx * 44;
      ctx.fillStyle = idx % 2 === 0 ? 'rgba(180, 83, 9, 0.1)' : 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.roundRect(x + 20, by, w - 40, 36, 6);
      ctx.fill();

      drawOutlinedText(ctx, k, x + 32, by + 23, {
        font: `800 13px ${GUNNY_FONT}`,
        fill: '#FEF08A',
        stroke: '#7C2D12',
        lineWidth: 2.5
      });

      ctx.font = `700 13px ${GUNNY_FONT}`;
      ctx.fillStyle = '#451A03';
      ctx.textAlign = 'left';
      ctx.fillText(desc, x + 280, by + 23);
    });
  }

  public handleClick(screenX: number, screenY: number): boolean {
    const pw = 880;
    const ph = 540;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;

    if (isPointInRect(screenX, screenY, px + pw - 42, py + 12, 30, 30)) {
      this.confirmResetArmed = false;
      return false;
    }

    const tabs: ('settings' | 'quests' | 'keys')[] = ['settings', 'quests', 'keys'];
    for (let i = 0; i < tabs.length; i++) {
      if (isPointInRect(screenX, screenY, px + 24 + i * 180, py + 48, 170, 30)) {
        this.activeTab = tabs[i];
        this.feedbackMessage = '';
        this.confirmResetArmed = false;
        return true;
      }
    }

    const cx = px + 24;
    const cy = py + 84;
    const ch = ph - 106;

    if (this.activeTab === 'settings') {
      const sliderKeys: ('masterVolume' | 'bgmVolume' | 'sfxVolume')[] = ['masterVolume', 'bgmVolume', 'sfxVolume'];
      for (let idx = 0; idx < sliderKeys.length; idx++) {
        const sy = cy + 58 + idx * 54;
        const barX = cx + 20;
        const barY = sy + 6;
        const barW = 340;
        if (isPointInRect(screenX, screenY, barX - 6, barY, barW + 12, 26)) {
          const val = Math.max(0, Math.min(1, Number(((screenX - barX) / barW).toFixed(2))));
          this.store.updateSettings({ [sliderKeys[idx]]: val });
          this.syncSoundVolumes();
          this.feedbackMessage = 'Đã lưu mức âm lượng!';
          this.feedbackColor = '#4ADE80';
          return true;
        }
      }

      const defBtnY = cy + ch - 62;
      if (isPointInRect(screenX, screenY, cx + 20, defBtnY, 165, 38)) {
        this.store.updateSettings(getDefaultSettings());
        this.syncSoundVolumes();
        this.onTouchModeChanged?.();
        this.confirmResetArmed = false;
        this.feedbackMessage = 'Đã khôi phục cài đặt mặc định!';
        this.feedbackColor = '#7DD3FC';
        return true;
      }

      if (isPointInRect(screenX, screenY, cx + 196, defBtnY, 170, 38)) {
        if (!this.confirmResetArmed) {
          this.confirmResetArmed = true;
          this.feedbackMessage = 'Bấm thêm 1 lần nữa để xác nhận XÓA toàn bộ dữ liệu!';
          this.feedbackColor = '#FCA5A5';
        } else {
          this.store.resetProfile();
          this.syncSoundVolumes();
          this.onTouchModeChanged?.();
          this.confirmResetArmed = false;
          this.feedbackMessage = 'Đã đặt lại tài khoản tân thủ!';
          this.feedbackColor = '#4ADE80';
        }
        return true;
      }

      // Click toggles bên phải
      const rx = cx + 410;
      const s = this.store.getSettings();
      const actions: (() => Partial<GameSettings>)[] = [
        () => ({ trajectoryPreview: !s.trajectoryPreview }),
        () => ({ ambientWind: !s.ambientWind }),
        () => ({ screenShake: !s.screenShake }),
        () => ({ reducedMotion: !s.reducedMotion }),
        () => ({ highContrast: !s.highContrast }),
        () => {
          const order: NonNullable<GameSettings['uiMode']>[] = ['auto', 'mobile', 'desktop'];
          const cur = s.uiMode ?? 'auto';
          const next = order[(order.indexOf(cur) + 1) % order.length];
          return { uiMode: next };
        }
      ];

      for (let idx = 0; idx < actions.length; idx++) {
        const ty = cy + 46 + idx * 52;
        if (isPointInRect(screenX, screenY, rx, ty, 390, 42)) {
          this.store.updateSettings(actions[idx]());
          this.onTouchModeChanged?.();
          this.feedbackMessage = 'Đã cập nhật cài đặt!';
          this.feedbackColor = '#4ADE80';
          return true;
        }
      }
    } else if (this.activeTab === 'quests') {
      const quests = this.store.getQuests();
      const leftW = 460;
      for (let idx = 0; idx < quests.length; idx++) {
        const qy = cy + 44 + idx * 82;
        const btnX = cx + 16 + (leftW - 32) - 118;
        const btnY = qy + 18;
        if (isPointInRect(screenX, screenY, btnX, btnY, 106, 36)) {
          const res = this.store.claimQuestReward(quests[idx].id);
          this.feedbackMessage = res.message;
          this.feedbackColor = res.success ? '#4ADE80' : '#FCA5A5';
          if (res.success) this.sounds.playGemProc();
          else this.sounds.playTimerBeep();
          return true;
        }
      }
    }

    return true;
  }
}
