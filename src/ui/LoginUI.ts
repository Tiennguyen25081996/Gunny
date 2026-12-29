import { drawScene } from './SceneArt';
import { drawStage } from './GearTheme';
import { WeaponId } from '../types/game';
import { WEAPONS_DATA } from '../data/weapons';
import { PlayerStore } from '../systems/PlayerStore';
import { UIAssetManager } from './uiAssets';
import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT } from '../physics/constants';
import {
  GUNNY_FONT,
  GUNNY_NUM_FONT,
  isPointInRect,
  drawBeveledPanel,
  drawRibbonBanner,
  drawGlossyButton,
  drawOutlinedText,
  drawChibiGunner,
  drawGunnyChicken
} from './GunnyTheme';

const STARTER_WEAPONS: WeaponId[] = ['bazooka', 'brick', 'thunder', 'fridge', 'boomerang'];

/**
 * LoginUI.ts - Màn hình Đăng Nhập Tài Khoản Gunner (Phân rõ danh tính từng Tab/Máy & Phe ưu tiên):
 * - Nhập Tên Nhân Vật (2-16 ký tự) hoặc chọn nhanh Tài Khoản đã lưu trên máy.
 * - Chọn Phe Ưu Tiên (Đội Đỏ vs Đội Xanh) + Vũ Khí khởi đầu.
 * - Mỗi Tab lưu session độc lập qua sessionStorage giúp 2 Tab / 2 Máy không bị trùng nhân vật khi đấu Phòng Chơi Chung.
 */
export class LoginUI {
  private store: PlayerStore;
  private assetManager: UIAssetManager;

  public draftName: string;
  public activeAuthTab: 'login' | 'register' = 'login';
  public selectedTeam: 1 | 2;
  public selectedWeapon: WeaponId = 'bazooka';
  public errorMessage: string = '';
  public hoverX: number = -1;
  public hoverY: number = -1;
  public onRequestNameModal?: () => void;
  public onRequestAuthModal?: (mode: 'login' | 'register') => void;
  public onRequestGoogleAuth?: () => void;
  public onLoginSuccess?: (preferredTeam: 1 | 2, weaponId: WeaponId) => void;

  constructor() {
    this.store = PlayerStore.getInstance();
    this.assetManager = UIAssetManager.getInstance();
    this.draftName = this.store.profile.name || 'Gunner Dũng Cảm';
    this.selectedTeam = this.store.profile.preferredTeam ?? 1;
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
    const ph = 520;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2 + 12;
    return isPointInRect(x, y, px, py, pw, ph);
  }

