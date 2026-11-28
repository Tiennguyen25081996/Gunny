import { Character } from '../../entities/Character';
import { WindState, GamePhase, ItemId } from '../../types/game';
import { Terrain } from '../../world/Terrain';
import { Camera } from '../../core/Camera';
import { ITEMS_DATA } from '../../data/items';
import { TurnComboState } from '../../systems/ItemSystem';
import { UIAssetManager } from '../uiAssets';
import { HUDActionResult, BattleLogEntry } from '../HUDRenderer';
import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT, MAP_WIDTH, MAP_HEIGHT } from '../../physics/constants';
import {
  GUNNY_FONT,
  GUNNY_NUM_FONT,
  isPointInRect,
  drawBeveledPanel,
  drawGlossyButton,
  drawOutlinedText
} from '../GunnyTheme';

const MOBILE_ITEM_LIST: ItemId[] = [
  'plus_two',
  'plus_one',
  'three_way',
  'dmg_50',
  'airplane',
  'heal',
  'freeze',
  'invis'
];

/**
 * MobileHUDRenderer.ts - HUD chiến đấu dành riêng cho Mobile:
 * - Nút bấm cảm ứng lớn (56..118px), bố cục chia tay trái (Di chuyển/Góc) & tay phải (Đạo cụ/POW/Pass/Bắn).
 * - Khay đạo cụ bấm mở/đóng không che sân đấu khi đang ngắm bắn.
 */
export class MobileHUDRenderer {
  private assetManager: UIAssetManager;
  public drawerOpen: boolean = false;
  public hoverX: number = -1;
  public hoverY: number = -1;
  private toastText: string = '';
  private toastColor: string = '#FEF08A';
  private toastUntil: number = 0;

  constructor() {
    this.assetManager = UIAssetManager.getInstance();
  }

  public showToast(text: string, color: string = '#FCA5A5', durationMs: number = 1600): void {
    this.toastText = text;
    this.toastColor = color;
    this.toastUntil = Date.now() + durationMs;
  }

  public setHover(x: number, y: number): void {
    this.hoverX = x;
    this.hoverY = y;
  }

