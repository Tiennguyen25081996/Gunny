import crypto from 'node:crypto';
import { TOWN_ZONES, townPoint } from '../shared/townRules.mjs';
import { updateTownQuest } from './townQuests.mjs';
import { Battlefield } from './battlefield.mjs';
import {
  TLMN_ROOMS,
  createShuffledDeck,
  cardStrength,
  sortTLMNHand,
  classifyTLMNCombo,
  canBeatTLMN
} from '../shared/tlmnRules.mjs';

/**
 * Bộ mã hóa/giải mã WebSocket Frame theo chuẩn RFC 6455 (Zero external dependencies).
 */
export function encodeWsTextFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x81; // FIN + text frame
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

export function encodeWsPongFrame(payload) {
  const buf = payload && payload.length < 126 ? payload : Buffer.alloc(0);
  const header = Buffer.from([0x8a, buf.length]);
  return Buffer.concat([header, buf]);
}

export function decodeWsFrames(buffer) {
  const messages = [];
  let offset = 0;

  while (offset + 2 <= buffer.length) {
    const firstByte = buffer[offset];
    const secondByte = buffer[offset + 1];
    const opcode = firstByte & 0x0f;
    const masked = (secondByte & 0x80) !== 0;
    let payloadLen = secondByte & 0x7f;
    let headerLen = 2;

    if (payloadLen === 126) {
      if (offset + 4 > buffer.length) break;
      payloadLen = buffer.readUInt16BE(offset + 2);
      headerLen = 4;
    } else if (payloadLen === 127) {
      if (offset + 10 > buffer.length) break;
      const bigLen = buffer.readBigUInt64BE(offset + 2);
      if (bigLen > 1048576n) {
        return { messages, remaining: Buffer.alloc(0), closed: true };
      }
      payloadLen = Number(bigLen);
      headerLen = 10;
    }

    const maskLen = masked ? 4 : 0;
    const totalLen = headerLen + maskLen + payloadLen;
    if (offset + totalLen > buffer.length) break;

    let payload = buffer.subarray(offset + headerLen + maskLen, offset + totalLen);
    if (masked) {
      const maskKey = buffer.subarray(offset + headerLen, offset + headerLen + 4);
      const unmasked = Buffer.alloc(payloadLen);
      for (let i = 0; i < payloadLen; i++) {
        unmasked[i] = payload[i] ^ maskKey[i % 4];
      }
      payload = unmasked;
    }

    if (opcode === 0x8) {
      return { messages, remaining: Buffer.alloc(0), closed: true };
    }
    if (opcode === 0x9) {
      messages.push({ type: 'ping', payload });
    } else if (opcode === 0x1) {
      messages.push({ type: 'text', text: payload.toString('utf8') });
    }

    offset += totalLen;
  }

  return {
    messages,
    remaining: buffer.subarray(offset),
    closed: false
  };
}

/**
 * RoomManager — Quản lý Phòng Chơi Chung (Lobby Browser, Tạo/Tìm Phòng, Sẵn Sàng, Bắt Đầu Trận, Đồng Bộ Lượt).
 */
export function normalizeIp(rawIp) {
  if (!rawIp) return '127.0.0.1';
  const first = String(rawIp).split(',')[0].trim();
  if (first.startsWith('::ffff:')) return first.slice(7);
  if (first === '::1') return '127.0.0.1';
  return first;
}

export function formatPlayerLocation(ip, timeZone) {
  const cleanIp = normalizeIp(ip);
  let netTag = `IP ${cleanIp}`;
  if (cleanIp === '127.0.0.1') netTag = 'Localhost';
  else if (cleanIp.startsWith('192.168.') || cleanIp.startsWith('10.') || cleanIp.startsWith('172.')) {
    netTag = `LAN ${cleanIp}`;
  }
  const cleanTz = String(timeZone || '').trim().split('/').pop()?.replace(/_/g, ' ');
  return cleanTz ? `${netTag} (${cleanTz})` : netTag;
}

const MAP_SPAWNS = {
  chicken_island: { team1: [240, 420], team2: [1680, 1480] },
  ancient_castle: { team1: [300, 480], team2: [1640, 1420] },
  windy_canyon: { team1: [340, 520], team2: [1640, 1440] }
};

export class RoomManager {
  constructor(opts = {}) {
    this.authStore = opts.authStore || null;
    this.battlefield = new Battlefield(this);
    this.clients = new Map(); // playerId -> { id, accountId, profile, roomId, tlmnRoomId, send, ip }
    this.rooms = new Map(); // roomId -> RoomState
    this.tlmnRooms = new Map(); // tlmnRoomId -> TLMNServerRoom
    for (const def of TLMN_ROOMS) {
      this.tlmnRooms.set(def.id, {
        ...def,
        maxPlayers: 4,
        hostId: null,
        status: 'waiting',
        roundId: 0,
        currentTurnPlayerId: null,
        lastPlayPlayerId: null,
        tableCombo: null,
        roundInitialCount: 0,
        winnerId: null,
        roundResults: [],
        message: 'Đang chờ người chơi tham gia (cần tối thiểu 2 người thực)...',
        players: [] // Hoàn toàn trống, không có AI sẵn!
      });
    }
    this.nextRoomSeq = 1001;
    this.nextMsgSeq = 1;
  }

  registerClient(sendFn, meta = {}) {
    const acc = meta.account || null;
    const playerId = acc ? acc.accountId : 'g_' + crypto.randomBytes(4).toString('hex');
    const ip = normalizeIp(meta.ip);
    const location = formatPlayerLocation(ip, meta.timeZone);

    // Nếu đã có kết nối cũ của cùng accountId -> ngắt phiên cũ tránh nhân bản
    if (acc && this.clients.has(playerId)) {
      this.unregisterClient(playerId);
    }

    const client = {
      id: playerId,
      accountId: acc ? acc.accountId : null,
      roomId: null,
      tlmnRoomId: null,
      ip,
      send: sendFn,
      profile: acc
        ? {
            name: acc.displayName,
            level: acc.level,
            weaponId: acc.weaponId,
            enhanceLevel: acc.enhanceLevel || 0,
            preferredTeam: acc.preferredTeam === 2 ? 2 : 1,
            location,
            stats: { ...acc.stats }
          }
        : {
            name: `Xạ Thủ ${playerId.slice(2, 6).toUpperCase()}`,
            level: 1,
            weaponId: 'bazooka',
            enhanceLevel: 0,
            location,
            stats: { atk: 120, def: 100, agi: 100, luk: 100, dmg: 250, arm: 40, hp: 1200, cp: 1500 }
          }
    };
    this.clients.set(playerId, client);
    this.sendTo(playerId, {
      type: 'welcome',
      playerId,
      location,
      ...(acc ? { accountId: acc.accountId, gold: acc.gold, walletVersion: acc.walletVersion ?? 0 } : {}),
      onlineCount: this.clients.size,
      rooms: this.listRooms()
    });
    this.broadcastLobbyState();
    return playerId;
  }

