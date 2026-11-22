export interface Vector2D {
  x: number;
  y: number;
}

export type MapId = 'chicken_island' | 'ancient_castle' | 'windy_canyon';
export type WeaponId = 'brick' | 'thunder' | 'fridge' | 'bazooka' | 'boomerang';
export type ItemId = 'plus_two' | 'plus_one' | 'three_way' | 'dmg_50' | 'dmg_30' | 'dmg_10' | 'airplane' | 'heal' | 'freeze' | 'invis' | 'pow';
export type PlayerFacing = -1 | 1; // -1: trái, 1: phải
export type BuffType = 'frozen' | 'invisible';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  minAngle: number;
  maxAngle: number;
  baseDamage: number;
  craterRadiusX: number;
  baseDelay: number;
  critChance: number;
  windMultiplier: number;
  color: string;
  bulletRadius: number;
  description: string;
  powDescription: string;
}

export interface ItemDef {
  id: ItemId;
  key: string;
  name: string;
  staminaCost: number;
  delayCost: number;
  description: string;
  iconText: string;
}

export interface WindState {
  speed: number;       // 0.0 - 5.0
  direction: -1 | 1;   // -1: trái, 1: phải
}

export interface BuffState {
  type: BuffType;
  durationTurns: number;
}

export interface CharacterState {
  id: string;
  name: string;
  team: 1 | 2;
  color: string;
  x: number;
  y: number;
  radius: number;
  facing: PlayerFacing;
  weaponAngle: number;       // Góc súng người chơi ngắm (độ)
  trueAngle: number;         // Góc thật sau khi cộng trừ góc nghiêng địa hình
  terrainAngle: number;      // Độ nghiêng mặt đất dưới chân (radian)
  power: number;
  lastPower: number | null;  // Vạch đánh dấu lực bắn trước (Last Power Marker)
  hp: number;
  maxHp: number;
  stamina: number;           // 0 - 240
  maxStamina: number;        // 240
  rage: number;              // 0 - 100
  delay: number;
  isAlive: boolean;
  isGrounded: boolean;
  weaponId: WeaponId;
  buffs: BuffState[];
  healUsedCount: number;     // Giới hạn 2 lần / trận
}

export type ProjectileType = 'normal' | 'airplane' | 'freeze' | 'pow' | 'three_way';

export interface ProjectileState {
  id: string;
  ownerId: string;
  type: ProjectileType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  craterRadiusX: number;
  craterRadiusY: number;
  damage: number;
  color: string;
  trail: Vector2D[];
  isActive: boolean;
  isCritical: boolean;
  weaponId: WeaponId;
}

export interface DamageNumber {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
  scale: number;
  life: number;
  maxLife: number;
}

export type GameMode = 'pvp_1v1' | 'ai_1v1' | 'ai_2v2';
export type AIDifficulty = 'easy' | 'normal' | 'hard';
export type GamePhase = 'lobby' | 'aiming' | 'charging' | 'firing' | 'resolving' | 'game_over';
