import type { AuthStore } from './authCore.mjs';
import type { RoomState, RoomSummary, TLMNCardWire, TLMNRoomSnapshot, TLMNRoomSummary } from '../src/network/roomProtocol';

export function encodeWsTextFrame(text: string): Uint8Array;
export function encodeWsPongFrame(payload?: Uint8Array): Uint8Array;
export function decodeWsFrames(buffer: Uint8Array): {
  messages: Array<{ type: 'ping'; payload: Uint8Array } | { type: 'text'; text: string }>;
  remaining: Uint8Array;
  closed: boolean;
};

export class RoomManager {
  constructor(opts?: { authStore?: AuthStore | null });
  authStore: AuthStore | null;
  clients: Map<string, { id: string; accountId: string | null; roomId: string | null }>;
  rooms: Map<string, RoomState>;
  tlmnRooms: Map<string, unknown>;
  registerClient(sendFn: (payload: unknown) => void, meta?: { ip?: string; timeZone?: string; account?: Record<string, unknown> | null }): string;
  unregisterClient(playerId: string): void;
  listRooms(): RoomSummary[];
  listTLMNRooms(): TLMNRoomSummary[];
  joinTLMNRoom(playerId: string, roomId: string, clientGold?: number): boolean;
  leaveTLMNRoom(playerId: string): void;
  resetTLMNTable(playerId: string): boolean;
  toggleTLMNReady(playerId: string): void;
  startTLMNRound(playerId: string): boolean;
  playTLMNCards(playerId: string, rawCards: TLMNCardWire[]): boolean;
  passTLMNTurn(playerId: string): boolean;
  buildTLMNClientSnapshot(room: unknown, viewerId: string): TLMNRoomSnapshot;
  createRoom(playerId: string, opts?: { name?: string; mapId?: string; mode?: '1v1' | '2v2' }): RoomState | null;
  joinRoom(playerId: string, roomId: string): boolean;
  quickJoin(playerId: string): boolean;
  leaveRoom(playerId: string): void;
  handleMessage(playerId: string, msg: Record<string, unknown>): void;
}

export function attachRoomWebSocketServer(
  httpServer: unknown,
  roomManager?: RoomManager,
  wsPath?: string,
  destroyOtherPaths?: boolean,
  opts?: { authStore?: AuthStore | null; requireAuth?: boolean; maxFrameBytes?: number; maxMsgsPerSecond?: number }
): RoomManager;
