import { FarmAnimalZoneId, FarmAnimalZoneState, FarmPlot, FarmSeedId, FarmState } from '../types/game';
import { PlayerStore } from './PlayerStore';

export interface FarmAnimalZoneDef {
  id: FarmAnimalZoneId;
  name: string;
  productName: string;
  unlockCost: number;
  upgradeCosts: number[]; // chi phí mua thêm con/nâng cấp (tối đa 3)
  maxCount: number;
  feedCost: number;
  produceSeconds: number;
  rewardGoldPerUnit: number;
  rewardExp: number;
  stoneChance: number;
  color: string;
}

export const MAX_ANIMAL_COUNT = 24; // ponytail: giới hạn 24 con/khu để cân bằng kinh tế & FPS 3D

export const FARM_ANIMAL_ZONES: Record<FarmAnimalZoneId, FarmAnimalZoneDef> = {
  chicken: {
    id: 'chicken',
    name: 'Khu Nuôi Gà',
    productName: 'Trứng Gà Vàng',
    unlockCost: 0,
    upgradeCosts: [0, 600, 1050],
    maxCount: MAX_ANIMAL_COUNT,
    feedCost: 0,
    produceSeconds: 1200, // x10: 20 phút
    rewardGoldPerUnit: 160,
    rewardExp: 15,
    stoneChance: 0,
    color: '#FACC15'
  },
  cow: {
    id: 'cow',
    name: 'Khu Nuôi Bò',
    productName: 'Sữa Bò Tươi',
    unlockCost: 1200,
    upgradeCosts: [1200, 1850, 2700],
    maxCount: MAX_ANIMAL_COUNT,
    feedCost: 150,
    produceSeconds: 2400, // x10: 40 phút
    rewardGoldPerUnit: 480,
    rewardExp: 28,
    stoneChance: 0.08,
    color: '#F8FAFC'
  },
  fish: {
    id: 'fish',
    name: 'Khu Nuôi Cá',
    productName: 'Cá Koi Vàng',
    unlockCost: 1800,
    upgradeCosts: [1800, 2600, 3800],
    maxCount: MAX_ANIMAL_COUNT,
    feedCost: 250,
    produceSeconds: 3600, // x10: 60 phút
    rewardGoldPerUnit: 820,
    rewardExp: 38,
    stoneChance: 0.15,
    color: '#38BDF8'
  }
};

export function getAnimalUnitCost(zoneId: FarmAnimalZoneId, currentCount: number): number {
  const def = FARM_ANIMAL_ZONES[zoneId];
  const n = Math.max(0, Math.round(currentCount));
  if (n < def.upgradeCosts.length) {
    return def.upgradeCosts[n];
  }
  const base = zoneId === 'chicken' ? 600 : def.unlockCost;
  const exponent = zoneId === 'chicken' ? Math.max(0, n - 1) : n;
  const factor = zoneId === 'chicken' ? 1.42 : 1.45;
  return Math.round((base * Math.pow(factor, exponent)) / 50) * 50;
}

export interface FarmSeedDef {
  id: FarmSeedId;
  name: string;
  costGold: number;
  growSeconds: number;
  harvestGold: number;
  harvestExp: number;
  stoneChance: number;
  color: string;
  accent: string;
  description: string;
}

