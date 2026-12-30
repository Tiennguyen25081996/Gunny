export const TOWN_ZONES: readonly ['park', 'casino', 'mall'];
export type TownZone = typeof TOWN_ZONES[number];
export const TOWN_PHRASES: readonly string[];
export const FLOWERS: readonly { x: number; y: number }[];
export const TOWN_QUESTS: Record<TownZone, {
  name: string; title: string; gold: number; target: number; lines: string[]; hint: string;
}>;
export function townPoint(x: number, y: number): { x: number; y: number };
