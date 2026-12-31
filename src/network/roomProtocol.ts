import { EquipmentCosmeticStyle, ItemId, MapId, PlayerStats, WeaponId, WeaponSkin, WindState } from '../types/game';
import type { TownZone } from '../../shared/townRules.mjs';
import type { FieldProgress, Skill } from '../../shared/fieldRules.mjs';

export type SocialZone = TownZone | 'field';
export interface FieldPoint { x: number; y: number }
export interface Outfit {
  character: 'male' | 'female'; weaponTier: number; armorTier: number;
  weaponStyle?: 'warden'; armorStyle?: 'warden';
}
export interface Fighter extends FieldPoint, Outfit {
  id: string; hp: number; maxHp: number; yaw: number; dashing: boolean; level: number; revive: number;
}
export interface Monster extends FieldPoint {
  id: number; kind: number; hp: number; yaw: number; frozen: boolean;
  strike: (FieldPoint & { remaining: number }) | null;
}
export interface Loot extends FieldPoint {
  id: number; type: 'armor' | 'weapon' | 'potion' | 'gold'; name: string;
  fromX: number; fromY: number; rarity: number; age: number; style?: 'warden';
}
export interface FieldState {
  hunt: number;
  players: Fighter[];
  mobs: Monster[];
  drops: Loot[];
  cd: Record<Skill, number>;
}
export interface FieldEffect extends FieldPoint {
  kind: Skill | 'hit' | 'damage' | 'death' | 'impact' | 'level' | 'loot';
  id: string | number; target?: string | number; boss: boolean; crit: boolean;
  fromX: number; fromY: number; value: number;
}


export type OnlineRoomMode = '1v1' | '2v2';
export type OnlineRoomStatus = 'waiting' | 'playing';

export interface RoomPlayerProfile {
  name: string;
  level: number;
  weaponId: WeaponId;
  hasWeapon?: boolean;
  enhanceLevel: number;
  weaponSkin?: WeaponSkin;
  hatStyle?: EquipmentCosmeticStyle;
  clothStyle?: EquipmentCosmeticStyle;
  wingStyle?: EquipmentCosmeticStyle;
  preferredTeam?: 1 | 2;
  timeZone?: string;
  location?: string;
  stats: PlayerStats;
}

export interface TownQuest {
  accepted: boolean;
  steps: number[];
  claimed: boolean;
}

export interface TownPosition {
  id: string;
  x: number;
  y: number;
  facing: 1 | -1;
}

export interface TownPlayer extends TownPosition, Pick<RoomPlayerProfile,
  'name' | 'hatStyle' | 'clothStyle' | 'wingStyle' | 'weaponSkin' | 'enhanceLevel'> {
  weaponId?: WeaponId;
}

export interface RoomPlayer extends RoomPlayerProfile {
  id: string;
  team: 1 | 2;
  ready: boolean;
  isHost: boolean;
  spawnX?: number;
  facing?: 1 | -1;
}

export interface RoomPlayerSnapshot {
  id: string;
  x: number;
  y: number;
  hp: number;
  isAlive: boolean;
  facing: 1 | -1;
  weaponAngle: number;
  delay?: number;
}

export interface RoomSummary {
  roomId: string;
  name: string;
  hostName: string;
  mapId: MapId;
  mode: OnlineRoomMode;
  status: OnlineRoomStatus;
  playerCount: number;
  maxPlayers: number;
}

export interface RoomChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  at: number;
}

export interface RoomState {
  roomId: string;
  name: string;
  hostId: string;
  mapId: MapId;
  mode: OnlineRoomMode;
  status: OnlineRoomStatus;
  maxPlayers: number;
  matchSeed: number;
  wind: WindState;
  currentTurnActorId: string | null;
  players: RoomPlayer[];
  chat: RoomChatMessage[];
}

export type RoomMatchAction =
  | { kind: 'sync_pose'; x: number; y: number; facing: 1 | -1; weaponAngle: number; trueAngle: number }
  | { kind: 'use_item'; itemId: ItemId }
  | { kind: 'fire'; angle: number; trueAngle: number; facing: 1 | -1; power: number; x: number; y: number; isCrits: boolean[] }
  | { kind: 'pass' }
  | { kind: 'turn_done'; nextActorId: string; wind: WindState; snapshots?: RoomPlayerSnapshot[] }
  | { kind: 'match_over'; winnerTeam: 1 | 2 };

export interface TLMNRoomSummary {
  id: string;
  code: string;
  name: string;
  betGold: number;
  minGold: number;
  winPrize: number;
  difficultyLabel: string;
  status: 'waiting' | 'playing';
  playerCount: number;
  maxPlayers: number;
}

export interface TLMNPublicPlayer {
  id: string;
  name: string;
  level: number;
  location?: string;
  ready: boolean;
  isHost: boolean;
  cardCount: number;
  passed: boolean;
  lastActionText: string;
}

export interface TLMNCardWire {
  suit: 'spades' | 'hearts' | 'diamonds' | 'clubs';
  rank: 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';
}

export interface TLMNComboWire {
  type: 'single' | 'pair' | 'triple' | 'straight' | 'three_pairs' | 'four_kind' | 'four_pairs' | 'invalid';
  length: number;
  highScore: number;
  highRank: number;
  cards: TLMNCardWire[];
  label: string;
}

