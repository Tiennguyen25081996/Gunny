import type { ConsumableItem } from '../src/types/game';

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

export const SHOP_CATALOG: ShopOffer[];
