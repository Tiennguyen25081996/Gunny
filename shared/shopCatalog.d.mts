import type { ConsumableItem } from '../src/types/game';

export type ShopDepartment = 'cloth' | 'hat' | 'weapon' | 'wing' | 'jewelry' | 'supplies';

export interface ShopOffer {
  id: string;
  category: 'consumable' | 'gem' | 'equipment';
  department?: ShopDepartment;
  equipmentId?: string;
  level?: number;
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

export const SHOP_CATALOG: ShopOffer[];
