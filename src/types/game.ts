export interface Vector2D {
  x: number;
  y: number;
}

export type MapId = 'chicken_island' | 'ancient_castle' | 'windy_canyon';
export type WeaponId = 'brick' | 'thunder' | 'fridge' | 'bazooka' | 'boomerang';
export type ItemId = 'plus_two' | 'plus_one' | 'three_way' | 'dmg_50' | 'dmg_30' | 'dmg_10' | 'airplane' | 'heal' | 'freeze' | 'invis' | 'pow';
export type PlayerFacing = -1 | 1;
export type BuffType = 'frozen' | 'invisible';

export type ItemQuality = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export type EquipSlot = 'weapon' | 'hat' | 'cloth' | 'wing' | 'ring1' | 'ring2' | 'bracelet1' | 'bracelet2';

export type GemCategory = 'atk' | 'def' | 'stat';
export type GemEffectId = 
  // Ngọc Công (Đỏ)
  | 'damage' | 'armor_pierce' | 'burn' | 'lifesteal' | 'double_hit'
  // Ngọc Thủ (Xanh)
  | 'damage_reduce' | 'absorb' | 'reflect'
  // Ngọc Thuộc Tính (Tím)
  | 'atk_stat' | 'def_stat' | 'agi_stat' | 'luk_stat' | 'hp_stat';

export interface GemItem {
  id: string;
  name: string;
  category: GemCategory;
  effectId: GemEffectId;
  level: number; // 1 -> 4
  procChance: number; // Tỉ lệ kích hoạt (0.1 -> 0.35)
  value: number; // Giá trị hiệu ứng
  description: string;
}

export interface SocketSlot {
  isOpen: boolean;
  requiredDrillLevel: number; // Cần Mũi Khoan cấp mấy để mở
  category: GemCategory;
  gem: GemItem | null;
}

export interface EquipmentStats {
  dmg?: number;
  arm?: number;
  atk?: number;
  def?: number;
  agi?: number;
  luk?: number;
  hp?: number;
}

export type EquipmentCosmeticStyle = 'knight' | 'dragon' | 'demon' | 'royal' | 'mage' | 'angel' | 'tyrant' | 'phoenix' | 'paladin';
export type WeaponSkin = 'wp_golden_chicken' | 'wp_storm_boomerang';

export interface EquipmentItem {
  id: string;
  name: string;
  slot: EquipSlot;
  quality: ItemQuality;
  enhanceLevel: number; // 0 -> 12
  baseStats: EquipmentStats;
  sockets: SocketSlot[]; // Tối đa 4 lỗ (2 mở sẵn, 2 cần đục)
  weaponId?: WeaponId;
  cosmeticStyle?: EquipmentCosmeticStyle;
  locked?: boolean;
  description: string;
}

export interface ConsumableItem {
  id: string;
  type: 'enhance_stone' | 'lucky_charm' | 'protection_charm' | 'drill' | 'treasure_key';
  name: string;
  level?: number;
  rateBonus?: number; // Ví dụ: +15% hoặc +25% cho bùa may mắn
  count: number;
  description: string;
}

export interface PlayerStats {
  atk: number;
  def: number;
  agi: number;
  luk: number;
  dmg: number;
  arm: number;
  hp: number;
  cp: number; // Lực chiến
}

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
  speed: number;
  direction: -1 | 1;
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
  weaponAngle: number;
  trueAngle: number;
  terrainAngle: number;
  power: number;
  lastPower: number | null;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  rage: number;
  delay: number;
  isAlive: boolean;
  isGrounded: boolean;
  weaponId: WeaponId;
  buffs: BuffState[];
  healUsedCount: number;
  enhanceLevel: number;
  stats?: PlayerStats;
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

export type GameMode = 'pvp_1v1' | 'ai_1v1' | 'ai_2v2' | 'pve_boss' | 'online_pvp';
export type AIDifficulty = 'easy' | 'normal' | 'hard';
export type CharacterAnimState = 'idle' | 'walk' | 'charge' | 'shoot' | 'hurt' | 'fall' | 'victory' | 'defeat';
export type GamePhase =
  | 'login'
  | 'lobby'
  | 'town'
  | 'field'
  | 'inventory'
  | 'blacksmith'
  | 'shop'
  | 'settings'
  | 'treasure'
  | 'card_game'
  | 'farm'
  | 'online_room'
  | 'aiming'
  | 'charging'
  | 'firing'
  | 'resolving'
  | 'game_over';

export type FarmSeedId =
  | 'seed_clover'
  | 'seed_wheat'
  | 'seed_carrot'
  | 'seed_tomato'
  | 'seed_corn'
  | 'seed_pumpkin'
  | 'seed_golden';
export type FarmAnimalZoneId = 'chicken' | 'cow' | 'fish';

export interface FarmPlot {
  index: number;
  unlocked: boolean;
  seedId: FarmSeedId | null;
  plantedAt: number;
  durationMs: number;
  watered: boolean;
}

export interface FarmAnimalZoneState {
  id: FarmAnimalZoneId;
  unlocked: boolean;
  count: number; // Số lượng vật nuôi / cấp hồ (1..3)
  fedAt: number;
  durationMs: number;
}

export interface FarmState {
  plots: FarmPlot[];
  animals?: Record<FarmAnimalZoneId, FarmAnimalZoneState>;
  totalHarvests: number;
  totalGoldEarned: number;
}

export interface GameSettings {
  masterVolume: number; // 0..1
  bgmVolume: number; // 0..1
  sfxVolume: number; // 0..1
  reducedMotion: boolean;
  trajectoryPreview: boolean;
  ambientWind: boolean;
  screenShake: boolean;
  touchControls: 'auto' | 'on' | 'off';
  uiMode?: 'auto' | 'desktop' | 'mobile';
  highContrast: boolean;
}

export interface DailyQuest {
  id: 'hit_5' | 'win_1' | 'enhance_1';
  title: string;
  progress: number;
  target: number;
  rewardGold: number;
  claimed: boolean;
}

export interface PlayerAchievements {
  totalWins: number;
  winStreak: number;
  bestWinStreak: number;
  maxCritDamage: number;
  totalHits: number;
  totalEnhances: number;
}
