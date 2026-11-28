import {
  EquipmentItem,
  ConsumableItem,
  GemItem,
  PlayerStats,
  EquipSlot,
  GameMode,
  WeaponId,
  GameSettings,
  DailyQuest,
  PlayerAchievements,
  FarmState,
  FarmAnimalZoneId,
  FarmAnimalZoneState
} from '../types/game';
import { STARTER_EQUIPMENT, STARTER_CONSUMABLES, DROP_ONLY_EQUIPMENT } from '../data/equipmentData';
import { GEMS_CATALOG } from '../data/gemsData';
import { applyExpGain, getExpRequiredForNextLevel, getLevelBonusStats } from '../../shared/levelProgression.mjs';

export interface ShopOffer {
  id: string;
  category: 'consumable' | 'gem';
  name: string;
  description: string;
  priceGold: number;
  icon: string;
  consumableType?: ConsumableItem['type'];
  rateBonus?: number;
  drillLevel?: number;
  amount?: number;
  gemTemplateIndex?: number;
}

export const SHOP_CATALOG: ShopOffer[] = [
  {
    id: 'shop_stone_5',
    category: 'consumable',
    name: 'Đá Cường Hóa (x5)',
    description: 'Gói 5 viên Đá Cường Hóa nâng cấp trang bị +1 đến +12.',
    priceGold: 2200,
    icon: 'enhance_stone',
    consumableType: 'enhance_stone',
    amount: 5
  },
  {
    id: 'shop_lucky_15',
    category: 'consumable',
    name: 'Bùa May Mắn 15%',
    description: 'Cộng thêm +15% tỉ lệ thành công khi cường hóa.',
    priceGold: 1200,
    icon: 'lucky_charm_15',
    consumableType: 'lucky_charm',
    rateBonus: 15,
    amount: 1
  },
  {
    id: 'shop_lucky_25',
    category: 'consumable',
    name: 'Bùa May Mắn 25%',
    description: 'Bùa cao cấp cộng +25% tỉ lệ thành công khi cường hóa.',
    priceGold: 2400,
    icon: 'lucky_charm_25',
    consumableType: 'lucky_charm',
    rateBonus: 25,
    amount: 1
  },
  {
    id: 'shop_protect',
    category: 'consumable',
    name: 'Bùa Bảo Hộ (x2)',
    description: 'Chống rớt cấp khi cường hóa thất bại từ +6 trở lên.',
    priceGold: 3000,
    icon: 'protection_charm',
    consumableType: 'protection_charm',
    amount: 2
  },
  {
    id: 'shop_drill_1',
    category: 'consumable',
    name: 'Mũi Khoan Cấp 1',
    description: 'Mở lỗ khảm ngọc thứ 3 trên vũ khí, nón và áo.',
    priceGold: 1500,
    icon: 'drill_1',
    consumableType: 'drill',
    drillLevel: 1,
    amount: 1
  },
  {
    id: 'shop_drill_2',
    category: 'consumable',
    name: 'Mũi Khoan Cấp 2',
    description: 'Mở lỗ khảm ngọc thứ 4 trên trang bị.',
    priceGold: 2800,
    icon: 'drill_2',
    consumableType: 'drill',
    drillLevel: 2,
    amount: 1
  },
  {
    id: 'shop_gem_atk',
    category: 'gem',
    name: 'Ngọc Sát Thương Lv2',
    description: 'Châu báu Đỏ tăng mạnh sát thương khi bắn trúng.',
    priceGold: 3200,
    icon: 'gem_atk',
    gemTemplateIndex: 1
  },
  {
    id: 'shop_gem_def',
    category: 'gem',
    name: 'Ngọc Giảm Thương Lv2',
    description: 'Châu báu Xanh giảm sát thương nhận vào trong trận.',
    priceGold: 3000,
    icon: 'gem_def',
    gemTemplateIndex: 9
  }
];

export interface LevelUpSummary {
  expAdded: number;
  oldLevel: number;
  newLevel: number;
  leveledUpCount: number;
  exp: number;
  expToNext: number;
  rewardGold: number;
  rewardStones: number;
  rewardKeys: number;
}

export interface PlayerProfileData {
  schemaVersion?: number;
  accountId?: string;
  preferredTeam?: 1 | 2;
  name: string;
  level: number;
  exp?: number;
  gold: number;
  equipped: Partial<Record<EquipSlot, EquipmentItem>>;
  inventoryEquipment: EquipmentItem[];
  inventoryGems: GemItem[];
  inventoryConsumables: ConsumableItem[];
  settings?: GameSettings;
  quests?: DailyQuest[];
  achievements?: PlayerAchievements;
  farm?: FarmState;
  lastDailyClaimDate?: string;
}

export interface SavedAccountSummary {
  accountId: string;
  name: string;
  level: number;
  preferredTeam: 1 | 2;
  cp: number;
}

export interface TreasureDropResult {
  name: string;
  kind: 'equipment' | 'gem' | 'consumable';
  qualityColor: string;
  icon: string;
}

const CURRENT_SCHEMA_VERSION = 2;
const STORAGE_KEY = 'gunny_player_profile_v1';
const ACCOUNT_INDEX_KEY = 'gunny_accounts_index_v1';
const ACCOUNT_PREFIX = 'gunny_account_profile_';
const SESSION_ACCOUNT_KEY = 'gunny_session_account_id';
const AUTH_TOKEN_KEY = 'gunny_auth_token';

export function getDefaultSettings(): GameSettings {
  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    masterVolume: 1.0,
    bgmVolume: 0.32,
    sfxVolume: 0.75,
    reducedMotion: prefersReduced,
    trajectoryPreview: true,
    ambientWind: true,
    screenShake: true,
    touchControls: 'auto',
    uiMode: 'auto',
    highContrast: false
  };
}

