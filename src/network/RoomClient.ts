import { appearance } from '../data/equipmentVisuals';
import type { FieldProgress } from '../../shared/fieldRules.mjs';
import type { SocialZone, FieldState, FieldEffect } from './roomProtocol';
import {
  ClientToServerMessage,
  OnlineRoomMode,
  RoomMatchAction,
  RoomPlayerProfile,
  RoomPlayerSnapshot,
  RoomState,
  RoomSummary,
  ServerToClientMessage,
  TownPlayer,
  TownQuest,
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
  private connectionAttempt = 0;
  public townZone: SocialZone | null = null;
  public fieldState?: FieldState;
  public fieldProgress?: FieldProgress;
  public fieldNotice?: { text: string; until: number };
  public fieldEffects: (FieldEffect & { start: number })[] = [];
  public readonly townPlayers = new Map<string, TownPlayer>();
  public readonly townSpeech = new Map<string, { text: string; until: number }>();
  public readonly townJumps = new Map<string, number>();
  public readonly townMessages: { name: string; text: string }[] = [];
  public townQuest?: TownQuest;
  public townQuestError?: string;
  private nextSpeech = 0;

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
  public onAuthRequired?: () => void;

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
      hasWeapon: !!prof.equipped.weapon,
      enhanceLevel: prof.equipped.weapon?.enhanceLevel ?? 0,
      ...appearance(prof.equipped),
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
    const attempt = ++this.connectionAttempt;
    this.lastError = '';
    this.fetchLanJoinUrls();
    this.onStateChange?.();

    const startSocket = async () => {
      let url = this.getDefaultWsUrl();
      const token = PlayerStore.getInstance().getSessionToken();
      if (token) {
        const res = await AuthClient.requestWsTicket();
        if (attempt !== this.connectionAttempt) return;
        if (res.unauthorized) {
          this.status = 'disconnected';
          this.lastError = 'Phiên đăng nhập hết hạn, vui lòng đăng nhập lại!';
          this.onAuthRequired?.();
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
          if (this.ws !== sock) return;
          this.status = 'connected';
          this.lastError = '';
          this.send({ type: 'hello', profile: this.buildLocalProfile() });
          if (this.townZone) this.send({ type: 'town_join', zone: this.townZone });
          this.send({ type: 'tlmn_list_rooms' });
          this.onStateChange?.();
        };

        sock.onmessage = (ev) => {
          if (this.ws !== sock) return;
          try {
            const msg = JSON.parse(String(ev.data)) as ServerToClientMessage;
            this.handleServerMessage(msg);
          } catch {
            // Bỏ qua frame không hợp lệ
          }
        };

        sock.onerror = () => {
          if (this.ws !== sock) return;
          this.lastError = 'Không kết nối được máy chủ phòng (/ws). Hãy đăng nhập hợp lệ hoặc kiểm tra server.';
          this.onStateChange?.();
        };

        sock.onclose = () => {
          if (this.ws !== sock) return;
          this.townPlayers.clear();
          this.fieldState = undefined;
          this.fieldEffects = [];
          this.townSpeech.clear();
          this.townJumps.clear();
          this.townQuest = undefined;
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
    this.connectionAttempt++;
    this.leaveTown();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.status = 'disconnected';
    this.currentRoom = null;
  }

  public send(msg: ClientToServerMessage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  public canSayInTown(): boolean {
    return this.townPlayers.size > 0 && Date.now() >= this.nextSpeech;
  }

  public sayInTown(message: string): boolean {
    const text = message.trim();
    if (!text || text.length > 120 || !this.canSayInTown()) return false;
    if (!this.send({ type: 'town_say', text })) return false;
    this.nextSpeech = Date.now() + 1050;
    return true;
  }

  private clearTown(): void {
    this.fieldState = undefined;
    this.fieldProgress = undefined;
    this.fieldNotice = undefined;
    this.fieldEffects = [];
    this.townPlayers.clear();
    this.townSpeech.clear();
    this.townJumps.clear();
    this.townMessages.length = 0;
    this.townQuest = undefined;
    this.townQuestError = undefined;
  }

  public enterTown(zone: SocialZone): void {
    if (this.townZone === zone) return;
    this.townZone = zone;
    this.clearTown();
    if (this.status === 'connected') {
      this.syncProfile();
      this.send({ type: 'town_join', zone });
    } else {
      this.connect();
    }
  }

  public leaveTown(): void {
    if (!this.townZone) return;
    this.townZone = null;
    this.clearTown();
    this.send({ type: 'town_leave' });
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
    const wallet = 'gold' in msg && typeof msg.gold === 'number' ? { ...msg, gold: msg.gold } : null;
    if (wallet) {
      const store = PlayerStore.getInstance();
      store.applyWallet(wallet);
      store.save();
    }
    switch (msg.type) {
      case 'field_state':
        if (this.townZone === 'field') this.fieldState = msg.state;
        return;
      case 'field_progress':
        if (this.townZone !== 'field') return;
        this.fieldProgress = msg.progress;
        if (msg.message) this.fieldNotice = { text: msg.message, until: Date.now() + 2700 };
        return;
      case 'field_fx':
        if (this.townZone === 'field') {
          if (this.fieldEffects.length >= 96) this.fieldEffects.shift();
          this.fieldEffects.push({ ...msg.fx, start: Date.now() });
        }
        return;
      case 'town_roster':
        if (msg.zone !== this.townZone) return;
        this.townPlayers.clear();
        for (const player of msg.players) this.townPlayers.set(player.id, player);
        for (const id of this.townSpeech.keys()) if (!this.townPlayers.has(id)) this.townSpeech.delete(id);
        for (const id of this.townJumps.keys()) if (!this.townPlayers.has(id)) this.townJumps.delete(id);
        break;
      case 'town_position': {
        if (msg.zone !== this.townZone) return;
        const peer = this.townPlayers.get(msg.id);
        if (peer) Object.assign(peer, { x: msg.x, y: msg.y, facing: msg.facing });
        break;
      }
      case 'town_quest':
        if (msg.zone !== this.townZone) return;
        this.townQuest = msg.quest;
        this.townQuestError = msg.error;
        break;
      case 'town_jump':
        if (msg.zone !== this.townZone || msg.id === this.playerId || !this.townPlayers.has(msg.id)) return;
        this.townJumps.set(msg.id, Date.now());
        break;
      case 'town_say':
        if (msg.zone !== this.townZone || !this.townPlayers.has(msg.id)) return;
        this.townMessages.push({ name: msg.name, text: msg.text });
        if (this.townMessages.length > 50) this.townMessages.shift();
        this.townSpeech.set(msg.id, { text: msg.text, until: Date.now() + 4500 });
        break;
      case 'welcome':
        this.playerId = msg.playerId;
        this.onlineCount = msg.onlineCount;
        this.rooms = msg.rooms;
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
          if (!wallet) {
            const store = PlayerStore.getInstance();
            store.profile.gold = Math.max(0, store.profile.gold - msg.penaltyGold);
            store.save();
          }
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
        if (!wallet && typeof msg.goldDelta === 'number' && msg.goldDelta !== 0) {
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
          if (!wallet && penalty > 0) {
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