  public submitLogin(): boolean {
    const res = this.store.loginAccount(this.draftName, this.selectedTeam, this.selectedWeapon);
    if (!res.success) {
      this.errorMessage = res.message;
      return false;
    }
    this.errorMessage = '';
    this.onLoginSuccess?.(this.selectedTeam, this.selectedWeapon);
    return true;
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();

    // Nền trời Quảng Trường Gunny ban ngày
    const sky = ctx.createLinearGradient(0, 0, 0, VIEWPORT_HEIGHT);
    sky.addColorStop(0, '#0284C7');
    sky.addColorStop(0.58, '#7DD3FC');
    sky.addColorStop(1, '#FEF08A');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

    // Mặt đất gạch vàng
    ctx.fillStyle = '#92400E';
    ctx.fillRect(0, VIEWPORT_HEIGHT - 110, VIEWPORT_WIDTH, 110);
    ctx.fillStyle = '#D97706';
    ctx.fillRect(0, VIEWPORT_HEIGHT - 110, VIEWPORT_WIDTH, 8);
    drawScene(ctx, 'chicken_island', VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

    const pw = 880;
    const ph = 520;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2 + 12;

    drawBeveledPanel(ctx, px, py, pw, ph, { theme: 'wood', radius: 16, rivets: true, borderWidth: 7 });
    drawRibbonBanner(ctx, px + pw / 2, py - 18, 460, 48, 'GUNNY CLASSIC • ĐĂNG NHẬP XẠ THỦ', 'red');
    drawGunnyChicken(ctx, px + 76, py + 44, 0.72);

    // CỘT TRÁI: Form đăng nhập & chọn phe / vũ khí
    const lx = px + 26;
    const ly = py + 58;
    const lw = 490;
    const lh = ph - 84;
    drawBeveledPanel(ctx, lx, ly, lw, lh, { theme: 'dark_wood', radius: 12, borderWidth: 4 });

    // 2 Tab chuyển chế độ rõ ràng: ĐĂNG NHẬP vs TẠO TÀI KHOẢN
    const tabW = (lw - 44) / 2;
    drawGlossyButton(ctx, lx + 18, ly + 8, tabW, 28, {
      theme: this.activeAuthTab === 'login' ? 'gold' : 'slate',
      label: 'ĐĂNG NHẬP',
      hovered: this.isHover(lx + 18, ly + 8, tabW, 28),
      fontSize: 12,
      radius: 6
    });
    drawGlossyButton(ctx, lx + 26 + tabW, ly + 8, tabW, 28, {
      theme: this.activeAuthTab === 'register' ? 'gold' : 'slate',
      label: 'TẠO TÀI KHOẢN',
      hovered: this.isHover(lx + 26 + tabW, ly + 8, tabW, 28),
      fontSize: 12,
      radius: 6
    });

    // Ô tên nhân vật (Click để mở input nhập)
    const nameBoxX = lx + 18;
    const nameBoxY = ly + 40;
    const nameBoxW = lw - 36;
    const nameBoxH = 48;
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.roundRect(nameBoxX, nameBoxY, nameBoxW, nameBoxH, 8);
    ctx.fill();
    ctx.strokeStyle = this.isHover(nameBoxX, nameBoxY, nameBoxW, nameBoxH) ? '#38BDF8' : '#D97706';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.font = `800 18px ${GUNNY_FONT}`;
    ctx.fillStyle = '#451A03';
    ctx.textAlign = 'left';
    ctx.fillText(this.draftName || 'Nhập tên xạ thủ...', nameBoxX + 14, nameBoxY + 30);

    drawGlossyButton(ctx, nameBoxX + nameBoxW - 110, nameBoxY + 7, 100, 34, {
      theme: 'blue',
      label: 'NHẬP TÊN',
      hovered: this.isHover(nameBoxX + nameBoxW - 110, nameBoxY + 7, 100, 34),
      fontSize: 12,
      radius: 6
    });

    // 2. Chọn Phe Ưu Tiên (Phân rõ ĐỊCH / TA)
    drawOutlinedText(ctx, '2. CHỌN PHE CHIẾN ĐẤU ƯU TIÊN (PHÂN BIỆT ĐỊCH - TA)', lx + 18, ly + 114, {
      font: `800 13px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 2.5
    });

    const teamBtnW = (lw - 48) / 2;
    drawGlossyButton(ctx, lx + 18, ly + 126, teamBtnW, 56, {
      theme: this.selectedTeam === 1 ? 'red' : 'slate',
      label: this.selectedTeam === 1 ? '✓ PHE ĐỎ (ĐỘI 1)' : 'PHE ĐỎ (ĐỘI 1)',
      hovered: this.isHover(lx + 18, ly + 126, teamBtnW, 56),
      fontSize: 14,
      radius: 8
    });
    drawGlossyButton(ctx, lx + 30 + teamBtnW, ly + 126, teamBtnW, 56, {
      theme: this.selectedTeam === 2 ? 'blue' : 'slate',
      label: this.selectedTeam === 2 ? '✓ PHE XANH (ĐỘI 2)' : 'PHE XANH (ĐỘI 2)',
      hovered: this.isHover(lx + 30 + teamBtnW, ly + 126, teamBtnW, 56),
      fontSize: 14,
      radius: 8
    });

    // 3. Chọn Vũ Khí Khởi Đầu
    drawOutlinedText(ctx, '3. VŨ KHÍ TÂN THỦ (CHO TÀI KHOẢN MỚI)', lx + 18, ly + 206, {
      font: `800 13px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 2.5
    });

    STARTER_WEAPONS.forEach((wId, idx) => {
      const wx = lx + 18 + idx * 92;
      const wy = ly + 218;
      const sel = this.selectedWeapon === wId;
      ctx.fillStyle = sel ? 'rgba(250, 204, 21, 0.25)' : '#1E1008';
      ctx.beginPath();
      ctx.roundRect(wx, wy, 84, 74, 8);
      ctx.fill();
      ctx.strokeStyle = sel ? '#FACC15' : '#78350F';
      ctx.lineWidth = sel ? 2.6 : 1.4;
      ctx.stroke();

      this.assetManager.drawIcon(ctx, `weapon_${wId}`, wx + 18, wy + 6, 48, 48);
      ctx.font = `700 10.5px ${GUNNY_FONT}`;
      ctx.fillStyle = sel ? '#FEF08A' : '#E2E8F0';
      ctx.textAlign = 'center';
      ctx.fillText(WEAPONS_DATA[wId].name.slice(0, 10), wx + 42, wy + 66);
    });

    // Nút ĐĂNG KÝ / ĐĂNG NHẬP BẰNG GOOGLE
    if (this.onRequestGoogleAuth || this.onRequestAuthModal) {
      drawGlossyButton(ctx, lx + 18, ly + 306, lw - 36, 44, {
        theme: 'gold',
        label: 'G  ĐĂNG KÝ / ĐĂNG NHẬP BẰNG GOOGLE',
        hovered: this.isHover(lx + 18, ly + 306, lw - 36, 44),
        fontSize: 13.5,
        radius: 9
      });
    }

    // Nút ĐĂNG NHẬP BẢO MẬT & TẠO TÀI KHOẢN MỚI
    if (this.onRequestAuthModal) {
      drawGlossyButton(ctx, lx + 18, ly + lh - 68, 218, 54, {
        theme: 'green',
        label: 'ĐĂNG NHẬP (MẬT KHẨU)',
        hovered: this.isHover(lx + 18, ly + lh - 68, 218, 54),
        fontSize: 13.5,
        radius: 10
      });
      drawGlossyButton(ctx, lx + 246, ly + lh - 68, lw - 264, 54, {
        theme: 'blue',
        label: 'TẠO TÀI KHOẢN MỚI',
        hovered: this.isHover(lx + 246, ly + lh - 68, lw - 264, 54),
        fontSize: 13.5,
        radius: 10
      });
    } else {
      drawGlossyButton(ctx, lx + 18, ly + lh - 68, lw - 36, 54, {
        theme: 'green',
        label: 'ĐĂNG NHẬP & VÀO SẢNH CHIẾN ĐẤU',
        hovered: this.isHover(lx + 18, ly + lh - 68, lw - 36, 54),
        fontSize: 16.5,
        radius: 10
      });
    }

    // CỘT PHẢI: Xem trước Chibi theo phe + Danh sách tài khoản đã lưu trên máy
    const rx = lx + lw + 16;
    const rw = pw - 52 - lw - 16;
    drawStage(ctx, rx, ly, rw, 198);
    drawOutlinedText(
      ctx,
      this.selectedTeam === 1 ? 'ĐẠI DIỆN PHE ĐỎ (BẠN)' : 'ĐẠI DIỆN PHE XANH (BẠN)',
      rx + rw / 2,
      ly + 24,
      {
        font: `800 13.5px ${GUNNY_FONT}`,
        fill: '#FEF08A',
        stroke: '#2B180A',
        lineWidth: 2.5,
        align: 'center'
      }
    );

    const breath = Math.sin(Date.now() / 320) * 2.5;
    drawChibiGunner(ctx, {
      x: rx + rw / 2,
      y: ly + 116 + breath,
      scale: 1.95,
      facing: this.selectedTeam === 1 ? 1 : -1,
      team: this.selectedTeam,
      weaponId: this.selectedWeapon,
      enhanceLevel: 7,
      hasHat: true,
      hasCloth: true,
      hasWing: true,
      expression: 'happy',
      assetManager: this.assetManager
    });

    // Tài khoản đã lưu trên máy
    const accY = ly + 208;
    const accH = lh - 208;
    drawBeveledPanel(ctx, rx, accY, rw, accH, { theme: 'parchment', radius: 12, borderWidth: 4 });
    drawOutlinedText(ctx, 'TÀI KHOẢN ĐÃ LƯU TRÊN MÁY', rx + rw / 2, accY + 22, {
      font: `800 12.5px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#7C2D12',
      lineWidth: 2.8,
      align: 'center'
    });

    const saved = this.store.listSavedAccounts();
    if (saved.length === 0) {
      ctx.font = `700 12px ${GUNNY_FONT}`;
      ctx.fillStyle = '#78350F';
      ctx.textAlign = 'center';
      ctx.fillText('Chưa có tài khoản cũ. Nhập tên bên trái để tạo!', rx + rw / 2, accY + 110);
    } else {
      saved.slice(0, 4).forEach((acc, idx) => {
        const ay = accY + 38 + idx * 44;
        const hovered = this.isHover(rx + 12, ay, rw - 24, 38);
        ctx.fillStyle = hovered ? '#FDE68A' : '#FEF3C7';
        ctx.beginPath();
        ctx.roundRect(rx + 12, ay, rw - 24, 38, 7);
        ctx.fill();
        ctx.strokeStyle = acc.preferredTeam === 1 ? '#EF4444' : '#3B82F6';
        ctx.lineWidth = hovered ? 2.2 : 1.4;
        ctx.stroke();

        ctx.font = `800 12px ${GUNNY_FONT}`;
        ctx.fillStyle = '#451A03';
        ctx.textAlign = 'left';
        ctx.fillText(acc.name, rx + 22, ay + 24);

        ctx.font = `800 11px ${GUNNY_NUM_FONT}`;
        ctx.fillStyle = '#0369A1';
        ctx.textAlign = 'right';
        ctx.fillText(`Lv.${acc.level} • ${acc.cp.toLocaleString()} LC`, rx + rw - 22, ay + 24);
      });
    }

    if (this.errorMessage) {
      drawOutlinedText(ctx, this.errorMessage, px + pw / 2, py + ph - 12, {
        font: `800 13px ${GUNNY_FONT}`,
        fill: '#FCA5A5',
        stroke: '#2B180A',
        lineWidth: 2.5,
        align: 'center'
      });
    }

    ctx.restore();
  }

  public handleClick(screenX: number, screenY: number): boolean {
    const pw = 880;
    const ph = 520;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2 + 12;

    const lx = px + 26;
    const ly = py + 58;
    const lw = 490;
    const lh = ph - 84;

    // Click 2 Tab ĐĂNG NHẬP / TẠO TÀI KHOẢN
    const tabW = (lw - 44) / 2;
    if (isPointInRect(screenX, screenY, lx + 18, ly + 8, tabW, 28)) {
      this.activeAuthTab = 'login';
      this.onRequestAuthModal?.('login');
      return true;
    }
    if (isPointInRect(screenX, screenY, lx + 26 + tabW, ly + 8, tabW, 28)) {
      this.activeAuthTab = 'register';
      this.onRequestAuthModal?.('register');
      return true;
    }

    // Click vào ô nhập tên
    if (isPointInRect(screenX, screenY, lx + 18, ly + 40, lw - 36, 48)) {
      if (this.onRequestAuthModal) {
        this.onRequestAuthModal(this.activeAuthTab);
      } else {
        this.onRequestNameModal?.();
      }
      return true;
    }

    // Chọn Phe Đỏ / Xanh
    const teamBtnW = (lw - 48) / 2;
    if (isPointInRect(screenX, screenY, lx + 18, ly + 126, teamBtnW, 56)) {
      this.selectedTeam = 1;
      return true;
    }
    if (isPointInRect(screenX, screenY, lx + 30 + teamBtnW, ly + 126, teamBtnW, 56)) {
      this.selectedTeam = 2;
      return true;
    }

    // Chọn vũ khí khởi đầu
    for (let idx = 0; idx < STARTER_WEAPONS.length; idx++) {
      const wx = lx + 18 + idx * 92;
      const wy = ly + 218;
      if (isPointInRect(screenX, screenY, wx, wy, 84, 74)) {
        this.selectedWeapon = STARTER_WEAPONS[idx];
        return true;
      }
    }

    // Click nút GOOGLE OAUTH
    if (this.onRequestGoogleAuth && isPointInRect(screenX, screenY, lx + 18, ly + 306, lw - 36, 44)) {
      this.onRequestGoogleAuth();
      return true;
    }

    // Click nút ĐĂNG NHẬP / TẠO TÀI KHOẢN
    if (this.onRequestAuthModal) {
      if (isPointInRect(screenX, screenY, lx + 18, ly + lh - 68, 218, 54)) {
        this.onRequestAuthModal('login');
        return true;
      }
      if (isPointInRect(screenX, screenY, lx + 246, ly + lh - 68, lw - 264, 54)) {
        this.onRequestAuthModal('register');
        return true;
      }
    } else if (isPointInRect(screenX, screenY, lx + 18, ly + lh - 68, lw - 36, 54)) {
      return !this.submitLogin();
    }

    // Click nhanh vào Tài khoản đã lưu
    const rx = lx + lw + 16;
    const rw = pw - 52 - lw - 16;
    const accY = ly + 208;
    const saved = this.store.listSavedAccounts();
    for (let idx = 0; idx < Math.min(4, saved.length); idx++) {
      const ay = accY + 38 + idx * 44;
      if (isPointInRect(screenX, screenY, rx + 12, ay, rw - 24, 38)) {
        this.draftName = saved[idx].name;
        this.selectedTeam = saved[idx].preferredTeam;
        if (this.onRequestAuthModal) {
          this.onRequestAuthModal('login');
          return true;
        }
        return !this.submitLogin();
      }
    }

    return true;
  }
}