export interface TLMNPlayerResult {
  id: string;
  name: string;
  rank: number;
  cardCount: number;
  isWinner: boolean;
  goldDelta: number;
  remainingCards: TLMNCardWire[];
}

export interface TLMNRoomSnapshot {
  id: string;
  code: string;
  name: string;
  betGold: number;
  minGold: number;
  winPrize: number;
  difficultyLabel: string;
  hostId: string | null;
  status: 'waiting' | 'playing' | 'resolved';
  roundId: number;
  currentTurnPlayerId: string | null;
  lastPlayPlayerId: string | null;
  tableCombo: TLMNComboWire | null;
  players: TLMNPublicPlayer[];
  myHand: TLMNCardWire[];
  winnerId: string | null;
  forfeitWin?: boolean;
  roundResults?: TLMNPlayerResult[];
  message: string;
}

export type ClientToServerMessage =
  | { type: 'field_move'; x: number; y: number }
  | { type: 'field_stop' }
  | { type: 'field_skill'; skill: Skill; x: number; y: number }
  | { type: 'field_item'; action: 'equip' | 'sell'; id: string }
  | { type: 'field_character'; character: 'male' | 'female'; weaponId?: string; armorId?: string }
  | { type: 'field_pick'; id?: number }
  | { type: 'town_join'; zone: SocialZone }
  | { type: 'town_leave' }
  | { type: 'town_move'; x: number; y: number; facing: 1 | -1 }
  | { type: 'town_say'; text: string }
  | { type: 'town_jump' }
  | { type: 'town_status' | 'town_accept' | 'town_claim' }
  | { type: 'hello'; profile: RoomPlayerProfile }
  | { type: 'update_profile'; profile: RoomPlayerProfile }
  | { type: 'list_rooms' }
  | { type: 'create_room'; name?: string; mapId?: MapId; mode?: OnlineRoomMode }
  | { type: 'join_room'; roomId: string }
  | { type: 'quick_join' }
  | { type: 'leave_room' }
  | { type: 'switch_team' }
  | { type: 'toggle_ready' }
  | { type: 'update_room_config'; mapId?: MapId; mode?: OnlineRoomMode; name?: string }
  | { type: 'room_chat'; text: string }
  | { type: 'start_match' }
  | { type: 'match_action'; seq: number; action: RoomMatchAction }
  | { type: 'end_match_to_room' }
  | { type: 'tlmn_list_rooms' }
  | { type: 'tlmn_join_room'; roomId: string; gold?: number }
  | { type: 'tlmn_leave_room' }
  | { type: 'tlmn_reset_table' }
  | { type: 'tlmn_toggle_ready' }
  | { type: 'tlmn_start_round'; gold?: number }
  | { type: 'tlmn_play'; cards: TLMNCardWire[] }
  | { type: 'tlmn_pass' };

interface WalletSnapshot {
  accountId?: string;
  gold?: number;
  walletVersion?: number;
}

export type ServerToClientMessage =
  | { type: 'field_state'; state: FieldState }
  | { type: 'field_fx'; fx: FieldEffect }
  | ({ type: 'field_progress'; progress: FieldProgress; message: string } & WalletSnapshot)
  | { type: 'town_roster'; zone: SocialZone; players: TownPlayer[] }
  | ({ type: 'town_position'; zone: SocialZone } & TownPosition)
  | { type: 'town_say'; zone: SocialZone; id: string; name: string; text: string }
  | { type: 'town_jump'; zone: SocialZone; id: string }
  | ({ type: 'town_quest'; zone: TownZone; quest: TownQuest; error?: string } & WalletSnapshot)
  | ({ type: 'welcome'; playerId: string; onlineCount: number; rooms: RoomSummary[]; location?: string } & WalletSnapshot)
  | { type: 'rooms_list'; onlineCount: number; rooms: RoomSummary[] }
  | { type: 'room_joined'; room: RoomState }
  | { type: 'room_updated'; room: RoomState }
  | ({ type: 'room_left'; forfeitLose?: boolean; penaltyGold?: number; message?: string } & WalletSnapshot)
  | { type: 'room_chat'; message: RoomChatMessage }
  | { type: 'match_started'; room: RoomState }
  | { type: 'match_action'; actorId: string; seq: number; action: RoomMatchAction }
  | { type: 'turn_synced'; wind: WindState; nextActorId: string; snapshots?: RoomPlayerSnapshot[] }
  | { type: 'match_forfeit_win'; winnerTeam: 1 | 2; leftPlayerId: string; leftPlayerName: string; room: RoomState }
  | { type: 'match_player_left'; leftPlayerId: string; leftPlayerName: string; nextActorId: string | null; room: RoomState }
  | { type: 'tlmn_rooms_list'; rooms: TLMNRoomSummary[] }
  | ({ type: 'tlmn_room_state'; room: TLMNRoomSnapshot; goldDelta?: number } & WalletSnapshot)
  | ({ type: 'tlmn_left'; forfeitLose?: boolean; penaltyGold?: number; message?: string } & WalletSnapshot)
  | { type: 'error'; message: string };
