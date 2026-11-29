import {
  ClientToServerMessage,
  OnlineRoomMode,
  RoomMatchAction,
  RoomPlayerProfile,
  RoomPlayerSnapshot,
  RoomState,
  RoomSummary,
  ServerToClientMessage,
  TLMNCardWire,
  TLMNRoomSnapshot,
  TLMNRoomSummary
} from './roomProtocol';
import { TLMN_ROOMS } from '../../shared/tlmnRules.mjs';
import { MapId } from '../types/game';
import { PlayerStore } from '../systems/PlayerStore';
import { AuthClient } from './AuthClient';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected';

export class RoomClient {
  private ws: WebSocket | null = null;
  private actionSeq: number = 1;
  private manualUrl: string | null = null;

  public status: ConnectionStatus = 'disconnected';
  public playerId: string | null = null;
  public onlineCount: number = 0;
  public rooms: RoomSummary[] = [];
  public currentRoom: RoomState | null = null;
  public tlmnRooms: TLMNRoomSummary[] = TLMN_ROOMS.map((r) => ({
    ...r,
    status: 'waiting',
    playerCount: 0,
    maxPlayers: 4
  }));
  public tlmnCurrentRoom: TLMNRoomSnapshot | null = null;
  public lastError: string = '';
  public lanJoinUrls: string[] = [];

  public onStateChange?: () => void;
  public onMatchStarted?: (room: RoomState) => void;
  public onMatchAction?: (actorId: string, action: RoomMatchAction) => void;
  public onTurnSynced?: (nextActorId: string, wind: { speed: number; direction: 1 | -1 }, snapshots?: RoomPlayerSnapshot[]) => void;
  public onMatchForfeitWin?: (winnerTeam: 1 | 2, leftPlayerName: string) => void;
  public onMatchPlayerLeft?: (leftPlayerId: string, leftPlayerName: string, nextActorId: string | null) => void;
  public onRoomForfeitLose?: (penaltyGold: number, message: string) => void;
  public onTLMNRoomUpdated?: (room: TLMNRoomSnapshot, goldDelta?: number) => void;
  public onTLMNForfeitLose?: (penaltyGold: number, message: string) => void;
  public onAuthRequired?: (message?: string) => void;
  public onSessionKicked?: (message: string) => void;

  public async fetchLanJoinUrls(): Promise<void> {
    if (typeof fetch !== 'function' || typeof window === 'undefined') return;
    try {
      const res = await fetch('/api/lan-ip');
      if (!res.ok) return;
      const data = (await res.json()) as { ips?: string[] };
      const port = window.location.port;
      const proto = window.location.protocol;
      const portSuffix = port ? `:${port}` : '';
      this.lanJoinUrls = (data.ips ?? []).map((ip) => `${proto}//${ip}${portSuffix}`);
      this.onStateChange?.();
    } catch {
      // Bỏ qua nếu không có endpoint LAN
    }
  }

