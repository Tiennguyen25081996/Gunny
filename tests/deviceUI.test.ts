import { describe, it, expect } from 'vitest';
import { detectDeviceMode, resolveActiveUIMode } from '../src/ui/DeviceProfile';
import { LobbyUI } from '../src/ui/LobbyUI';
import { MobileLobbyUI } from '../src/ui/mobile/MobileLobbyUI';
import { MobileHUDRenderer } from '../src/ui/mobile/MobileHUDRenderer';
import { Character } from '../src/entities/Character';
import { Terrain } from '../src/world/Terrain';

describe('DeviceProfile & Mobile UI Split (Mobile vs PC)', () => {
  it('detectDeviceMode và resolveActiveUIMode phân biệt đúng Mobile và PC', () => {
    expect(
      detectDeviceMode({
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
        innerWidth: 390,
        coarsePointer: true
      })
    ).toBe('mobile');

    expect(
      detectDeviceMode({
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
        innerWidth: 1440,
        maxTouchPoints: 0,
        coarsePointer: false
      })
    ).toBe('desktop');

    // Touch tablet nhỏ cũng tự nhận mobile ở chế độ auto
    expect(resolveActiveUIMode('auto', { userAgent: '', innerWidth: 768, coarsePointer: true })).toBe('mobile');

    // Người dùng có thể ép giao diện mong muốn trong Settings
    expect(resolveActiveUIMode('desktop', { userAgent: 'Android Mobile', innerWidth: 375 })).toBe('desktop');
    expect(resolveActiveUIMode('mobile', { userAgent: 'Windows NT', innerWidth: 1920 })).toBe('mobile');
  });

  it('MobileLobbyUI điều khiển đúng hitbox lớn và dùng chung LobbyConfig với PC', () => {
    const pcLobby = new LobbyUI();
    const mobileLobby = new MobileLobbyUI(pcLobby.config);

    // Chuyển chế độ sang pve_boss bằng nút ▶ ở cột 1 (cardY=184, row y=184+78=262, rightBtnX=40+334-60=314)
    expect(mobileLobby.handleClick(340, 290, 1200)).toBe('handled');
    expect(pcLobby.config.mode).toBe('pve_boss');

    // Chuyển bản đồ thứ 2 (Đảo Gà): col3X = 20+374+19+374+19 = 806, my = 184+62+96 = 342
    expect(mobileLobby.handleClick(850, 360, 1200)).toBe('handled');
    expect(pcLobby.config.mapId).toBe('chicken_island');

    // Click nút menu hàng ngang đầu tiên (Túi đồ) và nút cuối (Cài đặt)
    expect(mobileLobby.handleClick(60, 130, 1200)).toBe('inventory');
    expect(mobileLobby.handleClick(1120, 130, 1200)).toBe('settings');

    // Click nút BẮT ĐẦU CHIẾN ĐẤU siêu to ở giữa đáy
    expect(mobileLobby.handleClick(600, 630, 1200)).toBe('start');
  });

  it('MobileHUDRenderer xử lý D-pad, thanh lực, khay đạo cụ và nút BẮN lớn', () => {
    const terrain = new Terrain(2000, 1000);
    const char = new Character('p1', 'MobileGunner', 1, '#ef4444', 300, 'bazooka', terrain);
    const mobHud = new MobileHUDRenderer();
    const by = 700 - 146; // 554

    expect(mobHud.handleClickHUD(40, by + 35, char)?.action).toBe('move_left');
    expect(mobHud.handleClickHUD(110, by + 35, char)?.action).toBe('move_right');
    expect(mobHud.handleClickHUD(40, by + 100, char)?.action).toBe('angle_up');
    expect(mobHud.handleClickHUD(110, by + 100, char)?.action).toBe('angle_down');

    // Thanh lực ở midX=266, midW=520 => 526 là 50%
    const pwr = mobHud.handleClickHUD(526, by + 60, char);
    expect(pwr?.action).toBe('power_set');
    expect(pwr?.powerValue).toBe(50);

    // Mở khay đạo cụ và chọn item đầu tiên (plus_two)
    expect(mobHud.drawerOpen).toBe(false);
    mobHud.handleClickHUD(320, by + 110, char);
    expect(mobHud.drawerOpen).toBe(true);
    const itemClick = mobHud.handleClickHUD(280, by - 40, char);
    expect(itemClick?.action).toBe('item');
    expect(itemClick?.itemId).toBe('plus_two');

    // Nút BẮN khổng lồ bên phải dưới
    expect(mobHud.handleClickHUD(1000, by + 60, char)?.action).toBe('shoot');
    expect(mobHud.handleClickHUD(50, 30, char)?.action).toBe('exit_lobby');
  });
});
