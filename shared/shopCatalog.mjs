function gear(department, equipmentId, name, icon, priceGold, level) {
  return {
    id: 'shop_' + equipmentId, category: 'equipment', department, equipmentId, name, icon,
    priceGold, level, description: name + ' +' + level
  };
}

export const SHOP_CATALOG = [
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
  },
  gear('cloth', 'cloth_mage', 'Áo choàng tinh tú', 'cloth_mage', 2800, 6),
  gear('cloth', 'cloth_armor', 'Giáp rồng vàng', 'equip_cloth', 4800, 9),
  gear('hat', 'hat_knight', 'Mũ giác đấu', 'equip_hat', 2200, 6),
  gear('hat', 'hat_royal', 'Vương miện vàng', 'hat_royal', 3400, 7),
  gear('hat', 'hat_boss_tyrant', 'Mũ bạo chúa', 'hat_boss_tyrant', 4800, 7),
  gear('weapon', 'wp_thunder', 'Sấm sét', 'weapon_thunder', 2600, 6),
  gear('weapon', 'wp_fridge', 'Tủ lạnh', 'weapon_fridge', 3200, 7),
  gear('weapon', 'wp_storm_boomerang', 'Boomerang bão tố', 'wp_storm_boomerang', 4300, 6),
  gear('weapon', 'wp_golden_chicken', 'Đại bác hoàng kim', 'wp_golden_chicken', 4900, 6),
  gear('wing', 'wing_demon', 'Cánh ác ma', 'equip_wing', 2600, 6),
  gear('wing', 'wing_angel', 'Cánh thiên thần', 'wing_angel', 3600, 7),
  gear('wing', 'wing_phoenix', 'Cánh phượng hoàng', 'wing_phoenix', 4900, 7),
  gear('jewelry', 'ring_love_1', 'Nhẫn định mệnh', 'equip_ring', 1600, 5),
  gear('jewelry', 'bracelet_star_1', 'Vòng lam tinh', 'equip_bracelet', 1800, 5),
  gear('jewelry', 'ring_dragon_1', 'Nhẫn long châu', 'ring_dragon_1', 3100, 6),
  gear('jewelry', 'bracelet_phoenix_1', 'Vòng chu tước', 'bracelet_phoenix_1', 3300, 6)
];