export const FARM_SEEDS: FarmSeedDef[] = [
  {
    id: 'seed_clover',
    name: 'Cỏ ba lá',
    costGold: 0,
    growSeconds: 225, // x5: 3p45s
    harvestGold: 90,
    harvestExp: 8,
    stoneChance: 0,
    color: '#22C55E',
    accent: '#86EFAC',
    description: 'Miễn phí hạt giống! Chín sau 3p45s, thu +90 Vàng.'
  },
  {
    id: 'seed_wheat',
    name: 'Lúa mì',
    costGold: 120,
    growSeconds: 450, // x5: 7p30s
    harvestGold: 260,
    harvestExp: 14,
    stoneChance: 0,
    color: '#EAB308',
    accent: '#FEF08A',
    description: 'Giống 120 Vàng • Chín 7p30s • Thu +260 Vàng (+140 lãi).'
  },
  {
    id: 'seed_carrot',
    name: 'Cà rốt',
    costGold: 280,
    growSeconds: 750, // x5: 12p30s
    harvestGold: 540,
    harvestExp: 20,
    stoneChance: 0,
    color: '#F97316',
    accent: '#FDBA74',
    description: 'Giống 280 Vàng • Chín 12p30s • Thu +540 Vàng (+260 lãi).'
  },
  {
    id: 'seed_tomato',
    name: 'Cà chua',
    costGold: 550,
    growSeconds: 1200, // x5: 20 phút
    harvestGold: 1020,
    harvestExp: 28,
    stoneChance: 0.06,
    color: '#EF4444',
    accent: '#FCA5A5',
    description: 'Giống 550 Vàng • Chín 20 phút • Thu +1,020 Vàng (+6% Đá).'
  },
  {
    id: 'seed_corn',
    name: 'Bắp ngọt',
    costGold: 900,
    growSeconds: 1800, // x5: 30 phút
    harvestGold: 1650,
    harvestExp: 36,
    stoneChance: 0.1,
    color: '#FBBF24',
    accent: '#FDE68A',
    description: 'Giống 900 Vàng • Chín 30 phút • Thu +1,650 Vàng (+10% Đá).'
  },
  {
    id: 'seed_pumpkin',
    name: 'Bí ngô',
    costGold: 1500,
    growSeconds: 2700, // x5: 45 phút
    harvestGold: 2700,
    harvestExp: 48,
    stoneChance: 0.16,
    color: '#EA580C',
    accent: '#FED7AA',
    description: 'Giống 1,500 Vàng • Chín 45 phút • Thu +2,700 Vàng (+16% Đá).'
  },
  {
    id: 'seed_golden',
    name: 'Hướng dương',
    costGold: 2500,
    growSeconds: 4500, // x5: 1 giờ 15 phút
    harvestGold: 4400,
    harvestExp: 70,
    stoneChance: 0.25,
    color: '#F59E0B',
    accent: '#FDE047',
    description: 'Giống 2,500 Vàng • Chín 1g15p • Thu +4,400 Vàng + 25% Đá!'
  }
];

export const PLOT_UNLOCK_COSTS: Record<number, number> = {
  0: 0,
  1: 0,
  2: 0,
  3: 0,
  4: 0,
  5: 0,
  6: 500,
  7: 900,
  8: 1400,
  9: 2000
};

export function getPlotUnlockCostByCount(unlockedCount: number): number {
  const n = Math.max(0, Math.round(unlockedCount));
  if (n < 6) return 0;
  if (n in PLOT_UNLOCK_COSTS) return PLOT_UNLOCK_COSTS[n];
  const step = n - 6;
  return Math.round((500 + step * 550 + Math.pow(step, 1.5) * 320) / 50) * 50;
}

export const FERTILIZE_COST_GOLD = 250;
export const FISHING_BAIT_COST = 80;

export function getSeedDef(seedId: FarmSeedId | null): FarmSeedDef | null {
  if (!seedId) return null;
  return FARM_SEEDS.find((s) => s.id === seedId) ?? null;
}

export class FarmSystem {
  private store: PlayerStore;
  public onGoldDelta?: (delta: number, exp?: number) => void;

  private commitReward(gold: number, exp: number): string {
    const result = this.store.addExp(exp, { skipServerSync: !!this.onGoldDelta });
    this.onGoldDelta?.(gold, exp);
    return result.leveledUpCount ? ' • THĂNG CẤP Lv.' + result.newLevel + '!' : '';
  }

  constructor(store: PlayerStore) {
    this.store = store;
  }

  public getState(): FarmState {
    return this.store.getFarmState();
  }

  public getPlotProgress(plot: FarmPlot, now: number = Date.now()): {
    status: 'locked' | 'empty' | 'growing' | 'ready';
    ratio: number;
    remainingSec: number;
  } {
    if (!plot.unlocked) return { status: 'locked', ratio: 0, remainingSec: 0 };
    if (!plot.seedId || plot.durationMs <= 0) return { status: 'empty', ratio: 0, remainingSec: 0 };
    const elapsed = Math.max(0, now - plot.plantedAt);
    const ratio = Math.min(1, elapsed / plot.durationMs);
    const remainingMs = Math.max(0, plot.durationMs - elapsed);
    if (remainingMs <= 0) {
      return { status: 'ready', ratio: 1, remainingSec: 0 };
    }
    return { status: 'growing', ratio, remainingSec: Math.ceil(remainingMs / 1000) };
  }