  public getDefaultWsUrl(): string {
    if (this.manualUrl) return this.manualUrl;
    if (typeof window === 'undefined') return 'ws://127.0.0.1:3001/ws';
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  public buildLocalProfile(): RoomPlayerProfile {
    const store = PlayerStore.getInstance();
    const prof = store.profile;
    const stats = store.calculateStats();
    let timeZone: string | undefined;
    try {
      timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      timeZone = undefined;
    }
    return {
      name: prof.name,
      level: prof.level,
      weaponId: prof.equipped.weapon?.weaponId ?? 'bazooka',
      enhanceLevel: prof.equipped.weapon?.enhanceLevel ?? 0,
      hatStyle: prof.equipped.hat?.cosmeticStyle,
      clothStyle: prof.equipped.cloth?.cosmeticStyle,
      wingStyle: prof.equipped.wing?.cosmeticStyle,
      preferredTeam: prof.preferredTeam ?? 1,
      timeZone,
      stats
    };
  }

  public connect(customUrl?: string): void {
    if (typeof WebSocket === 'undefined') return;
    if (customUrl) {
      this.manualUrl = customUrl.trim();
    }
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    if (this.status === 'connecting') return;

    this.status = 'connecting';
    this.lastError = '';
    this.fetchLanJoinUrls();
    this.onStateChange?.();

    const startSocket = async () => {
      let url = this.getDefaultWsUrl();
      const token = PlayerStore.getInstance().getSessionToken();
      if (token) {
        const res = await AuthClient.requestWsTicket();
        if (res.unauthorized) {
          this.status = 'disconnected';
          this.lastError = res.message || 'Phiên đăng nhập hết hạn, vui lòng đăng nhập lại!';
          this.onAuthRequired?.(this.lastError);
          this.onStateChange?.();
          return;
        }
        if (res.ok && res.ticket) {
          const sep = url.includes('?') ? '&' : '?';
          url = `${url}${sep}ticket=${encodeURIComponent(res.ticket)}`;
        }
      }

      try {
        const sock = new WebSocket(url);
        this.ws = sock;

        sock.onopen = () => {
          this.status = 'connected';
          this.lastError = '';
          this.send({ type: 'hello', profile: this.buildLocalProfile() });
          this.send({ type: 'tlmn_list_rooms' });
          this.onStateChange?.();
        };

        sock.onmessage = (ev) => {
          try {
            const msg = JSON.parse(String(ev.data)) as ServerToClientMessage;
            this.handleServerMessage(msg);
          } catch {
            // Bỏ qua frame không hợp lệ
          }
        };

        sock.onerror = () => {
          this.lastError = 'Không kết nối được máy chủ phòng (/ws). Hãy đăng nhập hợp lệ hoặc kiểm tra server.';
          this.onStateChange?.();
        };

        sock.onclose = () => {
          this.status = 'disconnected';
          this.ws = null;
          this.onStateChange?.();
        };
      } catch {
        this.status = 'disconnected';
        this.lastError = 'Trình duyệt không thể mở kết nối WebSocket tới máy chủ phòng.';
        this.onStateChange?.();
      }
    };

    void startSocket();
  }

  public disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.status = 'disconnected';
    this.playerId = null;
    this.currentRoom = null;
    this.tlmnCurrentRoom = null;
  }