  public isPointInteractive(x: number, y: number): boolean {
    if (isPointInRect(x, y, 16, 14, 180, 44)) return true;
    if (isPointInRect(x, y, VIEWPORT_WIDTH - 200, 14, 186, 126)) return true;
    if (this.drawerOpen && isPointInRect(x, y, 240, VIEWPORT_HEIGHT - 224, 720, 68)) return true;
    return y >= VIEWPORT_HEIGHT - 146;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    activeChar: Character,
    characters: Character[],
    _turnOrder: Character[],
    wind: WindState,
    turnTimer: number,
    phase: GamePhase,
    chargingPower: number,
    combo: TurnComboState,
    terrain: Terrain,
    camera: Camera,
    _turnBannerTimer?: number,
    _battleLogs?: BattleLogEntry[],
    isMuted: boolean = false,
    viewerTeam: 1 | 2 = 1
  ): void {
    ctx.save();

    // 1. Top Bar Mobile: Nút Thoát/Loa bên trái, Gió & Đồng hồ ở giữa, Minimap + Focus bên phải
    drawGlossyButton(ctx, 16, 14, 88, 38, { theme: 'red', label: 'THOÁT', fontSize: 13, radius: 8 });
    drawGlossyButton(ctx, 112, 14, 88, 38, {
      theme: isMuted ? 'slate' : 'blue',
      label: isMuted ? 'MỞ LOA' : 'TẮT LOA',
      fontSize: 12,
      radius: 8
    });

    // Hai thanh máu gọn to trên Top phân rõ Phe Ta (Trái) & Phe Địch (Phải)
    const myTeamChars = characters.filter((c) => c.team === viewerTeam);
    const enemyTeamChars = characters.filter((c) => c.team !== viewerTeam);
    this.renderTeamHPBar(ctx, 16, 60, 260, 'PHE TA (BẠN)', '#22C55E', myTeamChars);
    this.renderTeamHPBar(ctx, VIEWPORT_WIDTH - 210 - 270, 60, 260, 'PHE ĐỊCH', '#EF4444', enemyTeamChars);

    // Khiên gió + đồng hồ lớn giữa
    drawBeveledPanel(ctx, VIEWPORT_WIDTH / 2 - 110, 10, 220, 68, { theme: 'wood', radius: 12, borderWidth: 4 });
    const dirArrow = wind.direction === 1 ? '➔' : '⬅';
    drawOutlinedText(ctx, `GIÓ ${wind.speed.toFixed(1)} ${dirArrow}`, VIEWPORT_WIDTH / 2, 34, {
      font: `800 18px ${GUNNY_NUM_FONT}`,
      fill: '#FEF08A',
      stroke: '#2B180A',
      lineWidth: 3,
      align: 'center'
    });
    drawOutlinedText(ctx, `${Math.ceil(turnTimer)}s • ${activeChar.name}`, VIEWPORT_WIDTH / 2, 60, {
      font: `800 14px ${GUNNY_FONT}`,
      fill: turnTimer <= 5 ? '#FCA5A5' : '#7DD3FC',
      stroke: '#2B180A',
      lineWidth: 2.5,
      align: 'center'
    });

    // Minimap + Nút Về Tâm to
    const mmW = 186;
    const mmH = 92;
    const mmX = VIEWPORT_WIDTH - mmW - 14;
    const mmY = 12;
    drawBeveledPanel(ctx, mmX - 4, mmY - 4, mmW + 8, mmH + 8, { theme: 'wood', radius: 8, borderWidth: 4 });
    ctx.fillStyle = '#0B132B';
    ctx.fillRect(mmX, mmY, mmW, mmH);
    ctx.drawImage(terrain.getCanvas(), mmX, mmY, mmW, mmH);
    characters.forEach((c) => {
      if (!c.isAlive) return;
      ctx.beginPath();
      ctx.arc(mmX + (c.x / MAP_WIDTH) * mmW, mmY + (c.y / MAP_HEIGHT) * mmH, 3.8, 0, Math.PI * 2);
      ctx.fillStyle = c.team === viewerTeam ? '#22C55E' : '#EF4444';
      ctx.fill();
    });
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(
      mmX + (camera.x / MAP_WIDTH) * mmW,
      mmY + (camera.y / MAP_HEIGHT) * mmH,
      (VIEWPORT_WIDTH / MAP_WIDTH) * mmW,
      (VIEWPORT_HEIGHT / MAP_HEIGHT) * mmH
    );

    drawGlossyButton(ctx, mmX, mmY + mmH + 8, mmW, 34, {
      theme: 'orange',
      label: 'VỀ VỊ TRÍ CỦA TÔI',
      fontSize: 12.5,
      radius: 7
    });

    // 2. Bottom Mobile Touch HUD
    if (phase !== 'lobby' && phase !== 'game_over') {
      const by = VIEWPORT_HEIGHT - 146;
      drawBeveledPanel(ctx, 0, by, VIEWPORT_WIDTH, 146, { theme: 'wood', radius: 0, borderWidth: 4 });

      // D-Pad lớn bên trái (◀ ▶ ▲ ▼)
      drawGlossyButton(ctx, 18, by + 16, 62, 54, { theme: 'slate', label: '◀', fontSize: 22, radius: 10 });
      drawGlossyButton(ctx, 90, by + 16, 62, 54, { theme: 'slate', label: '▶', fontSize: 22, radius: 10 });
      drawGlossyButton(ctx, 18, by + 78, 62, 54, { theme: 'blue', label: '▲', fontSize: 22, radius: 10 });
      drawGlossyButton(ctx, 90, by + 78, 62, 54, { theme: 'blue', label: '▼', fontSize: 22, radius: 10 });

      // Ô hiển thị Góc bắn lớn
      drawBeveledPanel(ctx, 162, by + 20, 88, 108, { theme: 'dark_wood', radius: 10, borderWidth: 3 });
      drawOutlinedText(ctx, `${Math.round(activeChar.weaponAngle)}°`, 206, by + 68, {
        font: `800 28px ${GUNNY_NUM_FONT}`,
        fill: '#FEF08A',
        stroke: '#2B180A',
        lineWidth: 3.5,
        align: 'center'
      });
      drawOutlinedText(ctx, 'GÓC', 206, by + 104, {
        font: `800 13px ${GUNNY_FONT}`,
        fill: '#BAE6FD',
        stroke: '#2B180A',
        lineWidth: 2,
        align: 'center'
      });

      // Khu giữa: Thể lực + Thanh lực lớn + Nút mở Khay Đạo Cụ
      const midX = 266;
      const midW = 520;
      const stamRatio = Math.max(0, activeChar.stamina / activeChar.maxStamina);
      ctx.fillStyle = '#090D16';
      ctx.fillRect(midX, by + 18, midW, 18);
      ctx.fillStyle = '#0EA5E9';
      ctx.fillRect(midX, by + 18, midW * stamRatio, 18);
      drawOutlinedText(ctx, `THỂ LỰC: ${Math.round(activeChar.stamina)}/${activeChar.maxStamina}`, midX + 8, by + 31, {
        font: `800 12px ${GUNNY_FONT}`,
        fill: '#FFFFFF',
        stroke: '#0F172A',
        lineWidth: 2
      });

      // Thanh lực chạm trực tiếp (h = 34px)
      const activePwr = phase === 'charging' ? chargingPower : activeChar.lastPower ?? 0;
      ctx.fillStyle = '#090D16';
      ctx.fillRect(midX, by + 44, midW, 34);
      const pGrad = ctx.createLinearGradient(midX, 0, midX + midW, 0);
      pGrad.addColorStop(0, '#22C55E');
      pGrad.addColorStop(0.55, '#FACC15');
      pGrad.addColorStop(1, '#EF4444');
      ctx.fillStyle = pGrad;
      ctx.fillRect(midX, by + 44, midW * (Math.max(0, Math.min(100, activePwr)) / 100), 34);
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      ctx.strokeRect(midX, by + 44, midW, 34);
      drawOutlinedText(ctx, `LỰC: ${Math.round(activePwr)} / 100 (Chạm thanh hoặc giữ BẮN)`, midX + midW / 2, by + 65, {
        font: `800 13.5px ${GUNNY_FONT}`,
        fill: '#FFFFFF',
        stroke: '#2B180A',
        lineWidth: 2.5,
        align: 'center'
      });

      // Hàng nút Đạo Cụ / POW / PASS lớn
      drawGlossyButton(ctx, midX, by + 88, 220, 46, {
        theme: this.drawerOpen ? 'gold' : 'blue',
        label: this.drawerOpen ? 'ĐÓNG KHAY ĐẠO CỤ ▼' : `ĐẠO CỤ (${combo.usedItems.length} ĐÃ BẬT) ▲`,
        fontSize: 13.5,
        radius: 9
      });
      const canPow = activeChar.rage >= 100;
      drawGlossyButton(ctx, midX + 232, by + 88, 138, 46, {
        theme: canPow ? 'red' : 'disabled',
        label: `POW (${Math.round(activeChar.rage)}%)`,
        fontSize: 14,
        radius: 9
      });
      drawGlossyButton(ctx, midX + 382, by + 88, 138, 46, {
        theme: 'orange',
        label: 'BỎ LƯỢT',
        fontSize: 14,
        radius: 9
      });

      // Nút BẮN khổng lồ góc phải dưới
      drawGlossyButton(ctx, VIEWPORT_WIDTH - 388, by + 16, 368, 116, {
        theme: phase === 'charging' ? 'gold' : 'red',
        label: phase === 'charging' ? `ĐANG NẠP ${Math.round(chargingPower)}%` : 'GIỮ ĐỂ NẠP & THẢ BẮN',
        fontSize: 21,
        radius: 14
      });

      // Khay 8 Đạo cụ lớn nổi ngay phía trên thanh lực khi bấm mở
      if (this.drawerOpen) {
        const dy = by - 76;
        drawBeveledPanel(ctx, 240, dy, 720, 68, { theme: 'dark_wood', radius: 10, borderWidth: 4 });
        MOBILE_ITEM_LIST.forEach((id, idx) => {
          const it = ITEMS_DATA[id];
          const ix = 252 + idx * 88;
          const used = combo.usedItems.includes(id);
          const enough = activeChar.stamina >= it.staminaCost;
          let theme: 'gold' | 'green' | 'disabled' = 'green';
          if (used) theme = 'gold';
          else if (!enough) theme = 'disabled';
          let iconKey: string = id;
          if (id === 'freeze') iconKey = 'ice_bullet';
          else if (id === 'invis') iconKey = 'stealth';
          drawGlossyButton(ctx, ix, dy + 10, 80, 48, {
            theme,
            label: it.iconText,
            iconKey,
            assetManager: this.assetManager,
            fontSize: 12,
            radius: 8
          });
        });
      }

      this.renderToast(ctx);
    }

    ctx.restore();
  }

