export const MAX_LEVEL: number;
export function getExpRequiredForNextLevel(level: number): number;
export function getLevelBonusStats(level: number): {
  atk: number;
  def: number;
  agi: number;
  luk: number;
  hp: number;
};
export function getLevelUpRewards(newLevel: number): {
  gold: number;
  stones: number;
  keys: number;
};
export function applyExpGain(
  currentLevel: number,
  currentExp: number,
  addedExp: number
): {
  oldLevel: number;
  level: number;
  exp: number;
  expToNext: number;
  leveledUpCount: number;
  rewardGold: number;
  rewardStones: number;
  rewardKeys: number;
};