  getAuthoritativeGold(client, fallbackGold) {
    if (this.authStore && client?.accountId) {
      const acc = this.authStore.getAccountById(client.accountId);
      if (acc) return acc.gold;
    }
    return Number.isFinite(fallbackGold) ? fallbackGold : 0;
  }

  walletSnapshot(playerId) {
    const account = this.authStore?.getAccountById(playerId);
    if (!account) return {};
    return { accountId: playerId, gold: account.gold, walletVersion: account.walletVersion ?? 0 };
  }

  applyServerGoldDelta(playerId, delta) {
    if (!this.authStore || !Number.isFinite(delta) || delta === 0) return;
    const client = this.clients.get(playerId);
    const accId = client?.accountId || playerId;
    this.authStore.adjustGold(accId, delta);
  }

  unregisterClient(playerId) {
    const client = this.clients.get(playerId);
    if (!client) return;
    if (client.roomId) {
      this.leaveRoom(playerId);
    }
    if (client.tlmnRoomId) {
      this.leaveTLMNRoom(playerId);
    }
    this.leaveTown(client);
    this.clients.delete(playerId);
    this.broadcastLobbyState();
  }

  sendTo(playerId, payload) {
    const c = this.clients.get(playerId);
    if (!c || !c.send) return;
    try {
      c.send(payload);
    } catch {
      // Bỏ qua socket đóng giữa chừng
    }
  }

  broadcastTown(zone, payload) {
    for (const client of this.clients.values()) {
      if (client.town?.zone === zone) this.sendTo(client.id, { ...payload, zone });
    }
  }

  refreshTown(zone) {
    const players = [];
    for (const { id, town, profile } of this.clients.values()) {
      if (town?.zone !== zone) continue;
      const { name, hatStyle, clothStyle, wingStyle, weaponId, weaponSkin, enhanceLevel } = profile;
      players.push({
        id, name, x: town.x, y: town.y, facing: town.facing,
        hatStyle, clothStyle, wingStyle, weaponSkin, enhanceLevel,
        weaponId: profile.hasWeapon === false ? undefined : weaponId
      });
    }
    this.broadcastTown(zone, { type: 'town_roster', players });
  }

  leaveTown(client) {
    if (!client.town) return;
    const { zone } = client.town;
    if (zone === 'field') this.battlefield.leave(client.id);
    client.town = null;
    this.refreshTown(zone);
  }

  joinTown(client, zone) {
    if ((!TOWN_ZONES.includes(zone) && zone !== 'field') || client.town?.zone === zone) return;
    this.leaveTown(client);
    if (zone === 'field') {
      this.battlefield.join(client);
      this.refreshTown(zone);
      return;
    }
    const occupied = Array.from(this.clients.values(), c => c.town).filter(p => p?.zone === zone);
    const spots = [485, 585, 385].flatMap(y => [600, 760, 440, 920, 280, 1080, 120].map(x => ({ x, y })));
    const spawn = spots.find(p => occupied.every(q => Math.hypot(q.x - p.x, q.y - p.y) >= 95))
      ?? spots[occupied.length % spots.length];
    client.town = { zone, ...spawn, facing: spawn.x > 600 ? -1 : 1 };
    this.refreshTown(zone);
    updateTownQuest(this, client, 'open');
  }

  broadcastRoom(roomId, payload) {
    const room = this.rooms.get(roomId);
    if (!room) return;
    for (const p of room.players) {
      this.sendTo(p.id, payload);
    }
  }

  broadcastLobbyState() {
    const summary = {
      type: 'rooms_list',
      onlineCount: this.clients.size,
      rooms: this.listRooms()
    };
    for (const c of this.clients.values()) {
      this.sendTo(c.id, summary);
    }
  }

  listRooms() {
    const out = [];
    for (const room of this.rooms.values()) {
      const host = room.players.find((p) => p.id === room.hostId) || room.players[0];
      out.push({
        roomId: room.roomId,
        name: room.name,
        hostName: host ? host.name : 'Chủ phòng',
        mapId: room.mapId,
        mode: room.mode,
        status: room.status,
        playerCount: room.players.length,
        maxPlayers: room.maxPlayers
      });
    }
    return out;
  }

  sanitizeProfile(raw, fallbackName, clientIp = '127.0.0.1') {
    const safeName = String(raw?.name || fallbackName || 'Gunner')
      .trim()
      .slice(0, 16) || 'Gunner';
    const validWeapons = ['brick', 'thunder', 'fridge', 'bazooka', 'boomerang'];
    const weaponId = validWeapons.includes(raw?.weaponId) ? raw.weaponId : 'bazooka';
    const timeZone = typeof raw?.timeZone === 'string' ? raw.timeZone.slice(0, 48) : undefined;
    const location = formatPlayerLocation(clientIp, timeZone);
    return {
      name: safeName,
      level: Math.max(1, Math.min(99, Number(raw?.level) || 1)),
      weaponId,
      hasWeapon: raw?.hasWeapon !== false,
      enhanceLevel: Math.max(0, Math.min(12, Number(raw?.enhanceLevel) || 0)),
      hatStyle: ['knight', 'royal', 'tyrant'].includes(raw?.hatStyle) ? raw.hatStyle : undefined,
      clothStyle: ['dragon', 'mage'].includes(raw?.clothStyle) ? raw.clothStyle : undefined,
      wingStyle: ['demon', 'angel', 'phoenix'].includes(raw?.wingStyle) ? raw.wingStyle : undefined,
      weaponSkin: (weaponId === 'bazooka' && raw?.weaponSkin === 'wp_golden_chicken') ||
        (weaponId === 'boomerang' && raw?.weaponSkin === 'wp_storm_boomerang') ? raw.weaponSkin : undefined,
      preferredTeam: raw?.preferredTeam === 2 ? 2 : 1,
      timeZone,
      location,
      stats: {
        atk: Math.max(50, Math.min(2000, Number(raw?.stats?.atk) || 120)),
        def: Math.max(50, Math.min(2000, Number(raw?.stats?.def) || 100)),
        agi: Math.max(50, Math.min(2000, Number(raw?.stats?.agi) || 100)),
        luk: Math.max(50, Math.min(2000, Number(raw?.stats?.luk) || 100)),
        dmg: Math.max(50, Math.min(3000, Number(raw?.stats?.dmg) || 250)),
        arm: Math.max(0, Math.min(2000, Number(raw?.stats?.arm) || 40)),
        hp: Math.max(400, Math.min(15000, Number(raw?.stats?.hp) || 1200)),
        cp: Math.max(100, Number(raw?.stats?.cp) || 1500)
      }
    };
  }

  assignSpawnPositions(room) {
    const spawns = MAP_SPAWNS[room.mapId] || MAP_SPAWNS.windy_canyon;
    let t1 = 0;
    let t2 = 0;
    for (const p of room.players) {
      if (p.team === 1) {
        p.spawnX = spawns.team1[t1++ % spawns.team1.length];
        p.facing = 1;
      } else {
        p.spawnX = spawns.team2[t2++ % spawns.team2.length];
        p.facing = -1;
      }
    }
  }