  public hasReadyHarvest(now: number = Date.now()): boolean {
    const farm = this.getState();
    if (farm.plots.some((p) => this.getPlotProgress(p, now).status === 'ready')) return true;
    const animals = farm.animals;
    if (!animals) return false;
    return (['chicken', 'cow', 'fish'] as FarmAnimalZoneId[]).some(
      (id) => this.getAnimalProgress(animals[id], now).status === 'ready'
    );
  }

  public getAnimalProgress(
    zone: FarmAnimalZoneState | undefined,
    now: number = Date.now()
  ): { status: 'locked' | 'idle' | 'producing' | 'ready'; ratio: number; remainingSec: number } {
    if (!zone || !zone.unlocked) return { status: 'locked', ratio: 0, remainingSec: 0 };
    if (zone.fedAt <= 0 || zone.durationMs <= 0) return { status: 'idle', ratio: 0, remainingSec: 0 };
    const elapsed = Math.max(0, now - zone.fedAt);
    const ratio = Math.min(1, elapsed / zone.durationMs);
    const remainingMs = Math.max(0, zone.durationMs - elapsed);
    if (remainingMs <= 0) return { status: 'ready', ratio: 1, remainingSec: 0 };
    return { status: 'producing', ratio, remainingSec: Math.ceil(remainingMs / 1000) };
  }

  public unlockOrUpgradeAnimalZone(zoneId: FarmAnimalZoneId): { ok: boolean; message: string } {
    const farm = this.getState();
    const zone = farm.animals?.[zoneId];
    const def = FARM_ANIMAL_ZONES[zoneId];
    if (!zone || !def) return { ok: false, message: 'Khu chăn nuôi không hợp lệ!' };

    if (!zone.unlocked) {
      const cost = def.unlockCost;
      if (this.store.profile.gold < cost) {
        return { ok: false, message: `Cần ${cost.toLocaleString()} Vàng để mở ${def.name}!` };
      }
      if (cost > 0) {
        this.store.profile.gold -= cost;
        this.onGoldDelta?.(-cost);
      }
      zone.unlocked = true;
      zone.count = 1;
      this.store.save();
      return { ok: true, message: `Đã mở ${def.name} thành công!` };
    }

    if (zone.count >= def.maxCount) {
      return { ok: false, message: `${def.name} đã đạt tối đa (${def.maxCount}/${def.maxCount})!` };
    }

    const nextCost = getAnimalUnitCost(zoneId, zone.count);
    if (this.store.profile.gold < nextCost) {
      return { ok: false, message: `Cần ${nextCost.toLocaleString()} Vàng để mua thêm tại ${def.name}!` };
    }
    this.store.profile.gold -= nextCost;
    zone.count += 1;
    this.store.save();
    this.onGoldDelta?.(-nextCost);
    return { ok: true, message: `Đã mua thêm tại ${def.name}: tổng ${zone.count}/${def.maxCount}!` };
  }

  public feedAnimalZone(zoneId: FarmAnimalZoneId, now: number = Date.now()): { ok: boolean; message: string } {
    const farm = this.getState();
    const zone = farm.animals?.[zoneId];
    const def = FARM_ANIMAL_ZONES[zoneId];
    if (!zone || !def) return { ok: false, message: 'Khu chăn nuôi không hợp lệ!' };
    if (!zone.unlocked) return { ok: false, message: `Hãy mở khóa ${def.name} trước!` };
    const prog = this.getAnimalProgress(zone, now);
    if (prog.status === 'producing') {
      return { ok: false, message: `${def.name} đang sản xuất (còn ${prog.remainingSec}s)!` };
    }
    if (prog.status === 'ready') {
      return { ok: false, message: `${def.name} đã có ${def.productName}, hãy thu hoạch trước!` };
    }
    if (this.store.profile.gold < def.feedCost) {
      return { ok: false, message: `Cần ${def.feedCost.toLocaleString()} Vàng mua thức ăn cho ${def.name}!` };
    }
    if (def.feedCost > 0) {
      this.store.profile.gold -= def.feedCost;
      this.onGoldDelta?.(-def.feedCost);
    }
    zone.fedAt = now;
    zone.durationMs = def.produceSeconds * 1000;
    this.store.save();
    return { ok: true, message: `Đã cho ${def.name} ăn! Sau ${def.produceSeconds}s sẽ thu ${def.productName}.` };
  }