  private renderTeamHPBar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    title: string,
    color: string,
    chars: Character[]
  ): void {
    const totalHp = chars.reduce((s, c) => s + Math.max(0, c.hp), 0);
    const totalMax = Math.max(1, chars.reduce((s, c) => s + c.maxHp, 0));
    const ratio = Math.max(0, Math.min(1, totalHp / totalMax));
    drawBeveledPanel(ctx, x, y, w, 38, { theme: 'dark_wood', radius: 8, borderWidth: 3 });
    ctx.fillStyle = color;
    ctx.fillRect(x + 8, y + 18, (w - 16) * ratio, 12);
    drawOutlinedText(ctx, `${title}: ${Math.round(totalHp)}/${totalMax}`, x + 10, y + 14, {
      font: `800 11.5px ${GUNNY_FONT}`,
      fill: '#FEF3C7',
      stroke: '#0F172A',
      lineWidth: 2
    });
  }

  private renderToast(ctx: CanvasRenderingContext2D): void {
    const remaining = this.toastUntil - Date.now();
    if (remaining <= 0 || !this.toastText) return;
    ctx.save();
    drawBeveledPanel(ctx, VIEWPORT_WIDTH / 2 - 220, VIEWPORT_HEIGHT - 210, 440, 36, {
      theme: 'dark_wood',
      radius: 8,
      borderWidth: 3
    });
    drawOutlinedText(ctx, this.toastText, VIEWPORT_WIDTH / 2, VIEWPORT_HEIGHT - 191, {
      font: `800 14px ${GUNNY_FONT}`,
      fill: this.toastColor,
      stroke: '#2B180A',
      lineWidth: 2.5,
      align: 'center',
      baseline: 'middle'
    });
    ctx.restore();
  }

  public handleClickHUD(screenX: number, screenY: number, _char: Character): HUDActionResult | null {
    if (isPointInRect(screenX, screenY, 16, 14, 88, 38)) return { action: 'exit_lobby' };
    if (isPointInRect(screenX, screenY, 112, 14, 88, 38)) return { action: 'mute' };

    const mmW = 186;
    const mmH = 92;
    const mmX = VIEWPORT_WIDTH - mmW - 14;
    const mmY = 12;
    if (isPointInRect(screenX, screenY, mmX, mmY + mmH + 8, mmW, 34)) {
      return { action: 'focus_active' };
    }

    const by = VIEWPORT_HEIGHT - 146;
    if (this.drawerOpen && isPointInRect(screenX, screenY, 240, by - 76, 720, 68)) {
      for (let idx = 0; idx < MOBILE_ITEM_LIST.length; idx++) {
        const ix = 252 + idx * 88;
        if (isPointInRect(screenX, screenY, ix, by - 66, 80, 48)) {
          return { action: 'item', itemId: MOBILE_ITEM_LIST[idx] };
        }
      }
      return null;
    }

    if (screenY < by) return null;

    if (isPointInRect(screenX, screenY, 18, by + 16, 62, 54)) return { action: 'move_left' };
    if (isPointInRect(screenX, screenY, 90, by + 16, 62, 54)) return { action: 'move_right' };
    if (isPointInRect(screenX, screenY, 18, by + 78, 62, 54)) return { action: 'angle_up' };
    if (isPointInRect(screenX, screenY, 90, by + 78, 62, 54)) return { action: 'angle_down' };

    const midX = 266;
    const midW = 520;
    if (isPointInRect(screenX, screenY, midX, by + 44, midW, 34)) {
      const pct = Math.max(5, Math.min(100, Math.round(((screenX - midX) / midW) * 100)));
      return { action: 'power_set', powerValue: pct };
    }

    if (isPointInRect(screenX, screenY, midX, by + 88, 220, 46)) {
      this.drawerOpen = !this.drawerOpen;
      return null;
    }
    if (isPointInRect(screenX, screenY, midX + 232, by + 88, 138, 46)) return { action: 'pow' };
    if (isPointInRect(screenX, screenY, midX + 382, by + 88, 138, 46)) return { action: 'pass' };

    if (isPointInRect(screenX, screenY, VIEWPORT_WIDTH - 388, by + 16, 368, 116)) {
      return { action: 'shoot' };
    }

    return null;
  }
}
