export const MAX_LEVEL = 60;

export function getExpRequiredForNextLevel(level) {
  const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(level) || 1)));
  if (lv >= MAX_LEVEL) return 0;
  return 100 + (lv - 1) * 80 + Math.floor((lv - 1) * (lv - 1) * 15);
}

export function getLevelBonusStats(level) {
  const steps = Math.max(0, Math.floor(Number(level) || 1) - 1);
  return {
    atk: steps * 6,
    def: steps * 5,
    agi: steps * 5,
    luk: steps * 4,
    hp: steps * 35
  };
}

export function getLevelUpRewards(newLevel) {
  const lv = Math.max(2, Math.floor(Number(newLevel) || 2));
  return {
    gold: lv * 300,
    stones: 1,
    keys: lv % 2 === 0 ? 1 : 0
  };
}

export function applyExpGain(currentLevel, currentExp, addedExp) {
  let level = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(currentLevel) || 1)));
  let exp = Math.max(0, Math.floor(Number(currentExp) || 0)) + Math.max(0, Math.floor(Number(addedExp) || 0));
  const oldLevel = level;
  let rewardGold = 0;
  let rewardStones = 0;
  let rewardKeys = 0;

  while (level < MAX_LEVEL) {
    const need = getExpRequiredForNextLevel(level);
    if (need <= 0 || exp < need) break;
    exp -= need;
    level += 1;
    const rw = getLevelUpRewards(level);
    rewardGold += rw.gold;
    rewardStones += rw.stones;
    rewardKeys += rw.keys;
  }

  if (level >= MAX_LEVEL) {
    exp = 0;
  }

  return {
    oldLevel,
    level,
    exp,
    expToNext: getExpRequiredForNextLevel(level),
    leveledUpCount: level - oldLevel,
    rewardGold,
    rewardStones,
    rewardKeys
  };
}