  public collectAnimalZone(
    zoneId: FarmAnimalZoneId,
    now: number = Date.now(),
    rngFn: () => number = Math.random,
    batch = false
  ): { ok: boolean; gold: number; exp: number; bonusStone: boolean; message: string } {
    const farm = this.getState();
    const zone = farm.animals?.[zoneId];
    const def = FARM_ANIMAL_ZONES[zoneId];
    if (!zone || !def) {
      return { ok: false, gold: 0, exp: 0, bonusStone: false, message: 'Khu chăn nuôi không hợp lệ!' };
    }
    const prog = this.getAnimalProgress(zone, now);
    if (prog.status !== 'ready') {
      return { ok: false, gold: 0, exp: 0, bonusStone: false, message: `${def.name} chưa sẵn sàng thu hoạch!` };
    }

    const totalGold = def.rewardGoldPerUnit * Math.max(1, zone.count);
    this.store.profile.gold += totalGold;
    farm.totalHarvests += 1;
    farm.totalGoldEarned += totalGold;

    let bonusStone = false;
    if (def.stoneChance > 0 && rngFn() < def.stoneChance) {
      this.store.grantConsumable('enhance_stone', 'Đá Cường Hóa', 1);
      bonusStone = true;
    }

    zone.fedAt = 0;
    zone.durationMs = 0;

    const lvNote = batch ? '' : this.commitReward(totalGold, def.rewardExp);

    const extra = bonusStone ? ' + 1 Đá Cường Hóa!' : '';
    return {
      ok: true,
      gold: totalGold,
      exp: def.rewardExp,
      bonusStone,
      message: `Thu ${def.productName} (${zone.count}x): +${totalGold.toLocaleString()} Vàng, +${def.rewardExp} EXP${extra}${lvNote}`
    };
  }

  public getNextPlotUnlockCost(): number {
    const unlockedCount = this.getState().plots.filter((p) => p.unlocked).length;
    return getPlotUnlockCostByCount(unlockedCount);
  }

  public getUnlockedPlotCount(): number {
    return this.getState().plots.filter((p) => p.unlocked).length;
  }

  public unlockPlot(plotIndex: number): { ok: boolean; message: string } {
    const farm = this.getState();
    const plot = farm.plots[plotIndex];
    if (!plot) return { ok: false, message: 'Ô đất không tồn tại!' };
    if (plot.unlocked) return { ok: false, message: 'Ô đất này đã được mở!' };
    const unlockedCount = farm.plots.filter((p) => p.unlocked).length;
    const cost = getPlotUnlockCostByCount(unlockedCount);
    if (this.store.profile.gold < cost) {
      return { ok: false, message: `Cần ${cost.toLocaleString()} Vàng để mở ô đất #${plotIndex + 1}!` };
    }
    this.store.profile.gold -= cost;
    plot.unlocked = true;
    this.store.save();
    this.onGoldDelta?.(-cost);
    return { ok: true, message: `Đã mở khóa Ô Đất #${plotIndex + 1} (${unlockedCount + 1}/${farm.plots.length})!` };
  }

  public plantSeed(
    plotIndex: number,
    seedId: FarmSeedId,
    now: number = Date.now()
  ): { ok: boolean; message: string } {
    const farm = this.getState();
    const plot = farm.plots[plotIndex];
    const seed = getSeedDef(seedId);
    if (!plot || !seed) return { ok: false, message: 'Ô đất hoặc hạt giống không hợp lệ!' };
    if (!plot.unlocked) return { ok: false, message: 'Hãy mở khóa ô đất này trước khi gieo hạt!' };
    if (plot.seedId) return { ok: false, message: 'Ô đất đang có cây trồng!' };
    if (this.store.profile.gold < seed.costGold) {
      return { ok: false, message: `Cần ${seed.costGold.toLocaleString()} Vàng để mua hạt ${seed.name}!` };
    }

    if (seed.costGold > 0) {
      this.store.profile.gold -= seed.costGold;
      this.onGoldDelta?.(-seed.costGold);
    }
    plot.seedId = seed.id;
    plot.plantedAt = now;
    plot.durationMs = seed.growSeconds * 1000;
    plot.watered = false;
    this.store.save();
    return { ok: true, message: `Đã gieo ${seed.name} vào Ô #${plotIndex + 1}!` };
  }

