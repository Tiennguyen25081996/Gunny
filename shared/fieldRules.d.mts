export const FIELD: { width: number; height: number; startX: number; startY: number; speed: number; cap: number; bossAt: number };
export type Skill = 'slash' | 'fire' | 'frost' | 'dash' | 'heal';
export const SKILLS: Record<Skill, { name: string; range: number; cooldown: number; power: number; color: string }>;
export const MONSTERS: { name: string; level: number; hp: number; atk: number; xp: number; gold: number; speed: number; reach: number; radius: number; delay: number }[];
export const RARITIES: { name: string; color: string; chance: number }[];
export interface FieldStats { hp: number; atk: number; def: number; crit: number }
export interface Gear extends FieldStats {
  id: string; name: string; rarity: number; type: 'weapon' | 'armor'; price: number; style?: 'warden';
}
export interface FieldProgress {
  character?: 'male' | 'female';
  level: number; xp: number; kills: number; potions: number; hunt: number; bosses: number;
  weapon: Gear | null; armor: Gear | null; bag: Gear[];
}
export const WARDEN_SETS: {weapon:string; armor:string}[];
export function requiredXp(level: number): number;
export function rollRarity(value: number): number;
export function stats(p: FieldProgress): FieldStats;