export function createDefaultQuests(): DailyQuest[] {
  return [
    { id: 'hit_5', title: 'Bắn trúng 5 phát', progress: 0, target: 5, rewardGold: 800, claimed: false },
    { id: 'win_1', title: 'Chiến thắng 1 trận', progress: 0, target: 1, rewardGold: 1200, claimed: false },
    { id: 'enhance_1', title: 'Cường hóa 1 lần', progress: 0, target: 1, rewardGold: 600, claimed: false }
  ];
}

export function createDefaultAchievements(): PlayerAchievements {
  return {
    totalWins: 0,
    winStreak: 0,
    bestWinStreak: 0,
    maxCritDamage: 0,
    totalHits: 0,
    totalEnhances: 0
  };
}

export function createDefaultFarmAnimals(): Record<FarmAnimalZoneId, FarmAnimalZoneState> {
  return {
    chicken: { id: 'chicken', unlocked: true, count: 1, fedAt: 0, durationMs: 0 }, // Khu Gà mở sẵn 1 chú gà miễn phí
    cow: { id: 'cow', unlocked: false, count: 0, fedAt: 0, durationMs: 0 },
    fish: { id: 'fish', unlocked: false, count: 0, fedAt: 0, durationMs: 0 }
  };
}

export const MAX_FARM_PLOTS = 36;

export function createDefaultFarmState(): FarmState {
  const plots = [];
  for (let i = 0; i < MAX_FARM_PLOTS; i++) {
    plots.push({
      index: i,
      unlocked: i < 6, // Mặc định lúc đầu là 6 ô đất mở sẵn miễn phí, tối đa 36 ô
      seedId: null,
      plantedAt: 0,
      durationMs: 0,
      watered: false
    });
  }
  return {
    plots,
    animals: createDefaultFarmAnimals(),
    totalHarvests: 0,
    totalGoldEarned: 0
  };
}

function normalizeFarmState(rawFarm?: FarmState): FarmState {
  if (!rawFarm || !Array.isArray(rawFarm.plots) || rawFarm.plots.length === 0) {
    return createDefaultFarmState();
  }
  const base = createDefaultFarmState();
  for (let i = 0; i < Math.min(MAX_FARM_PLOTS, rawFarm.plots.length); i++) {
    if (rawFarm.plots[i]) {
      base.plots[i] = { ...rawFarm.plots[i], index: i };
    }
  }
  return {
    plots: base.plots,
    animals: rawFarm.animals ?? createDefaultFarmAnimals(),
    totalHarvests: Math.max(0, Number(rawFarm.totalHarvests) || 0),
    totalGoldEarned: Math.max(0, Number(rawFarm.totalGoldEarned) || 0)
  };
}

export class PlayerStore {
  private static instance: PlayerStore;
  public profile: PlayerProfileData;
  public onLevelUp?: (summary: LevelUpSummary) => void;
  public onExpEarned?: (summary: LevelUpSummary) => void;

  private constructor() {
    this.profile = this.loadProfile();
  }

  public static getInstance(): PlayerStore {
    if (!PlayerStore.instance) {
      PlayerStore.instance = new PlayerStore();
    }
    return PlayerStore.instance;
  }

