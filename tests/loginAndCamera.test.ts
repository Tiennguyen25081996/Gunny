import { describe, it, expect, beforeEach } from 'vitest';
import { PlayerStore } from '../src/systems/PlayerStore';
import { LoginUI } from '../src/ui/LoginUI';
import { Camera } from '../src/core/Camera';
import { RoomManager } from '../server/roomCore.mjs';
import { LobbyUI } from '../src/ui/LobbyUI';

describe('Login, Phân rõ Địch - Ta & Camera đúng nhân vật Client', () => {
  beforeEach(() => {
    const store = PlayerStore.getInstance();
    store.profile = store.createStarterProfile();
  });

  it('LoginUI đăng nhập theo tài khoản + phe ưu tiên (Đỏ / Xanh) và vũ khí khởi đầu', () => {
    const login = new LoginUI();
    let loggedTeam: 1 | 2 = 1;
    let loggedWeapon = '';
    login.onLoginSuccess = (team, wp) => {
      loggedTeam = team;
      loggedWeapon = wp;
    };

    login.draftName = 'Xạ Thủ Phe Xanh';
    // px=160, py=102 => lx=186, ly=160, lw=490
    // Chọn Phe Xanh (lx+30+221 = 437, ly+126 = 286)
    login.handleClick(460, 310);
    expect(login.selectedTeam).toBe(2);

    // Chọn Boomerang (index 4: wx = 186 + 18 + 4*92 = 572, wy = 160 + 218 = 378)
    login.handleClick(600, 410);
    expect(login.selectedWeapon).toBe('boomerang');

    // Click ĐĂNG NHẬP & VÀO SẢNH (lx+18=204, ly+lh-68 = 160+436-68 = 528)
    const keepOpen = login.handleClick(350, 550);
    expect(keepOpen).toBe(false);
    expect(loggedTeam).toBe(2);
    expect(loggedWeapon).toBe('boomerang');

    const store = PlayerStore.getInstance();
    expect(store.profile.name).toBe('Xạ Thủ Phe Xanh');
    expect(store.profile.preferredTeam).toBe(2);
  });

  it('Camera.centerImmediately đưa camera ngay lập tức tới đúng nhân vật client ở cả Phe 1 và Phe 2', () => {
    const cam = new Camera();
    // Client Phe 2 đứng ở x=1680, y=520 (MAP_WIDTH=2000, VIEWPORT_WIDTH=1200 => maxX=800)
    cam.centerImmediately(1680, 520);
    expect(cam.x).toBe(800);

    // Client Phe 1 đứng ở x=240, y=500 => minX=0
    cam.centerImmediately(240, 500);
    expect(cam.x).toBe(0);

    // Nhân vật giữa bản đồ x=1000 => cam.x = 1000 - 600 = 400
    cam.centerImmediately(1000, 500);
    expect(cam.x).toBe(400);
  });

  it('RoomManager xếp đúng phe ưu tiên từ Login & LobbyUI có nút ĐỔI TK', () => {
    const mgr = new RoomManager();
    const idA = mgr.registerClient(() => {});
    const idB = mgr.registerClient(() => {});

    mgr.handleMessage(idA, {
      type: 'hello',
      profile: { name: 'PlayerXanh', weaponId: 'bazooka', preferredTeam: 2 }
    });
    mgr.handleMessage(idB, {
      type: 'hello',
      profile: { name: 'PlayerDo', weaponId: 'brick', preferredTeam: 1 }
    });

    mgr.handleMessage(idA, { type: 'create_room', name: 'Đấu Phe', mapId: 'windy_canyon', mode: '1v1' });
    const room = Array.from(mgr.rooms.values())[0];
    expect(room.players[0].team).toBe(2); // Chủ phòng chọn Phe Xanh đứng đúng Phe 2

    mgr.handleMessage(idB, { type: 'join_room', roomId: room.roomId });
    expect(room.players[1].team).toBe(1); // Người chơi B chọn Phe Đỏ đứng đúng Phe 1

    const lobby = new LobbyUI();
    expect(lobby.handleClick(880, 110, 1200)).toBe('logout');
  });
});
