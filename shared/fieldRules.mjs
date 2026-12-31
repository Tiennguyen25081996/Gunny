// Server and renderer share the same combat balance and presentation.
export const FIELD = { width: 3600, height: 2100, startX: 1800, startY: 1050, speed: 265, cap: 50, bossAt: 12 };
export const MONSTERS = [
  { name: 'Slime rêu', level: 1, hp: 62, atk: 10, xp: 30, gold: 35, speed: 82, reach: 75, radius: 76, delay: 0.38 },
  { name: 'Goblin', level: 3, hp: 110, atk: 18, xp: 48, gold: 55, speed: 125, reach: 152, radius: 69, delay: 0.42 },
  { name: 'Bạo chúa tro tàn', level: 8, hp: 1180, atk: 54, xp: 320, gold: 480, speed: 82, reach: 295, radius: 178, delay: 1.38 }
];
export const RARITIES = [
  { name: 'Thường', color: '#fffdf7', chance: 60 },
  { name: 'Hiếm', color: '#54b3ff', chance: 25 },
  { name: 'Sử thi', color: '#c486ff', chance: 12 },
  { name: 'Huyền thoại', color: '#ff8c2d', chance: 3 }
];
// Both collections use the same four rarity rolls and the same stat budget.
export const WARDEN_SETS = [
  { weapon: 'Đoản kiếm gió', armor: 'Giáp du mục' },
  { weapon: 'Rìu thủy vệ', armor: 'Giáp hải vệ' },
  { weapon: 'Đại kiếm ngân hà', armor: 'Giáp ngọc bích' },
  { weapon: 'Rìu nhật thực', armor: 'Giáp hoàng gia' }
];
export const SKILLS = {
  slash: { name: 'Chém', range: 146, cooldown: 0.43, power: 1, color: '#ffe59d' },
  fire: { name: 'Hỏa cầu', range: 460, cooldown: 3, power: 2.5, color: '#ff853a' },
  frost: { name: 'Băng trận', range: 253, cooldown: 6, power: 1.6, color: '#72e5ff' },
  dash: { name: 'Lướt', range: 195, cooldown: 2.1, power: 0, color: '#85e9ff' },
  heal: { name: 'Hồi máu', range: 0, cooldown: 7, power: 0, color: '#86ffb0' }
};

export function rollRarity(value) {
  let threshold = 0;
  for (let i = 0; i < RARITIES.length; i++) {
    threshold += RARITIES[i].chance;
    if (value * 100 < threshold) return i;
  }
  return RARITIES.length - 1;
}

export const requiredXp = level => 60 + (level - 1) * 45;
export function stats(p) {
  return {
    hp: 165 + (p.level - 1) * 19 + (p.armor?.hp ?? 0),
    atk: 34 + (p.level - 1) * 4 + (p.weapon?.atk ?? 0),
    def: 2 + Math.floor(p.level / 2) + (p.armor?.def ?? 0),
    crit: Math.min(65, 12 + (p.weapon?.crit ?? 0))
  };
}