  private loadProfile(): PlayerProfileData {
    if (typeof window !== 'undefined') {
      const sessionId = window.sessionStorage?.getItem(SESSION_ACCOUNT_KEY);
      if (sessionId && window.localStorage) {
        const accSaved = localStorage.getItem(`${ACCOUNT_PREFIX}${sessionId}`);
        if (accSaved) {
          try {
            return this.migrateProfile(JSON.parse(accSaved) as PlayerProfileData);
          } catch {
            // Tiếp tục fallback
          }
        }
      }
      if (window.localStorage) {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          try {
            return this.migrateProfile(JSON.parse(saved) as PlayerProfileData);
          } catch {
            console.warn('Lỗi đọc profile từ localStorage, tạo lại dữ liệu tân thủ');
          }
        }
      }
    }
    return this.createStarterProfile();
  }

  public hasActiveSession(): boolean {
    if (typeof window === 'undefined' || !window.sessionStorage) return false;
    return Boolean(window.sessionStorage.getItem(SESSION_ACCOUNT_KEY) && window.sessionStorage.getItem(AUTH_TOKEN_KEY));
  }

  public getSessionToken(): string {
    if (typeof window === 'undefined' || !window.sessionStorage) return '';
    return window.sessionStorage.getItem(AUTH_TOKEN_KEY) || '';
  }

  public setSessionToken(token: string): void {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    if (token) {
      window.sessionStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
    }
  }

  public applyAuthenticatedUser(
    user: {
      accountId: string;
      displayName: string;
      level: number;
      exp?: number;
      gold: number;
      preferredTeam: 1 | 2;
      weaponId: WeaponId;
    },
    isNewAccount: boolean = false
  ): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      const existingRaw = localStorage.getItem(`${ACCOUNT_PREFIX}${user.accountId}`);
      if (existingRaw && !isNewAccount) {
        try {
          this.profile = this.migrateProfile(JSON.parse(existingRaw) as PlayerProfileData);
        } catch {
          this.profile = this.createStarterProfile();
        }
      } else {
        this.profile = this.createStarterProfile();
      }
    } else {
      this.profile = this.createStarterProfile();
    }

    this.profile.accountId = user.accountId;
    this.profile.name = user.displayName;
    this.profile.level = Math.max(1, user.level);
    this.profile.exp = Math.max(0, user.exp ?? 0);
    this.profile.gold = user.gold;
    this.profile.preferredTeam = user.preferredTeam;

    if (isNewAccount) {
      const chosenWp = this.profile.inventoryEquipment.find((e) => e.slot === 'weapon' && e.weaponId === user.weaponId);
      if (chosenWp) {
        this.equipItem(chosenWp);
      }
    }

    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(SESSION_ACCOUNT_KEY, user.accountId);
    }
    this.save();
  }

  public normalizeAccountId(rawName: string): string {
    const cleaned = rawName
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24);
    return cleaned || 'gunner_guest';
  }

  public listSavedAccounts(): SavedAccountSummary[] {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    try {
      const raw = localStorage.getItem(ACCOUNT_INDEX_KEY);
      if (!raw) return [];
      const ids = JSON.parse(raw) as string[];
      const out: SavedAccountSummary[] = [];
      for (const id of ids) {
        const itemRaw = localStorage.getItem(`${ACCOUNT_PREFIX}${id}`);
        if (!itemRaw) continue;
        const prof = this.migrateProfile(JSON.parse(itemRaw) as PlayerProfileData);
        const cp = this.computeStatsForProfile(prof).cp;
        out.push({
          accountId: id,
          name: prof.name,
          level: prof.level,
          preferredTeam: prof.preferredTeam ?? 1,
          cp
        });
      }
      return out;
    } catch {
      return [];
    }
  }

  public loginAccount(
    rawName: string,
    preferredTeam: 1 | 2 = 1,
    starterWeaponId?: WeaponId
  ): { success: boolean; isNew: boolean; message: string } {
    const cleanName = rawName.trim().slice(0, 16);
    if (cleanName.length < 2) {
      return { success: false, isNew: false, message: 'Tên tài khoản phải từ 2 đến 16 ký tự!' };
    }
    const accountId = this.normalizeAccountId(cleanName);
    let isNew = false;

    if (typeof window !== 'undefined' && window.localStorage) {
      const existingRaw = localStorage.getItem(`${ACCOUNT_PREFIX}${accountId}`);
      if (existingRaw) {
        try {
          this.profile = this.migrateProfile(JSON.parse(existingRaw) as PlayerProfileData);
          this.profile.accountId = accountId;
          this.profile.name = cleanName;
          this.profile.preferredTeam = preferredTeam;
        } catch {
          this.profile = this.createStarterProfile();
          isNew = true;
        }
      } else {
        this.profile = this.createStarterProfile();
        this.profile.accountId = accountId;
        this.profile.name = cleanName;
        this.profile.preferredTeam = preferredTeam;
        isNew = true;
      }

      if (isNew && starterWeaponId) {
        const chosenWp = this.profile.inventoryEquipment.find((e) => e.slot === 'weapon' && e.weaponId === starterWeaponId);
        if (chosenWp) {
          this.equipItem(chosenWp);
        }
      }

      const rawIdx = localStorage.getItem(ACCOUNT_INDEX_KEY);
      const ids: string[] = rawIdx ? (JSON.parse(rawIdx) as string[]) : [];
      if (!ids.includes(accountId)) {
        ids.unshift(accountId);
        localStorage.setItem(ACCOUNT_INDEX_KEY, JSON.stringify(ids.slice(0, 12)));
      }
    } else {
      this.profile = this.createStarterProfile();
      this.profile.accountId = accountId;
      this.profile.name = cleanName;
      this.profile.preferredTeam = preferredTeam;
      isNew = true;
    }

    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(SESSION_ACCOUNT_KEY, accountId);
    }

    this.save();
    return {
      success: true,
      isNew,
      message: isNew ? `Chào mừng tân thủ ${cleanName}!` : `Đăng nhập thành công: ${cleanName}!`
    };
  }

  public logoutSession(): void {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(SESSION_ACCOUNT_KEY);
      window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
    }
  }

  public migrateProfile(raw: PlayerProfileData): PlayerProfileData {
    const consumables = [...(raw.inventoryConsumables ?? [])];
    if (!consumables.some((c) => c.type === 'treasure_key')) {
      consumables.push({
        id: 'cons_treasure_key',
        type: 'treasure_key',
        name: 'Chìa Khóa Kho Báu',
        count: 3,
        description: 'Mở Rương Kho Báu Vua Gà kiếm đồ Hiếm/Huyền Thoại miễn phí (nhận qua chiến thắng & Boss)'
      });
    }
    return {
      ...raw,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      level: Math.max(1, Number(raw.level) || 1),
      exp: Math.max(0, Number(raw.exp) || 0),
      inventoryConsumables: consumables,
      settings: { ...getDefaultSettings(), ...(raw.settings ?? {}) },
      quests: raw.quests && raw.quests.length > 0 ? raw.quests : createDefaultQuests(),
      achievements: { ...createDefaultAchievements(), ...(raw.achievements ?? {}) },
      farm: normalizeFarmState(raw.farm)
    };
  }

  public getFarmState(): FarmState {
    if (!this.profile.farm || !Array.isArray(this.profile.farm.plots) || this.profile.farm.plots.length !== MAX_FARM_PLOTS) {
      this.profile.farm = normalizeFarmState(this.profile.farm);
    }
    if (!this.profile.farm.animals) {
      this.profile.farm.animals = createDefaultFarmAnimals();
    }
    return this.profile.farm;
  }

  public getExpProgress(): { level: number; exp: number; expToNext: number; ratio: number } {
    const level = Math.max(1, this.profile.level || 1);
    const exp = Math.max(0, this.profile.exp ?? 0);
    const expToNext = getExpRequiredForNextLevel(level);
    const ratio = expToNext > 0 ? Math.min(1, exp / expToNext) : 1;
    return { level, exp, expToNext, ratio };
  }

  public addExp(amount: number, opts?: { skipServerSync?: boolean }): LevelUpSummary {
    const cleanAdd = Math.max(0, Math.round(amount));
    const res = applyExpGain(this.profile.level || 1, this.profile.exp ?? 0, cleanAdd);
    this.profile.level = res.level;
    this.profile.exp = res.exp;

    if (res.rewardGold > 0) {
      this.profile.gold += res.rewardGold;
    }
    if (res.rewardStones > 0) {
      this.grantConsumable('enhance_stone', 'Đá Cường Hóa', res.rewardStones);
    }
    if (res.rewardKeys > 0) {
      this.grantConsumable('treasure_key', 'Chìa Khóa Kho Báu', res.rewardKeys, {
        description: 'Mở Rương Kho Báu Vua Gà kiếm đồ Hiếm/Huyền Thoại miễn phí'
      });
    }

    this.save();
    const summary: LevelUpSummary = {
      expAdded: cleanAdd,
      oldLevel: res.oldLevel,
      newLevel: res.level,
      leveledUpCount: res.leveledUpCount,
      exp: res.exp,
      expToNext: res.expToNext,
      rewardGold: res.rewardGold,
      rewardStones: res.rewardStones,
      rewardKeys: res.rewardKeys
    };
    if (!opts?.skipServerSync && cleanAdd > 0) {
      this.onExpEarned?.(summary);
    }
    if (summary.leveledUpCount > 0) {
      this.onLevelUp?.(summary);
    }
    return summary;
  }

  public getSettings(): GameSettings {
    if (!this.profile.settings) {
      this.profile.settings = getDefaultSettings();
    }
    return this.profile.settings;
  }

  public updateSettings(patch: Partial<GameSettings>): GameSettings {
    this.profile.settings = { ...this.getSettings(), ...patch };
    this.save();
    return this.profile.settings;
  }

  public getQuests(): DailyQuest[] {
    if (!this.profile.quests) {
      this.profile.quests = createDefaultQuests();
    }
    return this.profile.quests;
  }

  public getAchievements(): PlayerAchievements {
    if (!this.profile.achievements) {
      this.profile.achievements = createDefaultAchievements();
    }
    return this.profile.achievements;
  }

  public recordBattleHit(damage: number, isCrit: boolean): void {
    const ach = this.getAchievements();
    ach.totalHits += 1;
    if (isCrit && damage > ach.maxCritDamage) {
      ach.maxCritDamage = damage;
    }
    const q = this.getQuests().find((item) => item.id === 'hit_5');
    if (q && q.progress < q.target) {
      q.progress = Math.min(q.target, q.progress + 1);
    }
    this.save();
  }

  public recordBattleResult(isWin: boolean): void {
    const ach = this.getAchievements();
    if (isWin) {
      ach.totalWins += 1;
      ach.winStreak += 1;
      if (ach.winStreak > ach.bestWinStreak) ach.bestWinStreak = ach.winStreak;
      const q = this.getQuests().find((item) => item.id === 'win_1');
      if (q && q.progress < q.target) {
        q.progress = Math.min(q.target, q.progress + 1);
      }
    } else {
      ach.winStreak = 0;
    }
    this.save();
  }

  public claimQuestReward(questId: DailyQuest['id']): { success: boolean; gold: number; message: string } {
    const q = this.getQuests().find((item) => item.id === questId);
    if (!q) return { success: false, gold: 0, message: 'Không tìm thấy nhiệm vụ!' };
    if (q.claimed) return { success: false, gold: 0, message: 'Đã nhận thưởng nhiệm vụ này!' };
    if (q.progress < q.target) return { success: false, gold: 0, message: 'Nhiệm vụ chưa hoàn thành!' };
    q.claimed = true;
    this.profile.gold += q.rewardGold;
    const expRes = this.addExp(50);
    const lvNote = expRes.leveledUpCount > 0 ? ` • THĂNG CẤP Lv.${expRes.newLevel}!` : '';
    return {
      success: true,
      gold: q.rewardGold,
      message: `Nhận +${q.rewardGold.toLocaleString()} Vàng & +50 EXP${lvNote}`
    };
  }

  public resetProfile(): PlayerProfileData {
    this.profile = this.createStarterProfile();
    this.save();
    return this.profile;
  }

  public save(): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const serialized = JSON.stringify(this.profile);
        localStorage.setItem(STORAGE_KEY, serialized);
        if (this.profile.accountId) {
          localStorage.setItem(`${ACCOUNT_PREFIX}${this.profile.accountId}`, serialized);
        }
      } catch (err) {
        console.error('Không thể lưu profile:', err);
      }
    }
  }

  public toggleItemLock(itemId: string): boolean {
    for (const key in this.profile.equipped) {
      const eq = this.profile.equipped[key as EquipSlot];
      if (eq && eq.id === itemId) {
        eq.locked = !eq.locked;
        this.save();
        return eq.locked;
      }
    }
    const found = this.profile.inventoryEquipment.find((i) => i.id === itemId);
    if (found) {
      found.locked = !found.locked;
      this.save();
      return found.locked;
    }
    return false;
  }

  public setPlayerName(rawName: string): boolean {
    const cleaned = rawName.trim().slice(0, 16);
    if (cleaned.length < 2) return false;
    this.profile.name = cleaned;
    this.save();
    return true;
  }

  public createStarterProfile(): PlayerProfileData {
    const starterEquipped: Partial<Record<EquipSlot, EquipmentItem>> = {};
    const starterInventoryEquip: EquipmentItem[] = [];

    // Trang bị mặc định cho người chơi
    for (const eq of STARTER_EQUIPMENT) {
      if (eq.id === 'wp_bazooka') {
        starterEquipped.weapon = { ...eq };
      } else if (eq.id === 'hat_knight') {
        starterEquipped.hat = { ...eq };
      } else if (eq.id === 'cloth_armor') {
        starterEquipped.cloth = { ...eq };
      } else if (eq.id === 'wing_demon') {
        starterEquipped.wing = { ...eq };
      } else if (eq.id === 'ring_love_1') {
        starterEquipped.ring1 = { ...eq };
      } else if (eq.id === 'bracelet_star_1') {
        starterEquipped.bracelet1 = { ...eq };
      } else {
        starterInventoryEquip.push({ ...eq });
      }
    }

    // Gói quà 10 viên ngọc tân thủ
    const starterGems: GemItem[] = [
      { ...GEMS_CATALOG[0] }, // Sát thương Lv1
      { ...GEMS_CATALOG[1] }, // Sát thương Lv2
      { ...GEMS_CATALOG[4] }, // Xuyên giáp Lv1
      { ...GEMS_CATALOG[6] }, // Hút máu Lv2
      { ...GEMS_CATALOG[8] }, // Giảm thương Lv1
      { ...GEMS_CATALOG[10] }, // Hấp thụ Lv2
      { ...GEMS_CATALOG[12] }, // Công kích Lv1
      { ...GEMS_CATALOG[12] }, // Công kích Lv1
      { ...GEMS_CATALOG[12] }, // Công kích Lv1 (đủ ghép Lv2)
      { ...GEMS_CATALOG[16] }  // Thể lực máu Lv3
    ];

    const starterProfile: PlayerProfileData = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      name: 'Gunner Dũng Cảm',
      level: 1,
      exp: 0,
      gold: 25000, // 25,000 Vàng tân thủ
      equipped: starterEquipped,
      inventoryEquipment: starterInventoryEquip,
      inventoryGems: starterGems,
      inventoryConsumables: STARTER_CONSUMABLES.map((c) => ({ ...c })),
      settings: getDefaultSettings(),
      quests: createDefaultQuests(),
      achievements: createDefaultAchievements(),
      farm: createDefaultFarmState()
    };

    return starterProfile;
  }

  /**
   * Tính toán toàn bộ 7 chỉ số RPG & Lực chiến (CP) theo Mục 4.1:
   * CP = floor(DMG * 3.2 + ARM * 2.5 + (ATK + DEF + AGI + LUK) * 1.4 + MaxHP * 0.35)
   */
  public calculateStats(): PlayerStats {
    return this.computeStatsForProfile(this.profile);
  }

  public computeStatsForProfile(targetProfile: PlayerProfileData): PlayerStats {
    const lvBonus = getLevelBonusStats(targetProfile.level || 1);
    let atk = 100 + lvBonus.atk;
    let def = 100 + lvBonus.def;
    let agi = 100 + lvBonus.agi;
    let luk = 100 + lvBonus.luk;
    let dmg = 0;
    let arm = 0;
    let bonusHp = lvBonus.hp;

    // Cộng chỉ số từ toàn bộ trang bị đang mặc
    for (const slotKey in targetProfile.equipped) {
      const eq = targetProfile.equipped[slotKey as EquipSlot];
      if (!eq) continue;

      // Hệ số cường hóa (+10% chỉ số gốc mỗi cấp cường hóa)
      const enhanceMult = 1 + eq.enhanceLevel * 0.1;

      if (eq.baseStats.dmg) dmg += Math.round(eq.baseStats.dmg * enhanceMult);
      if (eq.baseStats.arm) arm += Math.round(eq.baseStats.arm * enhanceMult);
      if (eq.baseStats.hp) bonusHp += Math.round(eq.baseStats.hp * enhanceMult);
      if (eq.baseStats.atk) atk += Math.round(eq.baseStats.atk * enhanceMult);
      if (eq.baseStats.def) def += Math.round(eq.baseStats.def * enhanceMult);
      if (eq.baseStats.agi) agi += Math.round(eq.baseStats.agi * enhanceMult);
      if (eq.baseStats.luk) luk += Math.round(eq.baseStats.luk * enhanceMult);

      // Cộng chỉ số từ các viên ngọc đã khảm vào lỗ
      for (const sock of eq.sockets) {
        if (sock.isOpen && sock.gem) {
          const g = sock.gem;
          if (g.effectId === 'atk_stat') atk += g.value;
          else if (g.effectId === 'def_stat') def += g.value;
          else if (g.effectId === 'agi_stat') agi += g.value;
          else if (g.effectId === 'luk_stat') luk += g.value;
          else if (g.effectId === 'hp_stat') bonusHp += g.value;
        }
      }
    }

    const hp = 1000 + bonusHp + Math.floor(def * 1.2);
    const cp = Math.floor(dmg * 3.2 + arm * 2.5 + (atk + def + agi + luk) * 1.4 + hp * 0.35);

    return { atk, def, agi, luk, dmg, arm, hp, cp };
  }

  /**
   * Mặc trang bị từ kho đồ vào slot tương ứng
   */
  public equipItem(item: EquipmentItem): boolean {
    const slot = item.slot;
    const currentEquipped = this.profile.equipped[slot];

    // Gỡ item cũ ra kho nếu có
    if (currentEquipped) {
      this.profile.inventoryEquipment.push(currentEquipped);
    }

    // Xóa item khỏi kho đồ
    const idx = this.profile.inventoryEquipment.findIndex((i) => i.id === item.id);
    if (idx !== -1) {
      this.profile.inventoryEquipment.splice(idx, 1);
    }

    this.profile.equipped[slot] = item;
    this.save();
    return true;
  }

  /**
   * Tháo trang bị đang mặc vào kho đồ
   */
  public unequipItem(slot: EquipSlot): boolean {
    const current = this.profile.equipped[slot];
    if (!current) return false;

    delete this.profile.equipped[slot];
    this.profile.inventoryEquipment.push(current);
    this.save();
    return true;
  }

  /**
   * Cường hóa trang bị tại Tiệm Rèn (+1 đến +12):
   * Tỉ lệ thành công tính theo số lượng đá cường hóa và bùa may mắn.
   */
  public enhanceItem(
    targetItem: EquipmentItem,
    stoneCount: number,
    luckyCharmId: string | null,
    useProtection: boolean
  ): { success: boolean; newLevel: number; message: string } {
    // 1. Kiểm tra đá cường hóa
    const stoneConsumable = this.profile.inventoryConsumables.find((c) => c.type === 'enhance_stone');
    if (!stoneConsumable || stoneConsumable.count < stoneCount) {
      return { success: false, newLevel: targetItem.enhanceLevel, message: 'Không đủ Đá Cường Hóa!' };
    }

    // 2. Kiểm tra chi phí Vàng
    const costGold = (targetItem.enhanceLevel + 1) * 600;
    if (this.profile.gold < costGold) {
      return { success: false, newLevel: targetItem.enhanceLevel, message: 'Không đủ Vàng cường hóa!' };
    }

    // Trừ tài nguyên
    this.profile.gold -= costGold;
    stoneConsumable.count -= stoneCount;
    const ach = this.getAchievements();
    ach.totalEnhances += 1;
    const enhanceQuest = this.getQuests().find((q) => q.id === 'enhance_1');
    if (enhanceQuest && enhanceQuest.progress < enhanceQuest.target) {
      enhanceQuest.progress = Math.min(enhanceQuest.target, enhanceQuest.progress + 1);
    }

    let luckyRate = 0;
    if (luckyCharmId) {
      const charm = this.profile.inventoryConsumables.find((c) => c.id === luckyCharmId);
      if (charm && charm.count > 0) {
        luckyRate = charm.rateBonus ?? 15;
        charm.count--;
      }
    }

    let hasProtect = false;
    if (useProtection) {
      const protect = this.profile.inventoryConsumables.find((c) => c.type === 'protection_charm');
      if (protect && protect.count > 0) {
        hasProtect = true;
        protect.count--;
      }
    }

    // 3. Tính toán tỉ lệ thành công cơ bản theo cấp
    const lvl = targetItem.enhanceLevel;
    let baseRate = 100;
    if (lvl <= 2) baseRate = 95;
    else if (lvl <= 4) baseRate = 75;
    else if (lvl <= 6) baseRate = 50;
    else if (lvl <= 8) baseRate = 35;
    else if (lvl <= 10) baseRate = 22;
    else baseRate = 14;

    // Cộng dồn đá cường hóa (mỗi viên đá +12%) + bùa may mắn
    const totalRate = Math.min(100, baseRate + stoneCount * 10 + luckyRate);
    const roll = Math.random() * 100;

    if (roll <= totalRate) {
      // CƯỜNG HÓA THÀNH CÔNG!
      targetItem.enhanceLevel = Math.min(12, targetItem.enhanceLevel + 1);
      const expRes = this.addExp(20);
      const lvNote = expRes.leveledUpCount > 0 ? ` • THĂNG CẤP Lv.${expRes.newLevel}!` : '';
      return {
        success: true,
        newLevel: targetItem.enhanceLevel,
        message: `Chúc mừng! Cường hóa thành công lên +${targetItem.enhanceLevel} (+20 EXP)${lvNote}`
      };
    } else {
      // THẤT BẠI
      if (lvl >= 6 && !hasProtect) {
        targetItem.enhanceLevel = Math.max(0, targetItem.enhanceLevel - 1);
        this.save();
        return {
          success: false,
          newLevel: targetItem.enhanceLevel,
          message: `Rất tiếc! Cường hóa thất bại và bị tụt xuống +${targetItem.enhanceLevel}!`
        };
      }
      this.save();
      return {
        success: false,
        newLevel: targetItem.enhanceLevel,
        message: 'Cường hóa thất bại! Cấp trang bị được giữ nguyên.'
      };
    }
  }

  /**
   * Đục lỗ khóa trang bị bằng Mũi khoan
   */
  public drillSocket(item: EquipmentItem, socketIndex: number): boolean {
    const socket = item.sockets[socketIndex];
    if (!socket || socket.isOpen) return false;

    // Tìm mũi khoan phù hợp
    const drill = this.profile.inventoryConsumables.find(
      (c) => c.type === 'drill' && (c.level ?? 1) >= socket.requiredDrillLevel && c.count > 0
    );

    if (!drill) return false;

    drill.count--;
    socket.isOpen = true;
    this.save();
    return true;
  }

  /**
   * Khảm ngọc vào lỗ
   */
  public socketGem(item: EquipmentItem, socketIndex: number, gem: GemItem): boolean {
    const socket = item.sockets[socketIndex];
    if (!socket || !socket.isOpen) return false;

    // Phải đúng loại màu lỗ
    if (socket.category !== gem.category) return false;

    // Gỡ ngọc cũ ra nếu có
    if (socket.gem) {
      this.profile.inventoryGems.push(socket.gem);
    }

    // Xóa ngọc khỏi kho
    const idx = this.profile.inventoryGems.findIndex((g) => g.id === gem.id);
    if (idx !== -1) {
      this.profile.inventoryGems.splice(idx, 1);
    }

    socket.gem = gem;
    this.save();
    return true;
  }

  /**
   * Tháo ngọc đã khảm ra khỏi lỗ và trả lại kho
   */
  public removeGemFromSocket(item: EquipmentItem, socketIndex: number): boolean {
    const socket = item.sockets[socketIndex];
    if (!socket || !socket.isOpen || !socket.gem) return false;

    this.profile.inventoryGems.push(socket.gem);
    socket.gem = null;
    this.save();
    return true;
  }

  /**
   * Hợp thành Ngọc: 3 viên cùng loại & cùng cấp lên 1 viên cấp cao hơn
   */
  public synthesizeGems(effectId: string, level: number): { success: boolean; resultGem?: GemItem } {
    if (level >= 4) return { success: false };

    const matchingGems = this.profile.inventoryGems.filter(
      (g) => g.effectId === effectId && g.level === level
    );

    if (matchingGems.length < 3) return { success: false };

    // Xóa 3 viên cũ
    let removedCount = 0;
    for (let i = this.profile.inventoryGems.length - 1; i >= 0 && removedCount < 3; i--) {
      const g = this.profile.inventoryGems[i];
      if (g.effectId === effectId && g.level === level) {
        this.profile.inventoryGems.splice(i, 1);
        removedCount++;
      }
    }

    // Tạo viên mới cấp cao hơn
    const nextGemTemplate = GEMS_CATALOG.find(
      (g) => g.effectId === effectId && g.level === level + 1
    );

    if (nextGemTemplate) {
      const newGem = { ...nextGemTemplate };
      this.profile.inventoryGems.push(newGem);
      this.save();
      return { success: true, resultGem: newGem };
    }

    return { success: false };
  }

  public grantConsumable(
    type: ConsumableItem['type'],
    name: string,
    amount: number,
    opts?: { rateBonus?: number; level?: number; description?: string }
  ): void {
    const existing = this.profile.inventoryConsumables.find(
      (c) =>
        c.type === type &&
        (opts?.rateBonus === undefined || c.rateBonus === opts.rateBonus) &&
        (opts?.level === undefined || c.level === opts.level)
    );
    if (existing) {
      existing.count += amount;
      return;
    }
    this.profile.inventoryConsumables.push({
      id: `cons_${type}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      type,
      name,
      rateBonus: opts?.rateBonus,
      level: opts?.level,
      count: amount,
      description: opts?.description ?? name
    });
  }

  private cloneDropEquipment(tpl: EquipmentItem): EquipmentItem {
    return {
      ...tpl,
      id: `${tpl.id}_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
      sockets: tpl.sockets.map((s) => ({ ...s, gem: null }))
    };
  }

  public getTreasureKeyCount(): number {
    return this.profile.inventoryConsumables
      .filter((c) => c.type === 'treasure_key')
      .reduce((sum, c) => sum + c.count, 0);
  }

  public canClaimDailyGift(todayStr?: string): boolean {
    const today = todayStr ?? new Date().toISOString().slice(0, 10);
    return this.profile.lastDailyClaimDate !== today;
  }

  public claimDailyGift(todayStr?: string): { success: boolean; message: string } {
    const today = todayStr ?? new Date().toISOString().slice(0, 10);
    if (this.profile.lastDailyClaimDate === today) {
      return { success: false, message: 'Hôm nay bạn đã nhận Quà Điểm Danh rồi!' };
    }
    this.profile.lastDailyClaimDate = today;
    this.profile.gold += 1000;
    this.grantConsumable('treasure_key', 'Chìa Khóa Kho Báu', 2, {
      description: 'Mở Rương Kho Báu Vua Gà kiếm đồ Hiếm/Huyền Thoại miễn phí'
    });
    this.grantConsumable('enhance_stone', 'Đá Cường Hóa', 2);
    this.save();
    return { success: true, message: 'Nhận Quà Ngày: +1,000 Vàng, +2 Chìa Khóa Kho Báu, +2 Đá!' };
  }

  public openTreasureChest(
    count: 1 | 5,
    rngFn: () => number = Math.random
  ): { success: boolean; message: string; rewards: TreasureDropResult[] } {
    const keys = this.getTreasureKeyCount();
    if (keys < count) {
      return {
        success: false,
        message: `Cần ${count} Chìa Khóa Kho Báu (hiện có ${keys}). Đánh trận hoặc Phó Bản để kiếm thêm!`,
        rewards: []
      };
    }

    let left = count;
    for (const c of this.profile.inventoryConsumables) {
      if (c.type === 'treasure_key' && c.count > 0 && left > 0) {
        const take = Math.min(c.count, left);
        c.count -= take;
        left -= take;
      }
    }

    const rewards: TreasureDropResult[] = [];
    for (let i = 0; i < count; i++) {
      const roll = rngFn();
      if (roll < 0.24) {
        const tpl = DROP_ONLY_EQUIPMENT[Math.floor(rngFn() * DROP_ONLY_EQUIPMENT.length)];
        const item = this.cloneDropEquipment(tpl);
        this.profile.inventoryEquipment.push(item);
        const qColor = item.quality === 'legendary' ? '#F59E0B' : '#A855F7';
        let dropIcon = `equip_${item.slot}`;
        if (item.slot === 'weapon') dropIcon = `weapon_${item.weaponId ?? 'bazooka'}`;
        else if (item.slot === 'ring2') dropIcon = 'equip_ring';
        else if (item.slot === 'bracelet2') dropIcon = 'equip_bracelet';
        rewards.push({
          name: item.name,
          kind: 'equipment',
          qualityColor: qColor,
          icon: dropIcon
        });
      } else if (roll < 0.5) {
        const highGems = GEMS_CATALOG.filter((g) => g.level >= 2);
        const tpl = highGems[Math.floor(rngFn() * highGems.length)] ?? GEMS_CATALOG[0];
        this.profile.inventoryGems.push({ ...tpl, id: `gem_${Date.now()}_${i}_${Math.floor(rngFn() * 1000)}` });
        rewards.push({ name: tpl.name, kind: 'gem', qualityColor: '#38BDF8', icon: `gem_${tpl.category}` });
      } else if (roll < 0.72) {
        const stoneAmt = 3 + Math.floor(rngFn() * 3);
        this.grantConsumable('enhance_stone', 'Đá Cường Hóa', stoneAmt);
        rewards.push({ name: `${stoneAmt}x Đá Cường Hóa`, kind: 'consumable', qualityColor: '#4ADE80', icon: 'enhance_stone' });
      } else if (roll < 0.88) {
        this.grantConsumable('lucky_charm', 'Bùa May Mắn 25%', 1, { rateBonus: 0.25 });
        rewards.push({ name: 'Bùa May Mắn 25%', kind: 'consumable', qualityColor: '#FACC15', icon: 'lucky_charm_25' });
      } else {
        this.grantConsumable('drill', 'Mũi Khoan Cấp 2', 1, { level: 2 });
        rewards.push({ name: 'Mũi Khoan Cấp 2', kind: 'consumable', qualityColor: '#38BDF8', icon: 'drill_2' });
      }
    }

    this.save();
    return { success: true, message: `Đã mở ${count} Rương Kho Báu!`, rewards };
  }

  public salvageEquipment(itemId: string): { success: boolean; stones: number; gold: number; message: string } {
    const idx = this.profile.inventoryEquipment.findIndex((e) => e.id === itemId);
    if (idx === -1) {
      return { success: false, stones: 0, gold: 0, message: 'Không thể phân rã đồ đang mặc!' };
    }
    const item = this.profile.inventoryEquipment[idx];
    if (item.locked) {
      return { success: false, stones: 0, gold: 0, message: 'Trang bị đang bị KHÓA! Hãy mở khóa trước.' };
    }

    let baseStones = 1;
    if (item.quality === 'rare') baseStones = 2;
    else if (item.quality === 'epic') baseStones = 4;
    else if (item.quality === 'legendary') baseStones = 7;
    const stones = baseStones + Math.floor(item.enhanceLevel * 0.5);
    const gold = stones * 250;

    this.profile.inventoryEquipment.splice(idx, 1);
    this.profile.gold += gold;
    this.grantConsumable('enhance_stone', 'Đá Cường Hóa', stones);
    this.save();
    return {
      success: true,
      stones,
      gold,
      message: `Phân rã ${item.name} nhận +${stones} Đá Cường Hóa & +${gold.toLocaleString()} Vàng!`
    };
  }

  /**
   * Nhận phần thưởng sau trận đấu (Vàng, Chìa khóa kho báu, Ngọc, Đá cường hóa & Trang bị rơi trực tiếp)
   */
  public addBattleRewards(
    isVictory: boolean,
    mode: GameMode = 'ai_1v1',
    rngFn: () => number = Math.random
  ): {
    gold: number;
    bonusItems: string[];
    expEarned: number;
    oldLevel: number;
    newLevel: number;
    leveledUpCount: number;
    levelUpGold: number;
  } {
    const isBossMode = mode === 'pve_boss';
    let goldEarned = 500;
    if (isVictory) {
      goldEarned = isBossMode
        ? Math.floor(2200 + rngFn() * 2000)
        : Math.floor(1500 + rngFn() * 2500);
    }

    this.profile.gold += goldEarned;
    const bonusItems: string[] = [];

    if (isVictory) {
      const stoneQty = isBossMode ? 4 : 2;
      this.grantConsumable('enhance_stone', 'Đá Cường Hóa', stoneQty);
      bonusItems.push(`${stoneQty}x Đá Cường Hóa`);

      const keyQty = isBossMode ? 2 : 1;
      this.grantConsumable('treasure_key', 'Chìa Khóa Kho Báu', keyQty, {
        description: 'Mở Rương Kho Báu Vua Gà kiếm đồ Hiếm/Huyền Thoại miễn phí'
      });
      bonusItems.push(`${keyQty}x Chìa Kho Báu`);

      // Rơi ngọc: Boss 100%, thường 45%
      if (isBossMode || rngFn() < 0.45) {
        const randomGem = { ...GEMS_CATALOG[Math.floor(rngFn() * GEMS_CATALOG.length)] };
        this.profile.inventoryGems.push(randomGem);
        bonusItems.push(randomGem.name);
      }

      // Rơi thẳng Trang bị Hiếm/Huyền Thoại (Boss 65%, thường 30%)
      const equipDropChance = isBossMode ? 0.65 : 0.3;
      if (rngFn() < equipDropChance) {
        const tpl = DROP_ONLY_EQUIPMENT[Math.floor(rngFn() * DROP_ONLY_EQUIPMENT.length)];
        const dropped = this.cloneDropEquipment(tpl);
        this.profile.inventoryEquipment.push(dropped);
        bonusItems.push(`[ĐỒ HIẾM] ${dropped.name}`);
      }
    } else if (rngFn() < 0.4) {
      // Thua trận vẫn có 40% nhặt được 1 Chìa Khóa an ủi
      this.grantConsumable('treasure_key', 'Chìa Khóa Kho Báu', 1);
      bonusItems.push('1x Chìa Kho Báu');
    }

    let expEarned = isVictory ? 80 : 30;
    if (isBossMode) {
      expEarned = isVictory ? 140 : 45;
    }
    const expRes = this.addExp(expEarned);
    if (expRes.rewardStones > 0) {
      bonusItems.push(`[LÊN Lv.${expRes.newLevel}] +${expRes.rewardStones} Đá`);
    }
    if (expRes.rewardKeys > 0) {
      bonusItems.push(`[LÊN Lv.${expRes.newLevel}] +${expRes.rewardKeys} Chìa Khóa`);
    }

    return {
      gold: goldEarned,
      bonusItems,
      expEarned,
      oldLevel: expRes.oldLevel,
      newLevel: expRes.newLevel,
      leveledUpCount: expRes.leveledUpCount,
      levelUpGold: expRes.rewardGold
    };
  }

  public buyShopOffer(offerId: string): { success: boolean; message: string } {
    const offer = SHOP_CATALOG.find((o) => o.id === offerId);
    if (!offer) return { success: false, message: 'Vật phẩm không tồn tại!' };
    if (this.profile.gold < offer.priceGold) {
      return { success: false, message: `Cần ${offer.priceGold.toLocaleString()} Vàng để mua ${offer.name}!` };
    }

    this.profile.gold -= offer.priceGold;

    if (offer.category === 'consumable' && offer.consumableType) {
      const qty = offer.amount ?? 1;
      const existing = this.profile.inventoryConsumables.find(
        (c) =>
          c.type === offer.consumableType &&
          (offer.rateBonus === undefined || c.rateBonus === offer.rateBonus) &&
          (offer.drillLevel === undefined || c.level === offer.drillLevel)
      );
      if (existing) {
        existing.count += qty;
      } else {
        this.profile.inventoryConsumables.push({
          id: `cons_${offer.id}_${Date.now()}`,
          type: offer.consumableType,
          name: offer.name,
          rateBonus: offer.rateBonus,
          level: offer.drillLevel,
          count: qty,
          description: offer.description
        });
      }
    } else if (offer.category === 'gem' && offer.gemTemplateIndex !== undefined) {
      const tpl = GEMS_CATALOG[offer.gemTemplateIndex];
      if (tpl) {
        this.profile.inventoryGems.push({ ...tpl, id: `gem_${Date.now()}_${Math.floor(Math.random() * 1000)}` });
      }
    }

    this.save();
    return { success: true, message: `Mua thành công ${offer.name}!` };
  }
}