  public waterPlot(plotIndex: number, now: number = Date.now()): { ok: boolean; message: string } {
    const farm = this.getState();
    const plot = farm.plots[plotIndex];
    if (!plot || !plot.seedId) return { ok: false, message: 'Ô đất chưa có cây để tưới!' };
    const prog = this.getPlotProgress(plot, now);
    if (prog.status === 'ready') return { ok: false, message: 'Cây đã chín rồi, bấm Thu Hoạch ngay!' };
    if (plot.watered) return { ok: false, message: 'Vụ cây này đã được tưới nước rồi!' };

    const elapsed = Math.max(0, now - plot.plantedAt);
    const remaining = Math.max(0, plot.durationMs - elapsed);
    const reducedRemaining = Math.floor(remaining * 0.65);
    plot.durationMs = elapsed + reducedRemaining;
    plot.watered = true;
    this.store.save();
    return { ok: true, message: `Đã tưới nước Ô #${plotIndex + 1}! Giảm 35% thời gian chờ.` };
  }

  public fertilizePlot(plotIndex: number, now: number = Date.now()): { ok: boolean; message: string } {
    const farm = this.getState();
    const plot = farm.plots[plotIndex];
    if (!plot || !plot.seedId) return { ok: false, message: 'Ô đất chưa có cây để bón phân!' };
    const prog = this.getPlotProgress(plot, now);
    if (prog.status === 'ready') return { ok: false, message: 'Cây đã chín rồi!' };
    if (this.store.profile.gold < FERTILIZE_COST_GOLD) {
      return { ok: false, message: `Cần ${FERTILIZE_COST_GOLD} Vàng để dùng Phân Bón Siêu Tốc!` };
    }
    this.store.profile.gold -= FERTILIZE_COST_GOLD;
    plot.durationMs = Math.max(0, now - plot.plantedAt);
    this.store.save();
    this.onGoldDelta?.(-FERTILIZE_COST_GOLD);
    return { ok: true, message: `Đã bón Phân Siêu Tốc! Ô #${plotIndex + 1} chín ngay lập tức!` };
  }

  public harvestPlot(
    plotIndex: number,
    now: number = Date.now(),
    rngFn: () => number = Math.random,
    batch = false
  ): { ok: boolean; gold: number; exp: number; bonusStone: boolean; message: string } {
    const farm = this.getState();
    const plot = farm.plots[plotIndex];
    if (!plot || !plot.seedId) {
      return { ok: false, gold: 0, exp: 0, bonusStone: false, message: 'Ô đất trống!' };
    }
    const seed = getSeedDef(plot.seedId);
    const prog = this.getPlotProgress(plot, now);
    if (!seed || prog.status !== 'ready') {
      return { ok: false, gold: 0, exp: 0, bonusStone: false, message: `Cây chưa chín (còn ${prog.remainingSec}s)!` };
    }

    this.store.profile.gold += seed.harvestGold;
    farm.totalHarvests += 1;
    farm.totalGoldEarned += seed.harvestGold;

    let bonusStone = false;
    if (seed.stoneChance > 0 && rngFn() < seed.stoneChance) {
      this.store.grantConsumable('enhance_stone', 'Đá Cường Hóa', 1);
      bonusStone = true;
    }

    plot.seedId = null;
    plot.plantedAt = 0;
    plot.durationMs = 0;
    plot.watered = false;

    const lvNote = batch ? '' : this.commitReward(seed.harvestGold, seed.harvestExp);

    const extra = bonusStone ? ' + 1 Đá Cường Hóa!' : '';
    return {
      ok: true,
      gold: seed.harvestGold,
      exp: seed.harvestExp,
      bonusStone,
      message: `Thu hoạch ${seed.name}: +${seed.harvestGold.toLocaleString()} Vàng, +${seed.harvestExp} EXP${extra}${lvNote}`
    };
  }