  createRoom(playerId, opts = {}) {
    const client = this.clients.get(playerId);
    if (!client) return null;
    if (client.roomId) {
      this.leaveRoom(playerId);
    }

    const roomId = String(this.nextRoomSeq++);
    const mode = opts.mode === '2v2' ? '2v2' : '1v1';
    const validMaps = ['windy_canyon', 'chicken_island', 'ancient_castle'];
    const mapId = validMaps.includes(opts.mapId) ? opts.mapId : 'windy_canyon';
    const rawName = String(opts.name || `Phòng ${client.profile.name}`).trim().slice(0, 26);

    const room = {
      roomId,
      name: rawName || `Phòng #${roomId}`,
      hostId: playerId,
      mapId,
      mode,
      status: 'waiting',
      maxPlayers: mode === '2v2' ? 4 : 2,
      matchSeed: Math.floor(Math.random() * 1_000_000_000),
      wind: { speed: 0, direction: 1 },
      currentTurnActorId: null,
      players: [
        {
          id: playerId,
          ...client.profile,
          team: client.profile.preferredTeam === 2 ? 2 : 1,
          ready: true,
          isHost: true
        }
      ],
      chat: []
    };

    this.rooms.set(roomId, room);
    client.roomId = roomId;
    this.sendTo(playerId, { type: 'room_joined', room });
    this.broadcastLobbyState();
    return room;
  }

  joinRoom(playerId, roomId) {
    const client = this.clients.get(playerId);
    const room = this.rooms.get(String(roomId));
    if (!client) return false;
    if (!room) {
      this.sendTo(playerId, { type: 'error', message: `Không tìm thấy phòng #${roomId}!` });
      return false;
    }
    if (room.status === 'playing') {
      this.sendTo(playerId, { type: 'error', message: 'Phòng đang chiến đấu, hãy chọn phòng khác!' });
      return false;
    }
    if (room.players.length >= room.maxPlayers) {
      this.sendTo(playerId, { type: 'error', message: 'Phòng đã đầy chỗ!' });
      return false;
    }

    if (client.roomId && client.roomId !== room.roomId) {
      this.leaveRoom(playerId);
    }

    if (!room.players.some((p) => p.id === playerId)) {
      const teamCap = room.mode === '2v2' ? 2 : 1;
      const team1Count = room.players.filter((p) => p.team === 1).length;
      const team2Count = room.players.filter((p) => p.team === 2).length;
      const pref = client.profile.preferredTeam === 2 ? 2 : 1;
      let assignedTeam;
      if (pref === 1 && team1Count < teamCap) assignedTeam = 1;
      else if (pref === 2 && team2Count < teamCap) assignedTeam = 2;
      else assignedTeam = team2Count <= team1Count ? 2 : 1;
      room.players.push({
        id: playerId,
        ...client.profile,
        team: assignedTeam,
        ready: false,
        isHost: false
      });
    }

    client.roomId = room.roomId;
    this.sendTo(playerId, { type: 'room_joined', room });
    this.broadcastRoom(room.roomId, { type: 'room_updated', room });
    this.broadcastLobbyState();
    return true;
  }

  quickJoin(playerId) {
    for (const room of this.rooms.values()) {
      if (room.status === 'waiting' && room.players.length < room.maxPlayers) {
        return this.joinRoom(playerId, room.roomId);
      }
    }
    return Boolean(this.createRoom(playerId, { mode: '1v1', mapId: 'windy_canyon' }));
  }

  leaveRoom(playerId) {
    const client = this.clients.get(playerId);
    if (!client || !client.roomId) return;
    const roomId = client.roomId;
    const room = this.rooms.get(roomId);
    client.roomId = null;

    if (!room) {
      this.sendTo(playerId, { type: 'room_left' });
      return;
    }
    const leavingPlayer = room.players.find((p) => p.id === playerId);
    const wasPlaying = room.status === 'playing';
    const penaltyGold = wasPlaying ? 200 : 0;
    if (wasPlaying) {
      this.applyServerGoldDelta(playerId, -penaltyGold);
    }
    this.sendTo(
      playerId,
      wasPlaying
        ? {
            type: 'room_left',
            forfeitLose: true,
            penaltyGold,
            ...this.walletSnapshot(playerId),
            message: `Bạn đã thoát trận giữa chừng! Bị xử THUA và trừ ${penaltyGold} Vàng.`
          }
        : { type: 'room_left' }
    );

    room.players = room.players.filter((p) => p.id !== playerId);
    if (room.players.length === 0) {
      this.rooms.delete(roomId);
      this.broadcastLobbyState();
      return;
    }

    if (room.hostId === playerId) {
      room.hostId = room.players[0].id;
      room.players[0].isHost = true;
      room.players[0].ready = true;
    }

    if (wasPlaying) {
      const team1Rem = room.players.filter((p) => p.team === 1);
      const team2Rem = room.players.filter((p) => p.team === 2);
      if (team1Rem.length === 0 || team2Rem.length === 0) {
        const winnerTeam = team1Rem.length > 0 ? 1 : 2;
        room.status = 'waiting';
        room.currentTurnActorId = null;
        room.wind = { speed: 0, direction: 1 };
        for (const p of room.players) {
          p.ready = p.isHost;
          delete p.spawnX;
          delete p.facing;
        }
        this.broadcastRoom(roomId, {
          type: 'match_forfeit_win',
          winnerTeam,
          leftPlayerId: playerId,
          leftPlayerName: leavingPlayer?.name || 'Đối thủ',
          room
        });
        this.broadcastLobbyState();
        return;
      }

      if (room.currentTurnActorId === playerId) {
        room.currentTurnActorId = room.players[0].id;
      }
      this.broadcastRoom(roomId, {
        type: 'match_player_left',
        leftPlayerId: playerId,
        leftPlayerName: leavingPlayer?.name || 'Người chơi',
        nextActorId: room.currentTurnActorId,
        room
      });
      this.broadcastLobbyState();
      return;
    }

    this.broadcastRoom(roomId, { type: 'room_updated', room });
    this.broadcastLobbyState();
  }

  randomizeWind() {
    const speed = Math.round(Math.random() * 50) / 10;
    const direction = Math.random() > 0.5 ? 1 : -1;
    return { speed, direction };
  }