  public send(msg: ClientToServerMessage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  public syncProfile(): void {
    this.send({ type: 'update_profile', profile: this.buildLocalProfile() });
  }

  public refreshRooms(): void {
    if (this.status !== 'connected') {
      this.connect();
      return;
    }
    this.send({ type: 'list_rooms' });
  }

  public createRoom(name?: string, mapId: MapId = 'windy_canyon', mode: OnlineRoomMode = '1v1'): void {
    this.syncProfile();
    this.send({ type: 'create_room', name, mapId, mode });
  }

  public joinRoom(roomId: string): void {
    this.syncProfile();
    this.send({ type: 'join_room', roomId });
  }

  public quickJoin(): void {
    this.syncProfile();
    this.send({ type: 'quick_join' });
  }

  public leaveRoom(): void {
    this.send({ type: 'leave_room' });
  }

  public switchTeam(): void {
    this.send({ type: 'switch_team' });
  }

  public toggleReady(): void {
    this.send({ type: 'toggle_ready' });
  }

  public updateRoomConfig(patch: { mapId?: MapId; mode?: OnlineRoomMode; name?: string }): void {
    this.send({ type: 'update_room_config', ...patch });
  }

  public sendChat(text: string): void {
    const cleaned = text.trim();
    if (cleaned) {
      this.send({ type: 'room_chat', text: cleaned });
    }
  }

  public startMatch(): void {
    this.send({ type: 'start_match' });
  }

  public sendMatchAction(action: RoomMatchAction): void {
    this.send({ type: 'match_action', seq: this.actionSeq++, action });
  }

  public returnToRoomAfterMatch(): void {
    this.send({ type: 'end_match_to_room' });
  }

  private handleServerMessage(msg: ServerToClientMessage): void {
    switch (msg.type) {
      case 'welcome':
        this.playerId = msg.playerId;
        this.onlineCount = msg.onlineCount;
        this.rooms = msg.rooms;
        if (typeof msg.gold === 'number') {
          const store = PlayerStore.getInstance();
          store.profile.gold = msg.gold;
          store.save();
        }
        break;
      case 'rooms_list':
        this.onlineCount = msg.onlineCount;
        this.rooms = msg.rooms;
        break;
      case 'room_joined':
      case 'room_updated':
        this.currentRoom = msg.room;
        this.lastError = '';
        break;
      case 'room_left':
        this.currentRoom = null;
        if (msg.forfeitLose && msg.penaltyGold && msg.penaltyGold > 0) {
          const store = PlayerStore.getInstance();
          store.profile.gold = Math.max(0, store.profile.gold - msg.penaltyGold);
          store.save();
          const errText = msg.message || `Bạn đã thoát trận giữa chừng! Bị xử thua và trừ ${msg.penaltyGold} Vàng.`;
          this.lastError = errText;
          this.onRoomForfeitLose?.(msg.penaltyGold, errText);
        }
        break;
      case 'room_chat':
        if (this.currentRoom) {
          this.currentRoom.chat.push(msg.message);
          if (this.currentRoom.chat.length > 25) this.currentRoom.chat.shift();
        }
        break;
      case 'match_started':
        this.currentRoom = msg.room;
        this.onMatchStarted?.(msg.room);
        break;
      case 'match_action':
        this.onMatchAction?.(msg.actorId, msg.action);
        break;
      case 'turn_synced':
        if (this.currentRoom) {
          this.currentRoom.wind = msg.wind;
          this.currentRoom.currentTurnActorId = msg.nextActorId;
        }
        this.onTurnSynced?.(msg.nextActorId, msg.wind, msg.snapshots);
        break;
      case 'match_forfeit_win':
        this.currentRoom = msg.room;
        this.onMatchForfeitWin?.(msg.winnerTeam, msg.leftPlayerName);
        break;
      case 'match_player_left':
        this.currentRoom = msg.room;
        this.onMatchPlayerLeft?.(msg.leftPlayerId, msg.leftPlayerName, msg.nextActorId);
        break;
      case 'tlmn_rooms_list':
        this.tlmnRooms = msg.rooms;
        this.onStateChange?.();
        break;
      case 'tlmn_room_state': {
        this.tlmnCurrentRoom = msg.room;
        if (typeof msg.goldDelta === 'number' && msg.goldDelta !== 0) {
          const store = PlayerStore.getInstance();
          store.profile.gold = Math.max(0, store.profile.gold + msg.goldDelta);
          store.save();
        }
        this.onTLMNRoomUpdated?.(msg.room, msg.goldDelta);
        this.onStateChange?.();
        break;
      }
      case 'tlmn_left':
        this.tlmnCurrentRoom = null;
        if (msg.forfeitLose) {
          const penalty = msg.penaltyGold ?? 0;
          if (penalty > 0) {
            const store = PlayerStore.getInstance();
            store.profile.gold = Math.max(0, store.profile.gold - penalty);
            store.save();
          }
          const errText = msg.message || `Bạn đã thoát giữa ván! Bị xử THUA và trừ ${penalty.toLocaleString()} Vàng.`;
          this.lastError = errText;
          this.onTLMNForfeitLose?.(penalty, errText);
        }
        this.onStateChange?.();
        break;
      case 'session_kicked':
        this.lastError = msg.message;
        this.disconnect();
        this.onSessionKicked?.(msg.message);
        return;
      case 'error':
        this.lastError = msg.message;
        break;
      default:
        break;
    }
    this.onStateChange?.();
  }

  public tlmnListRooms(): void {
    if (this.status !== 'connected') {
      this.connect();
      return;
    }
    this.send({ type: 'tlmn_list_rooms' });
  }

  public tlmnJoinRoom(roomId: string): void {
    this.syncProfile();
    const gold = PlayerStore.getInstance().profile.gold;
    this.send({ type: 'tlmn_join_room', roomId, gold });
  }

  public tlmnLeaveRoom(): void {
    this.send({ type: 'tlmn_leave_room' });
  }

  public tlmnResetTable(): void {
    this.send({ type: 'tlmn_reset_table' });
  }

  public tlmnToggleReady(): void {
    this.send({ type: 'tlmn_toggle_ready' });
  }

  public tlmnStartRound(): void {
    const gold = PlayerStore.getInstance().profile.gold;
    this.send({ type: 'tlmn_start_round', gold });
  }

  public tlmnPlay(cards: TLMNCardWire[]): void {
    this.send({ type: 'tlmn_play', cards });
  }

  public tlmnPass(): void {
    this.send({ type: 'tlmn_pass' });
  }
}