  public harvestAll(now: number = Date.now(), rngFn: () => number = Math.random): {
    count: number;
    totalGold: number;
    totalExp: number;
    stones: number;
    message: string;
  } {
    const farm = this.getState();
    let count = 0;
    let totalGold = 0;
    let totalExp = 0;
    let stones = 0;
    for (let i = 0; i < farm.plots.length; i++) {
      if (this.getPlotProgress(farm.plots[i], now).status === 'ready') {
        const res = this.harvestPlot(i, now, rngFn, true);
        if (res.ok) {
          count += 1;
          totalGold += res.gold;
          totalExp += res.exp;
          if (res.bonusStone) stones += 1;
        }
      }
    }
    if (farm.animals) {
      for (const id of ['chicken', 'cow', 'fish'] as FarmAnimalZoneId[]) {
        if (this.getAnimalProgress(farm.animals[id], now).status === 'ready') {
          const res = this.collectAnimalZone(id, now, rngFn, true);
          if (res.ok) {
            count += 1;
            totalGold += res.gold;
            totalExp += res.exp;
            if (res.bonusStone) stones += 1;
          }
        }
      }
    }
    if (count === 0) {
      return { count: 0, totalGold: 0, totalExp: 0, stones: 0, message: 'Chưa có cây hay vật nuôi nào sẵn sàng thu hoạch!' };
    }
    const lvNote = this.commitReward(totalGold, totalExp);
    const stoneTxt = stones > 0 ? ` & +${stones} Đá` : '';
    return {
      count,
      totalGold,
      totalExp,
      stones,
      message: `Thu hoạch ${count} khu: +${totalGold.toLocaleString()} Vàng, +${totalExp} EXP${stoneTxt}!${lvNote}`
    };
  }

  public startFishingCast(): { ok: boolean; baitCost: number; message: string } {
    const cost = this.store.profile.gold >= FISHING_BAIT_COST ? FISHING_BAIT_COST : 0;
    if (cost > 0) {
      this.store.profile.gold -= cost;
      this.store.save();
      this.onGoldDelta?.(-cost);
    }
    const baitNote = cost > 0 ? `(-${cost} Vàng mồi)` : '(Mồi miễn phí)';
    return {
      ok: true,
      baitCost: cost,
      message: `Đã thả cần câu xuống Hồ Cá Koi ${baitNote}! Đợi phao rung rồi giật cần!`
    };
  }

  public resolveFishingCatch(
    success: boolean,
    rngFn: () => number = Math.random,
    opts?: { perfect?: boolean; combo?: number }
  ): {
    ok: boolean;
    fishName: string;
    gold: number;
    exp: number;
    bonusStone: boolean;
    perfect: boolean;
    message: string;
  } {
    if (!success) {
      return {
        ok: false,
        fishName: '',
        gold: 0,
        exp: 0,
        bonusStone: false,
        perfect: false,
        message: 'Ôi! Giật trượt rồi, cá đã bơi mất — thả câu lại nhé!'
      };
    }

    const isPerfect = Boolean(opts?.perfect);
    const combo = Math.max(0, Math.min(5, Math.round(opts?.combo ?? 0)));
    const rawRoll = rngFn();
    const roll = isPerfect ? Math.min(0.999, rawRoll + 0.1) : rawRoll;

    let fishName = 'Cá Chép Vàng';
    let baseGold = 140;
    let exp = 12;
    let bonusStone = false;

    if (roll >= 0.95) {
      fishName = 'Rương Vàng Đáy Hồ';
      baseGold = 1350;
      exp = 52;
      bonusStone = true;
    } else if (roll >= 0.85) {
      fishName = 'Cá Rồng Hoàng Kim';
      baseGold = 850;
      exp = 40;
      bonusStone = true;
    } else if (roll >= 0.6) {
      fishName = 'Cá Koi Nhật Bản';
      baseGold = 440;
      exp = 24;
    } else if (roll >= 0.35) {
      fishName = 'Cá Tầm Bạc';
      baseGold = 260;
      exp = 16;
    }

    const perfectMult = isPerfect ? 1.5 : 1.0;
    const comboMult = 1 + combo * 0.1;
    const gold = Math.round((baseGold * perfectMult * comboMult) / 10) * 10;

    const farm = this.getState();
    this.store.profile.gold += gold;
    farm.totalHarvests += 1;
    farm.totalGoldEarned += gold;
    if (bonusStone) {
      this.store.grantConsumable('enhance_stone', 'Đá Cường Hóa', 1);
    }
    const lvNote = this.commitReward(gold, exp);

    const perfNote = isPerfect ? ' [HOÀN HẢO x1.5]' : '';
    const comboNote = combo > 0 ? ` [Combo +${combo * 10}%]` : '';
    const extra = bonusStone ? ' + 1 Đá Cường Hóa!' : '';
    return {
      ok: true,
      fishName,
      gold,
      exp,
      bonusStone,
      perfect: isPerfect,
      message: `Câu được ${fishName}${perfNote}${comboNote}: +${gold.toLocaleString()} Vàng, +${exp} EXP${extra}${lvNote}`
    };
  }
}
