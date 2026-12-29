import type { EquipmentItem, EquipSlot, WeaponSkin } from '../types/game';

type Loadout = Partial<Record<EquipSlot, EquipmentItem>>;

// Drops in existing saves carry a timestamp and a random suffix after the catalog ID.
function variant(item: EquipmentItem): string {
  return item.id?.replace(/_\d+_\d+$/, '') ?? '';
}

function weaponSkin(item?: EquipmentItem): WeaponSkin | undefined {
  if (!item) return;
  const id = variant(item);
  if (id === 'wp_golden_chicken' && item.weaponId === 'bazooka') return id;
  if (id === 'wp_storm_boomerang' && item.weaponId === 'boomerang') return id;
}

export function equipmentIcon(item: EquipmentItem): string {
  const id = variant(item);
  switch (item.slot) {
    case 'weapon': return weaponSkin(item) ?? `weapon_${item.weaponId ?? 'bazooka'}`;
    case 'hat': return id === 'hat_boss_tyrant' || id === 'hat_royal' ? id : 'equip_hat';
    case 'cloth': return id === 'cloth_mage' ? id : 'equip_cloth';
    case 'wing': return id === 'wing_phoenix' || id === 'wing_angel' ? id : 'equip_wing';
    case 'ring1':
    case 'ring2': return id === 'ring_dragon_1' ? id : 'equip_ring';
    case 'bracelet1':
    case 'bracelet2': return id === 'bracelet_phoenix_1' ? id : 'equip_bracelet';
  }
}

export function appearance({ hat, cloth, wing, weapon }: Loadout) {
  return {
    hatStyle: hat && (variant(hat) === 'hat_boss_tyrant' ? 'tyrant' : hat.cosmeticStyle ?? 'knight'),
    clothStyle: cloth && (cloth.cosmeticStyle ?? 'dragon'),
    wingStyle: wing && (variant(wing) === 'wing_phoenix' ? 'phoenix' : wing.cosmeticStyle ?? 'demon'),
    weaponSkin: weaponSkin(weapon)
  } as const;
}

export function previewOutfit(gear: Loadout) {
  return {
    ...appearance(gear),
    hasHat: !!gear.hat,
    hasCloth: !!gear.cloth,
    hasWing: !!gear.wing,
    weaponId: gear.weapon?.weaponId,
    enhanceLevel: gear.weapon?.enhanceLevel ?? 0
  };
}