  handleMessage(playerId, msg) {
    const client = this.clients.get(playerId);
    if (!client || !msg || typeof msg !== 'object') return;

    switch (msg.type) {
      case 'field_move':
      case 'field_stop':
      case 'field_item':
      case 'field_character':
      case 'field_pick':
      case 'field_skill':
        if (client.town?.zone === 'field') this.battlefield.handle(playerId, msg);
        break;
      case 'town_join':
        this.joinTown(client, msg.zone);
        break;
      case 'town_leave':
        this.leaveTown(client);
        break;
      case 'town_status':
        updateTownQuest(this, client, 'open');
        break;
      case 'town_accept':
        updateTownQuest(this, client, 'accept');
        break;
      case 'town_claim':
        updateTownQuest(this, client, 'claim');
        break;
      case 'town_move': {
        const { town } = client;
        if (!town || town.zone === 'field' || !Number.isFinite(msg.x) || !Number.isFinite(msg.y)) break;
        const point = townPoint(msg.x, msg.y);
        const facing = msg.facing === -1 ? -1 : 1;
        if (point.x === town.x && point.y === town.y && facing === town.facing) break;
        Object.assign(town, point, { facing });
        this.broadcastTown(town.zone, { type: 'town_position', id: playerId, ...point, facing });
        if (town.zone === 'park') updateTownQuest(this, client, 'move');
        break;
      }
      case 'town_jump': {
        const now = Date.now();
        if (!client.town || now - (client.lastJumpAt ?? 0) < 720) break;
        client.lastJumpAt = now;
        this.broadcastTown(client.town.zone, { type: 'town_jump', id: playerId });
        break;
      }
      case 'town_say': {
        if (!client.town || typeof msg.text !== 'string') break;
        const text = msg.text.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, ' ').replace(/\s+/gu, ' ').trim();
        if (!text || text.length > 120) break;
        const now = Date.now();
        if (now - (client.lastSaidAt ?? 0) < 1000) break;
        client.lastSaidAt = now;
        this.broadcastTown(client.town.zone, { type: 'town_say', id: playerId, name: client.profile.name, text });
        if (client.town.zone === 'casino') updateTownQuest(this, client, 'say');
        break;
      }
      case 'hello':
      case 'update_profile': {
        const sanitized = this.sanitizeProfile(msg.profile, client.profile.name, client.ip);
        if (this.authStore && client.accountId) {
          const acc = this.authStore.getAccountById(client.accountId);
          if (acc) {
            // Chống giả mạo tên/level/stats từ Client khi đã có AuthStore phía Server
            sanitized.name = acc.displayName;
            sanitized.level = acc.level;
            sanitized.stats = { ...acc.stats };
          }
        }
        if (client.town?.zone === 'mall' && msg.type === 'update_profile' &&
          ['hatStyle', 'clothStyle', 'wingStyle', 'weaponId', 'weaponSkin', 'hasWeapon']
            .some(key => sanitized[key] !== client.profile[key])) {
          updateTownQuest(this, client, 'dress');
        }
        client.profile = sanitized;
        if (client.town) this.refreshTown(client.town.zone);
        if (client.roomId) {
          const room = this.rooms.get(client.roomId);
          const slot = room?.players.find((p) => p.id === playerId);
          if (room && slot) {
            slot.name = client.profile.name;
            slot.level = client.profile.level;
            slot.weaponId = client.profile.weaponId;
            slot.enhanceLevel = client.profile.enhanceLevel;
            slot.hatStyle = client.profile.hatStyle;
            slot.clothStyle = client.profile.clothStyle;
            slot.wingStyle = client.profile.wingStyle;
            slot.weaponSkin = client.profile.weaponSkin;
            slot.preferredTeam = client.profile.preferredTeam;
            slot.location = client.profile.location;
            slot.stats = { ...client.profile.stats };
            this.broadcastRoom(room.roomId, { type: 'room_updated', room });
          }
        }
        break;
      }
      case 'list_rooms':
        this.sendTo(playerId, { type: 'rooms_list', onlineCount: this.clients.size, rooms: this.listRooms() });
        break;
      case 'create_room':
        this.createRoom(playerId, { name: msg.name, mapId: msg.mapId, mode: msg.mode });
        break;
      case 'join_room':
        this.joinRoom(playerId, msg.roomId);
        break;
      case 'quick_join':
        this.quickJoin(playerId);
        break;
      case 'leave_room':
        this.leaveRoom(playerId);
        break;
      case 'switch_team': {
        const room = client.roomId ? this.rooms.get(client.roomId) : null;
        if (!room || room.status !== 'waiting') break;
        const slot = room.players.find((p) => p.id === playerId);
        if (!slot) break;
        const targetTeam = slot.team === 1 ? 2 : 1;
        const capPerTeam = room.mode === '2v2' ? 2 : 1;
        if (room.players.filter((p) => p.team === targetTeam).length >= capPerTeam) {
          this.sendTo(playerId, { type: 'error', message: `Đội ${targetTeam === 1 ? 'Đỏ' : 'Xanh'} đã đủ người!` });
          break;
        }
        slot.team = targetTeam;
        this.broadcastRoom(room.roomId, { type: 'room_updated', room });
        break;
      }
      case 'toggle_ready': {
        const room = client.roomId ? this.rooms.get(client.roomId) : null;
        if (!room || room.status !== 'waiting') break;
        const slot = room.players.find((p) => p.id === playerId);
        if (!slot || slot.isHost) break;
        slot.ready = !slot.ready;
        this.broadcastRoom(room.roomId, { type: 'room_updated', room });
        break;
      }
      case 'update_room_config': {
        const room = client.roomId ? this.rooms.get(client.roomId) : null;
        if (!room || room.hostId !== playerId || room.status !== 'waiting') break;
        const validMaps = ['windy_canyon', 'chicken_island', 'ancient_castle'];
        if (msg.mapId && validMaps.includes(msg.mapId)) room.mapId = msg.mapId;
        if (msg.mode === '1v1' || msg.mode === '2v2') {
          if (msg.mode === '1v1' && room.players.length > 2) {
            this.sendTo(playerId, { type: 'error', message: 'Phòng đang có >2 người, không thể chuyển về 1v1!' });
          } else {
            room.mode = msg.mode;
            room.maxPlayers = msg.mode === '2v2' ? 4 : 2;
          }
        }
        if (msg.name) room.name = String(msg.name).trim().slice(0, 26) || room.name;
        this.broadcastRoom(room.roomId, { type: 'room_updated', room });
        this.broadcastLobbyState();
        break;
      }
      case 'room_chat': {
        const room = client.roomId ? this.rooms.get(client.roomId) : null;
        if (!room) break;
        const text = String(msg.text || '').trim().slice(0, 120);
        if (!text) break;
        const message = {
          id: `c_${this.nextMsgSeq++}`,
          senderId: playerId,
          senderName: client.profile.name,
          text,
          at: Date.now()
        };
        room.chat.push(message);
        if (room.chat.length > 25) room.chat.shift();
        this.broadcastRoom(room.roomId, { type: 'room_chat', message });
        break;
      }
      case 'start_match': {
        const room = client.roomId ? this.rooms.get(client.roomId) : null;
        if (!room || room.hostId !== playerId || room.status !== 'waiting') break;
        const hasTeam1 = room.players.some((p) => p.team === 1);
        const hasTeam2 = room.players.some((p) => p.team === 2);
        if (!hasTeam1 || !hasTeam2) {
          this.sendTo(playerId, { type: 'error', message: 'Cần có ít nhất 1 người ở mỗi phe Đỏ và Xanh để bắt đầu!' });
          break;
        }
        const allReady = room.players.every((p) => p.isHost || p.ready);
        if (!allReady) {
          this.sendTo(playerId, { type: 'error', message: 'Chưa thể bắt đầu: có thành viên chưa bấm Sẵn Sàng!' });
          break;
        }
        room.status = 'playing';
        room.matchSeed = Math.floor(Math.random() * 1_000_000_000);
        room.wind = this.randomizeWind();
        this.assignSpawnPositions(room);
        room.currentTurnActorId = room.players[0].id;
        this.broadcastRoom(room.roomId, { type: 'match_started', room });
        this.broadcastLobbyState();
        break;
      }
      case 'match_action': {
        const room = client.roomId ? this.rooms.get(client.roomId) : null;
        if (!room || room.status !== 'playing') break;
        const action = msg.action;
        if (!action) break;

        if (action.kind === 'match_over') {
          room.status = 'waiting';
          room.currentTurnActorId = null;
          for (const p of room.players) {
            p.ready = p.isHost;
          }
          this.broadcastRoom(room.roomId, { type: 'room_updated', room });
          this.broadcastLobbyState();
          break;
        }

        // Chặn người chơi khác gửi lệnh di chuyển/bắn khi không phải lượt mình
        if (room.currentTurnActorId && room.currentTurnActorId !== playerId && action.kind !== 'turn_done') {
          this.sendTo(playerId, { type: 'error', message: 'Chưa tới lượt của bạn!' });
          break;
        }

        if (action.kind === 'turn_done') {
          if (room.currentTurnActorId && room.currentTurnActorId !== playerId) {
            this.sendTo(playerId, { type: 'error', message: 'Chỉ người giữ lượt hiện tại mới được kết thúc lượt!' });
            break;
          }
          const validNext = room.players.some((p) => p.id === action.nextActorId);
          room.currentTurnActorId = validNext ? action.nextActorId : room.players[0]?.id || null;
          room.wind = this.randomizeWind();
          const snapshots = Array.isArray(action.snapshots) ? action.snapshots : undefined;
          this.broadcastRoom(room.roomId, {
            type: 'turn_synced',
            wind: room.wind,
            nextActorId: room.currentTurnActorId,
            snapshots
          });
          break;
        }

        this.broadcastRoom(room.roomId, {
          type: 'match_action',
          actorId: playerId,
          seq: Number(msg.seq) || 0,
          action
        });
        break;
      }
      case 'end_match_to_room': {
        const room = client.roomId ? this.rooms.get(client.roomId) : null;
        if (!room) break;
        room.status = 'waiting';
        room.currentTurnActorId = null;
        for (const p of room.players) p.ready = p.isHost;
        this.broadcastRoom(room.roomId, { type: 'room_updated', room });
        this.broadcastLobbyState();
        break;
      }
      case 'tlmn_list_rooms':
        this.sendTo(playerId, { type: 'tlmn_rooms_list', rooms: this.listTLMNRooms() });
        break;
      case 'tlmn_join_room':
        this.joinTLMNRoom(playerId, msg.roomId, Number(msg.gold));
        break;
      case 'tlmn_leave_room':
        this.leaveTLMNRoom(playerId);
        break;
      case 'tlmn_reset_table':
        this.resetTLMNTable(playerId);
        break;
      case 'tlmn_toggle_ready':
        this.toggleTLMNReady(playerId);
        break;
      case 'tlmn_start_round':
        this.startTLMNRound(playerId);
        break;
      case 'tlmn_play':
        this.playTLMNCards(playerId, msg.cards);
        break;
      case 'tlmn_pass':
        this.passTLMNTurn(playerId);
        break;
      default:
        break;
    }
  }

  listTLMNRooms() {
    const out = [];
    for (const r of this.tlmnRooms.values()) {
      out.push({
        id: r.id,
        code: r.code,
        name: r.name,
        betGold: r.betGold,
        minGold: r.minGold,
        winPrize: r.winPrize,
        difficultyLabel: r.difficultyLabel,
        status: r.status === 'playing' ? 'playing' : 'waiting',
        playerCount: r.players.length,
        maxPlayers: r.maxPlayers
      });
    }
    return out;
  }

  broadcastTLMNRoomsList() {
    const payload = { type: 'tlmn_rooms_list', rooms: this.listTLMNRooms() };
    for (const c of this.clients.values()) {
      this.sendTo(c.id, payload);
    }
  }

  buildTLMNClientSnapshot(room, viewerId) {
    const me = room.players.find((p) => p.id === viewerId);
    return {
      id: room.id,
      code: room.code,
      name: room.name,
      betGold: room.betGold,
      minGold: room.minGold,
      winPrize: room.winPrize,
      difficultyLabel: room.difficultyLabel,
      hostId: room.hostId,
      status: room.status,
      roundId: room.roundId || 0,
      currentTurnPlayerId: room.currentTurnPlayerId,
      lastPlayPlayerId: room.lastPlayPlayerId,
      tableCombo: room.tableCombo,
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        level: p.level,
        location: p.location,
        ready: p.ready,
        isHost: p.isHost,
        cardCount: p.hand.length,
        passed: p.passed,
        lastActionText: p.lastActionText
      })),
      myHand: me ? [...me.hand] : [],
      winnerId: room.winnerId,
      forfeitWin: Boolean(room.forfeitWin),
      roundResults: room.roundResults || [],
      message: room.message
    };
  }

  broadcastTLMNRoomState(room, goldDeltasByPlayer = {}) {
    for (const p of room.players) {
      const delta = goldDeltasByPlayer[p.id];
      if (typeof delta === 'number' && delta !== 0) {
        this.applyServerGoldDelta(p.id, delta);
      }
      this.sendTo(p.id, {
        type: 'tlmn_room_state',
        room: this.buildTLMNClientSnapshot(room, p.id),
        ...(typeof delta === 'number' && delta !== 0 ? { goldDelta: delta, ...this.walletSnapshot(p.id) } : {})
      });
    }
  }

  joinTLMNRoom(playerId, roomId, clientGold) {
    const client = this.clients.get(playerId);
    const room = this.tlmnRooms.get(String(roomId));
    if (!client) return false;
    if (!room) {
      this.sendTo(playerId, { type: 'error', message: 'Không tìm thấy bàn Tiến Lên!' });
      return false;
    }
    if (room.status === 'playing') {
      this.sendTo(playerId, { type: 'error', message: 'Bàn đang chơi dở ván, vui lòng đợi ván sau!' });
      return false;
    }
    if (room.players.length >= room.maxPlayers) {
      this.sendTo(playerId, { type: 'error', message: 'Bàn đã đủ 4 người chơi!' });
      return false;
    }
    const effectiveGold = this.getAuthoritativeGold(client, clientGold);
    if (room.minGold > 0 && effectiveGold < room.minGold) {
      this.sendTo(playerId, {
        type: 'error',
        message: `Cần tối thiểu ${room.minGold.toLocaleString()} Vàng để vào ${room.name}!`
      });
      return false;
    }

    if (client.tlmnRoomId && client.tlmnRoomId !== room.id) {
      this.leaveTLMNRoom(playerId);
    }

    if (!room.players.some((p) => p.id === playerId)) {
      const isHost = room.players.length === 0;
      if (isHost) room.hostId = playerId;
      room.players.push({
        id: playerId,
        name: client.profile.name,
        level: client.profile.level,
        location: client.profile.location,
        ready: isHost,
        isHost,
        hand: [],
        passed: false,
        roundChopDelta: 0,
        lastActionText: isHost ? 'Chủ bàn' : 'Đang chờ'
      });
    }

    if (room.status === 'resolved') {
      this.resetTLMNRoomToDefault(room);
    }

    client.tlmnRoomId = room.id;
    if (room.players.length < 2) {
      room.message = `${client.profile.name} đã vào bàn (1/4). Đang chờ thêm người chơi thực khác join vào!`;
    } else {
      room.message = `${client.profile.name} đã vào bàn (${room.players.length}/4). Bấm SẴN SÀNG / CHIA BÀI!`;
    }
    this.broadcastTLMNRoomState(room);
    this.broadcastTLMNRoomsList();
    return true;
  }

  resetTLMNRoomToDefault(room) {
    room.status = 'waiting';
    room.currentTurnPlayerId = null;
    room.lastPlayPlayerId = null;
    room.tableCombo = null;
    room.roundInitialCount = 0;
    room.winnerId = null;
    room.forfeitWin = false;
    room.roundResults = [];
    for (const p of room.players) {
      p.hand = [];
      p.passed = false;
      p.roundChopDelta = 0;
      p.ready = p.isHost;
      p.lastActionText = p.isHost ? 'Chủ bàn' : 'Đang chờ';
    }
    if (room.players.length === 0) {
      room.hostId = null;
      room.roundId = 0;
      room.message = 'Đang chờ người chơi tham gia (cần tối thiểu 2 người thực)...';
    } else if (room.players.length < 2) {
      room.message = 'Bàn đã reset về mặc định. Đang chờ thêm người chơi thực join vào (1/4)!';
    } else {
      room.message = `Bàn đã sẵn sàng (${room.players.length}/4). Bấm SẴN SÀNG / CHIA BÀI!`;
    }
  }

  resetTLMNTable(playerId) {
    const client = this.clients.get(playerId);
    const room = client?.tlmnRoomId ? this.tlmnRooms.get(client.tlmnRoomId) : null;
    if (!room || room.status === 'playing') return false;
    this.resetTLMNRoomToDefault(room);
    this.broadcastTLMNRoomState(room);
    this.broadcastTLMNRoomsList();
    return true;
  }

  leaveTLMNRoom(playerId) {
    const client = this.clients.get(playerId);
    if (!client || !client.tlmnRoomId) return;
    const room = this.tlmnRooms.get(client.tlmnRoomId);
    client.tlmnRoomId = null;

    if (!room) {
      this.sendTo(playerId, { type: 'tlmn_left' });
      return;
    }
    const leaving = room.players.find((p) => p.id === playerId);
    const wasPlaying = room.status === 'playing';
    const penaltyGold = wasPlaying ? (room.betGold > 0 ? Math.round(room.betGold * 0.5) : 150) : 0;
    if (wasPlaying && penaltyGold > 0) {
      this.applyServerGoldDelta(playerId, -penaltyGold);
    }

    this.sendTo(
      playerId,
      wasPlaying
        ? {
            type: 'tlmn_left',
            forfeitLose: true,
            penaltyGold,
            ...this.walletSnapshot(playerId),
            message: `Bạn đã thoát giữa ván! Bị xử THUA và trừ ${penaltyGold.toLocaleString()} Vàng.`
          }
        : { type: 'tlmn_left' }
    );

    room.players = room.players.filter((p) => p.id !== playerId);

    if (room.players.length === 0) {
      this.resetTLMNRoomToDefault(room);
      this.broadcastTLMNRoomsList();
      return;
    }

    if (room.hostId === playerId) {
      room.hostId = room.players[0].id;
      room.players[0].isHost = true;
      room.players[0].ready = true;
    }

    if (wasPlaying) {
      if (room.players.length === 1) {
        const survivor = room.players[0];
        const prize = room.betGold === 0 ? room.winPrize : room.betGold * Math.max(2, room.roundInitialCount);
        const netGain = (room.betGold === 0 ? room.winPrize : prize - room.betGold) + (survivor.roundChopDelta || 0);

        // Reset bàn chơi về mặc định sạch sẽ (không bài thừa, chủ bàn giữ quyền, giữ kết quả thắng vừa xử)
        room.status = 'resolved';
        room.winnerId = survivor.id;
        room.forfeitWin = true;
        room.currentTurnPlayerId = null;
        room.lastPlayPlayerId = null;
        room.tableCombo = null;
        room.roundInitialCount = 0;
        room.roundResults = [
          {
            id: survivor.id,
            name: survivor.name,
            rank: 1,
            cardCount: 0,
            isWinner: true,
            goldDelta: netGain,
            remainingCards: []
          },
          {
            id: playerId,
            name: leaving?.name || 'Đối thủ',
            rank: 2,
            cardCount: leaving?.hand?.length ?? 0,
            isWinner: false,
            goldDelta: -(room.betGold + penaltyGold) + (leaving?.roundChopDelta || 0),
            remainingCards: []
          }
        ];
        survivor.hand = [];
        survivor.passed = false;
        survivor.roundChopDelta = 0;
        survivor.ready = true;
        survivor.lastActionText = 'Chủ bàn (Thắng)';
        room.message = `${leaving?.name || 'Đối thủ'} đã thoát giữa ván! ${survivor.name} thắng +${prize.toLocaleString()} Vàng, bàn reset về mặc định!`;
        this.broadcastTLMNRoomState(room, { [survivor.id]: prize });
        this.broadcastTLMNRoomsList();
        return;
      }

      if (room.lastPlayPlayerId === playerId) {
        room.tableCombo = null;
        room.lastPlayPlayerId = null;
        for (const p of room.players) {
          p.passed = false;
        }
      }
      if (room.currentTurnPlayerId === playerId || !room.players.some((p) => p.id === room.currentTurnPlayerId)) {
        const nextReady = room.players.find((p) => !p.passed) || room.players[0];
        room.currentTurnPlayerId = nextReady.id;
      }
      room.message = `${leaving?.name || 'Người chơi'} đã rời bàn giữa ván (bị xử thua & phạt ${penaltyGold.toLocaleString()} Vàng).`;
    } else {
      if (room.status === 'resolved') {
        this.resetTLMNRoomToDefault(room);
      }
      room.message =
        room.players.length < 2
          ? `${leaving?.name || 'Người chơi'} đã rời bàn. Bàn đã reset về mặc định, chờ người chơi khác!`
          : `${leaving?.name || 'Người chơi'} đã rời bàn (${room.players.length}/4).`;
    }

    this.broadcastTLMNRoomState(room);
    this.broadcastTLMNRoomsList();
  }

  toggleTLMNReady(playerId) {
    const client = this.clients.get(playerId);
    const room = client?.tlmnRoomId ? this.tlmnRooms.get(client.tlmnRoomId) : null;
    if (!room || room.status === 'playing') return;
    const p = room.players.find((pl) => pl.id === playerId);
    if (!p || p.isHost) return;
    p.ready = !p.ready;
    p.lastActionText = p.ready ? 'Sẵn sàng' : 'Chờ sẵn sàng';
    room.message = `${p.name} ${p.ready ? 'đã Sẵn Sàng' : 'hủy Sẵn Sàng'}.`;
    this.broadcastTLMNRoomState(room);
  }

  startTLMNRound(playerId) {
    const client = this.clients.get(playerId);
    const room = client?.tlmnRoomId ? this.tlmnRooms.get(client.tlmnRoomId) : null;
    if (!room || room.status === 'playing') return false;
    if (room.hostId !== playerId) {
      this.sendTo(playerId, { type: 'error', message: 'Chỉ chủ bàn mới được bấm Chia Bài!' });
      return false;
    }
    if (room.players.length < 2) {
      this.sendTo(playerId, { type: 'error', message: 'Cần ít nhất 2 người chơi thực trong bàn để chia bài!' });
      return false;
    }
    if (!room.players.every((p) => p.isHost || p.ready)) {
      this.sendTo(playerId, { type: 'error', message: 'Có người chơi chưa bấm Sẵn Sàng!' });
      return false;
    }
    if (this.authStore && room.betGold > 0) {
      for (const p of room.players) {
        const c = this.clients.get(p.id);
        const bal = this.getAuthoritativeGold(c, 0);
        if (bal < room.betGold) {
          this.sendTo(playerId, { type: 'error', message: `${p.name} không đủ ${room.betGold.toLocaleString()} Vàng để đặt cược!` });
          return false;
        }
      }
    }

    const deck = createShuffledDeck();
    const goldDeltas = {};
    room.status = 'playing';
    room.roundId = (room.roundId || 0) + 1;
    room.tableCombo = null;
    room.lastPlayPlayerId = null;
    room.winnerId = null;
    room.forfeitWin = false;
    room.roundResults = [];
    room.roundInitialCount = room.players.length;

    let starter = room.players[0];
    let lowestStrength = Infinity;

    room.players.forEach((p, idx) => {
      p.hand = sortTLMNHand(deck.slice(idx * 13, idx * 13 + 13));
      p.passed = false;
      p.roundChopDelta = 0;
      p.lastActionText = '';
      if (room.betGold > 0) {
        goldDeltas[p.id] = -room.betGold;
      }
      if (p.hand.length > 0 && cardStrength(p.hand[0]) < lowestStrength) {
        lowestStrength = cardStrength(p.hand[0]);
        starter = p;
      }
    });

    room.currentTurnPlayerId = starter.id;
    room.message = `Đã chia bài (${room.players.length} tụ)! ${starter.name} cầm lá nhỏ nhất đi trước.`;
    this.broadcastTLMNRoomState(room, goldDeltas);
    this.broadcastTLMNRoomsList();
    return true;
  }

  playTLMNCards(playerId, rawCards) {
    const client = this.clients.get(playerId);
    const room = client?.tlmnRoomId ? this.tlmnRooms.get(client.tlmnRoomId) : null;
    if (!room || room.status !== 'playing') return false;
    if (room.currentTurnPlayerId !== playerId) {
      this.sendTo(playerId, { type: 'error', message: 'Chưa tới lượt đánh bài của bạn!' });
      return false;
    }

    const seat = room.players.find((p) => p.id === playerId);
    if (!seat || !Array.isArray(rawCards)) return false;

    // Xác thực tất cả lá bài gửi lên thực sự có trên tay người chơi
    const matched = [];
    const usedIdx = new Set();
    for (const c of rawCards) {
      const idx = seat.hand.findIndex((h, i) => !usedIdx.has(i) && h.rank === c?.rank && h.suit === c?.suit);
      if (idx === -1) {
        this.sendTo(playerId, { type: 'error', message: 'Lá bài không có trên tay bạn!' });
        return false;
      }
      usedIdx.add(idx);
      matched.push(seat.hand[idx]);
    }

    if (!canBeatTLMN(matched, room.tableCombo)) {
      this.sendTo(playerId, { type: 'error', message: 'Bộ bài không hợp lệ hoặc không lớn hơn bài trên bàn!' });
      return false;
    }

    const nextCombo = classifyTLMNCombo(matched);
    const goldDeltas = {};

    // Thưởng chặt Heo nếu chặt 2 đơn/đôi
    if (
      room.tableCombo &&
      room.betGold > 0 &&
      room.tableCombo.highRank === 15 &&
      (nextCombo.type === 'four_kind' || nextCombo.type === 'three_pairs' || nextCombo.type === 'four_pairs')
    ) {
      const chopBonus = Math.round(room.betGold * 0.5);
      goldDeltas[playerId] = chopBonus;
      seat.roundChopDelta = (seat.roundChopDelta || 0) + chopBonus;
      if (room.lastPlayPlayerId && room.lastPlayPlayerId !== playerId) {
        goldDeltas[room.lastPlayPlayerId] = -chopBonus;
        const victim = room.players.find((p) => p.id === room.lastPlayPlayerId);
        if (victim) victim.roundChopDelta = (victim.roundChopDelta || 0) - chopBonus;
      }
    }

    seat.hand = seat.hand.filter((_, i) => !usedIdx.has(i));
    room.tableCombo = nextCombo;
    room.lastPlayPlayerId = playerId;
    seat.lastActionText = nextCombo.label;

    if (seat.hand.length === 0) {
      const winPrize = room.betGold === 0 ? room.winPrize : room.betGold * Math.max(2, room.roundInitialCount);
      goldDeltas[playerId] = (goldDeltas[playerId] || 0) + winPrize;
      room.status = 'resolved';
      room.winnerId = playerId;
      room.currentTurnPlayerId = null;

      const sortedLosers = room.players
        .filter((p) => p.id !== playerId)
        .sort((a, b) => a.hand.length - b.hand.length);

      const results = [
        {
          id: seat.id,
          name: seat.name,
          rank: 1,
          cardCount: 0,
          isWinner: true,
          goldDelta: (room.betGold === 0 ? room.winPrize : winPrize - room.betGold) + (seat.roundChopDelta || 0),
          remainingCards: []
        }
      ];
      sortedLosers.forEach((loser, idx) => {
        results.push({
          id: loser.id,
          name: loser.name,
          rank: idx + 2,
          cardCount: loser.hand.length,
          isWinner: false,
          goldDelta: -room.betGold + (loser.roundChopDelta || 0),
          remainingCards: [...loser.hand]
        });
      });
      room.roundResults = results;

      for (const p of room.players) {
        if (this.authStore) {
          this.authStore.grantExp(p.id, p.id === playerId ? 35 : 10);
          const refreshed = this.authStore.getAccountById(p.id);
          if (refreshed) p.level = refreshed.level;
        }
        p.ready = p.isHost;
        p.passed = false;
        p.lastActionText = p.id === playerId ? 'TỚI NHẤT!' : `Thua (${p.hand.length} lá)`;
        p.hand = [];
      }
      room.message = `TỚI NHẤT! ${seat.name} thắng ván này và nhận +${winPrize.toLocaleString()} Vàng!`;
      this.broadcastTLMNRoomState(room, goldDeltas);
      this.broadcastTLMNRoomsList();
      return true;
    }

    this.advanceTLMNTurn(room);
    this.broadcastTLMNRoomState(room, goldDeltas);
    return true;
  }

  passTLMNTurn(playerId) {
    const client = this.clients.get(playerId);
    const room = client?.tlmnRoomId ? this.tlmnRooms.get(client.tlmnRoomId) : null;
    if (!room || room.status !== 'playing') return false;
    if (room.currentTurnPlayerId !== playerId) {
      this.sendTo(playerId, { type: 'error', message: 'Chưa tới lượt của bạn!' });
      return false;
    }
    if (!room.tableCombo) {
      this.sendTo(playerId, { type: 'error', message: 'Bạn đang mở vòng mới, không thể Bỏ Lượt!' });
      return false;
    }

    const seat = room.players.find((p) => p.id === playerId);
    if (seat) {
      seat.passed = true;
      seat.lastActionText = 'Bỏ lượt';
    }
    this.advanceTLMNTurn(room);
    this.broadcastTLMNRoomState(room);
    return true;
  }

  advanceTLMNTurn(room, fallbackNextId = null) {
    if (room.players.length === 0) return;
    if (fallbackNextId) {
      room.currentTurnPlayerId = fallbackNextId;
      return;
    }

    const curIdx = Math.max(0, room.players.findIndex((p) => p.id === room.currentTurnPlayerId));
    for (let step = 1; step <= room.players.length; step++) {
      const candidate = room.players[(curIdx + step) % room.players.length];
      if (candidate.id === room.lastPlayPlayerId) {
        room.currentTurnPlayerId = candidate.id;
        room.tableCombo = null;
        for (const p of room.players) {
          p.passed = false;
        }
        room.message = `Mọi người bỏ lượt! ${candidate.name} thắng vòng và đánh tự do.`;
        return;
      }
      if (!candidate.passed) {
        room.currentTurnPlayerId = candidate.id;
        room.message = `Tới lượt ${candidate.name}...`;
        return;
      }
    }
  }
}

