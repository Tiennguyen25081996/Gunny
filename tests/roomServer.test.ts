import { describe, it, expect } from 'vitest';
import { RoomManager, encodeWsTextFrame, decodeWsFrames } from '../server/roomCore.mjs';
import { RoomLobbyUI } from '../src/ui/RoomLobbyUI';
import { RoomClient } from '../src/network/RoomClient';
import { LobbyUI } from '../src/ui/LobbyUI';

describe('Online Shared Room Manager & UI (G0.1)', () => {
  it('nhiều người chơi nhìn thấy phòng của nhau, vào phòng, sẵn sàng, bắt đầu trận & chống bắn trái lượt', () => {
    const mgr = new RoomManager();
    const inboxA: unknown[] = [];
    const inboxB: unknown[] = [];

    const idA = mgr.registerClient((m: unknown) => inboxA.push(m), { ip: '192.168.1.10' });
    const idB = mgr.registerClient((m: unknown) => inboxB.push(m), { ip: '::ffff:192.168.1.55' });

    mgr.handleMessage(idA, { type: 'hello', profile: { name: 'GunnerA', weaponId: 'bazooka', timeZone: 'Asia/Saigon' } });
    mgr.handleMessage(idB, { type: 'hello', profile: { name: 'GunnerB', weaponId: 'boomerang', timeZone: 'Asia/Tokyo' } });

    mgr.handleMessage(idA, { type: 'create_room', name: 'Phòng VIP', mapId: 'chicken_island', mode: '1v1' });
    const rooms = mgr.listRooms();
    expect(rooms.length).toBe(1);
    expect(rooms[0].name).toBe('Phòng VIP');
    expect(rooms[0].hostName).toBe('GunnerA');

    const roomId = rooms[0].roomId;
    mgr.handleMessage(idB, { type: 'join_room', roomId });
    const roomObj = mgr.rooms.get(roomId);
    expect(roomObj?.players.length).toBe(2);
    expect(roomObj?.players[0].location).toContain('192.168.1.10');
    expect(roomObj?.players[1].location).toContain('192.168.1.55');

    mgr.handleMessage(idA, { type: 'start_match' });
    expect(mgr.rooms.get(roomId)?.status).toBe('waiting');

    mgr.handleMessage(idB, { type: 'toggle_ready' });
    mgr.handleMessage(idA, { type: 'start_match' });
    expect(mgr.rooms.get(roomId)?.status).toBe('playing');
    expect(mgr.rooms.get(roomId)?.currentTurnActorId).toBe(idA);
    // Kiểm tra server đã cấp spawnX & facing cho tất cả người chơi trên mọi máy
    expect(roomObj?.players[0].spawnX).toBe(240);
    expect(roomObj?.players[1].spawnX).toBe(1680);

    // Đồng bộ snapshot vị trí qua turn_done
    inboxB.length = 0;
    mgr.handleMessage(idA, {
      type: 'match_action',
      seq: 1,
      action: {
        kind: 'turn_done',
        nextActorId: idB,
        wind: { speed: 1, direction: 1 },
        snapshots: [{ id: idA, x: 265, y: 500, hp: 1200, isAlive: true, facing: 1, weaponAngle: 45 }]
      }
    });
    const turnSyncMsg = inboxB.find((m) => (m as { type: string }).type === 'turn_synced') as
      | { snapshots?: Array<{ x: number }> }
      | undefined;
    expect(turnSyncMsg?.snapshots?.[0].x).toBe(265);
    expect(mgr.rooms.get(roomId)?.currentTurnActorId).toBe(idB);

    // Chủ phòng (idA) KHÔNG được phép gửi turn_done cướp lượt khi đang là lượt của idB
    inboxA.length = 0;
    mgr.handleMessage(idA, {
      type: 'match_action',
      seq: 2,
      action: { kind: 'turn_done', nextActorId: idA, wind: { speed: 0, direction: 1 } }
    });
    expect(mgr.rooms.get(roomId)?.currentTurnActorId).toBe(idB);
    expect(inboxA.some((m) => (m as { type: string }).type === 'error')).toBe(true);

    // Chơi lại lượt B rồi A thoát giữa trận 2 người -> A bị xử thua + trừ Vàng, B được xử thắng ngay & phòng reset về mặc định!
    inboxA.length = 0;
    inboxB.length = 0;
    mgr.unregisterClient(idA);
    const leftNotice = inboxA.find((m) => (m as { type: string }).type === 'room_left') as
      | { forfeitLose?: boolean; penaltyGold?: number }
      | undefined;
    expect(leftNotice?.forfeitLose).toBe(true);
    expect(leftNotice?.penaltyGold).toBe(200);
    expect(mgr.rooms.get(roomId)?.hostId).toBe(idB);
    expect(mgr.rooms.get(roomId)?.status).toBe('waiting');
    const forfeitMsg = inboxB.find((m) => (m as { type: string }).type === 'match_forfeit_win') as
      | { winnerTeam: number; leftPlayerName: string }
      | undefined;
    expect(forfeitMsg).toBeDefined();
    expect(forfeitMsg?.winnerTeam).toBe(2);
    expect(forfeitMsg?.leftPlayerName).toBe('GunnerA');

    mgr.unregisterClient(idB);
    expect(mgr.rooms.size).toBe(0);
  });

  it('quickJoin tự ghép vào phòng chờ & kiểm tra codec RFC6455 và LobbyUI/RoomLobbyUI', () => {
    const mgr = new RoomManager();
    const idA = mgr.registerClient(() => {});
    const idB = mgr.registerClient(() => {});

    mgr.handleMessage(idA, { type: 'quick_join' });
    expect(mgr.rooms.size).toBe(1);
    mgr.handleMessage(idB, { type: 'quick_join' });
    expect(mgr.rooms.size).toBe(1);
    const onlyRoom = Array.from(mgr.rooms.values())[0];
    expect(onlyRoom.players.length).toBe(2);

    const rawText = JSON.stringify({ type: 'list_rooms', note: 'Phòng Gà 123' });
    const frame = encodeWsTextFrame(rawText);
    const decoded = decodeWsFrames(frame);
    expect(decoded.closed).toBe(false);
    expect(decoded.messages.length).toBe(1);
    if (decoded.messages[0].type === 'text') {
      expect(decoded.messages[0].text).toBe(rawText);
    }

    const lobby = new LobbyUI();
    expect(lobby.handleClick(350, 110, 1200)).toBe('online_room');
    const client = new RoomClient();
    const roomUI = new RoomLobbyUI(client);
    expect(roomUI.isPointInteractive(350, 200)).toBe(true);
  });
});