/**
 * Gắn WebSocket upgrade handler chuẩn RFC 6455 vào bất kỳ Node HTTP Server nào (Standalone hoặc Vite dev server).
 */
export function attachRoomWebSocketServer(
  httpServer,
  roomManager = new RoomManager(),
  wsPath = '/ws',
  destroyOtherPaths = false,
  opts = {}
) {
  const authStore = opts.authStore || roomManager.authStore || null;
  const requireAuth = Boolean(opts.requireAuth && authStore);
  const maxFrameBytes = opts.maxFrameBytes ?? 32 * 1024;
  const maxMsgsPerSecond = opts.maxMsgsPerSecond ?? 25;

  httpServer.on('upgrade', (req, socket) => {
    const rawUrl = req.url || '';
    const qIdx = rawUrl.indexOf('?');
    const reqUrl = qIdx >= 0 ? rawUrl.slice(0, qIdx) : rawUrl;
    if (reqUrl !== wsPath) {
      // Tuyệt đối không cướp hoặc đóng socket của Vite HMR (/) khi nhúng chung Vite dev server
      if (destroyOtherPaths) {
        socket.destroy();
      }
      return;
    }

    // Chống Cross-Site WebSocket Hijacking (CSWSH): kiểm tra Origin nếu trình duyệt gửi kèm
    const originHeader = req.headers.origin;
    const hostHeader = req.headers.host;
    if (originHeader && hostHeader) {
      try {
        const parsed = new URL(originHeader);
        if (parsed.host !== hostHeader) {
          socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
          socket.destroy();
          return;
        }
      } catch {
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
        socket.destroy();
        return;
      }
    }

    let authedAccount = null;
    if (authStore) {
      const searchParams = new URLSearchParams(qIdx >= 0 ? rawUrl.slice(qIdx + 1) : '');
      const ticket = searchParams.get('ticket') || '';
      authedAccount = authStore.redeemWsTicket(ticket);
      if (requireAuth && !authedAccount) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }
    }

    const key = req.headers['sec-websocket-key'];
    if (!key) {
      socket.destroy();
      return;
    }

    const accept = crypto
      .createHash('sha1')
      .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
      .digest('base64');

    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
        'Upgrade: websocket\r\n' +
        'Connection: Upgrade\r\n' +
        `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
    );

    let recvBuf = Buffer.alloc(0);
    let msgWindowStart = Date.now();
    let msgCountInWindow = 0;

    const sendFn = (payload) => {
      if (socket.destroyed) return;
      socket.write(encodeWsTextFrame(JSON.stringify(payload)));
    };

    const forwarded = req.headers['x-forwarded-for'];
    const remoteIp = forwarded || req.socket?.remoteAddress || '127.0.0.1';
    const playerId = roomManager.registerClient(sendFn, { ip: remoteIp, account: authedAccount });
    // A previous socket for this account may close after a new login.
    const isCurrent = () => roomManager.clients.get(playerId)?.send === sendFn;
    const detach = () => {
      if (isCurrent()) roomManager.unregisterClient(playerId);
    };

    socket.on('data', (chunk) => {
      if (!isCurrent()) return socket.destroy();
      if (recvBuf.length + chunk.length > maxFrameBytes) {
        roomManager.unregisterClient(playerId);
        socket.destroy();
        return;
      }
      recvBuf = Buffer.concat([recvBuf, chunk]);
      const parsed = decodeWsFrames(recvBuf);
      recvBuf = parsed.remaining;

      const now = Date.now();
      if (now - msgWindowStart >= 1000) {
        msgWindowStart = now;
        msgCountInWindow = 0;
      }

      for (const frame of parsed.messages) {
        if (frame.type === 'ping') {
          if (!socket.destroyed) socket.write(encodeWsPongFrame(frame.payload));
        } else if (frame.type === 'text') {
          msgCountInWindow += 1;
          if (msgCountInWindow > maxMsgsPerSecond) {
            roomManager.sendTo(playerId, { type: 'error', message: 'Gửi thao tác quá nhanh, kết nối bị ngắt!' });
            roomManager.unregisterClient(playerId);
            socket.destroy();
            return;
          }
          try {
            const msg = JSON.parse(frame.text);
            roomManager.handleMessage(playerId, msg);
          } catch {
            // Bỏ qua JSON lỗi từ client
          }
        }
      }

      if (parsed.closed) {
        roomManager.unregisterClient(playerId);
        socket.end();
      }
    });

    socket.on('close', detach);
    socket.on('error', detach);
  });

  return roomManager;
}
