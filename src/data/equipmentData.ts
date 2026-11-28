import { EquipmentItem, ConsumableItem } from '../types/game';

/**
 * Kho trang bị mẫu & đạo cụ tiệm rèn chuẩn Gunny:
 * Phẩm chất: common (Trắng), uncommon (Xanh lá), rare (Xanh dương), epic (Tím), legendary (Cam vàng phát sáng)
 */
export const STARTER_EQUIPMENT: EquipmentItem[] = [
  // 1. Vũ Khí
  {
    id: 'wp_bazooka',
    name: 'WOW-Lựu Đạn',
    slot: 'weapon',
    quality: 'epic',
    enhanceLevel: 7, // Khởi đầu +7 để test vòng sáng
    baseStats: { dmg: 250, atk: 45, def: 20 },
    weaponId: 'bazooka',
    sockets: [
      { isOpen: true, requiredDrillLevel: 1, category: 'atk', gem: null },
      { isOpen: true, requiredDrillLevel: 1, category: 'stat', gem: null },
      { isOpen: false, requiredDrillLevel: 2, category: 'atk', gem: null },
      { isOpen: false, requiredDrillLevel: 3, category: 'stat', gem: null }
    ],
    description: 'Vũ khí biểu tượng uy lực nổ diện rộng cực khủng'
  },
  {
    id: 'wp_brick',
    name: 'WOW-Lu Gạch',
    slot: 'weapon',
    quality: 'epic',
    enhanceLevel: 0,
    baseStats: { dmg: 220, atk: 35, def: 40 },
    weaponId: 'brick',
    sockets: [
      { isOpen: true, requiredDrillLevel: 1, category: 'atk', gem: null },
      { isOpen: true, requiredDrillLevel: 1, category: 'stat', gem: null },
      { isOpen: false, requiredDrillLevel: 2, category: 'atk', gem: null },
      { isOpen: false, requiredDrillLevel: 3, category: 'stat', gem: null }
    ],
    description: 'Chuyên gia đào hố chôn sâu đối thủ'
  },
  {
    id: 'wp_thunder',
    name: 'WOW-Sấm Sét',
    slot: 'weapon',
    quality: 'rare',
    enhanceLevel: 0,
    baseStats: { dmg: 235, agi: 30, luk: 25 },
    weaponId: 'thunder',
    sockets: [
      { isOpen: true, requiredDrillLevel: 1, category: 'atk', gem: null },
      { isOpen: true, requiredDrillLevel: 1, category: 'stat', gem: null },
      { isOpen: false, requiredDrillLevel: 2, category: 'atk', gem: null },
      { isOpen: false, requiredDrillLevel: 3, category: 'stat', gem: null }
    ],
    description: 'Tốc độ tia sét xé toạc bầu trời'
  },
  {
    id: 'wp_fridge',
    name: 'WOW-Tủ Lạnh',
    slot: 'weapon',
    quality: 'rare',
    enhanceLevel: 0,
    baseStats: { dmg: 245, arm: 25, def: 35 },
    weaponId: 'fridge',
    sockets: [
      { isOpen: true, requiredDrillLevel: 1, category: 'atk', gem: null },
      { isOpen: true, requiredDrillLevel: 1, category: 'stat', gem: null },
      { isOpen: false, requiredDrillLevel: 2, category: 'atk', gem: null },
      { isOpen: false, requiredDrillLevel: 3, category: 'stat', gem: null }
    ],
    description: 'Khối băng tuyết đè bẹp mọi kẻ thù'
  },
  {
    id: 'wp_boomerang',
    name: 'WOW-Boomerang',
    slot: 'weapon',
    quality: 'legendary',
    enhanceLevel: 9, // +9 hào quang vàng rực
    baseStats: { dmg: 265, luk: 60, agi: 40 },
    weaponId: 'boomerang',
    sockets: [
      { isOpen: true, requiredDrillLevel: 1, category: 'atk', gem: null },
      { isOpen: true, requiredDrillLevel: 1, category: 'stat', gem: null },
      { isOpen: false, requiredDrillLevel: 2, category: 'atk', gem: null },
      { isOpen: false, requiredDrillLevel: 3, category: 'stat', gem: null }
    ],
    description: 'Chí mạng đỉnh cao 30%, delay thấp nhất Gunny'
  },

  // 2. Nón & Áo
  {
    id: 'hat_knight',
    name: 'Mũ Giác Đấu Kim Binh',
    slot: 'hat',
    quality: 'rare',
    enhanceLevel: 6,
    cosmeticStyle: 'knight',
    baseStats: { arm: 45, hp: 350, def: 30 },
    sockets: [
      { isOpen: true, requiredDrillLevel: 1, category: 'def', gem: null },
      { isOpen: true, requiredDrillLevel: 1, category: 'stat', gem: null },
      { isOpen: false, requiredDrillLevel: 2, category: 'def', gem: null },
      { isOpen: false, requiredDrillLevel: 3, category: 'stat', gem: null }
    ],
    description: 'Nón chiến binh bảo vệ đầu chống đạn pháo'
  },
  {
    id: 'hat_royal',
    name: 'Vương Miện Gà Hoàng Kim',
    slot: 'hat',
    quality: 'legendary',
    enhanceLevel: 4,
    cosmeticStyle: 'royal',
    baseStats: { arm: 55, hp: 420, def: 35, luk: 30 },
    sockets: [
      { isOpen: true, requiredDrillLevel: 1, category: 'def', gem: null },
      { isOpen: true, requiredDrillLevel: 1, category: 'stat', gem: null },
      { isOpen: false, requiredDrillLevel: 2, category: 'def', gem: null },
      { isOpen: false, requiredDrillLevel: 3, category: 'stat', gem: null }
    ],
    description: 'Vương miện hoàng gia lấp lánh tăng May Mắn và Hộ Giáp'
  },
  {
    id: 'cloth_armor',
    name: 'Áo Giáp Dũng Sĩ Rồng Vàng',
    slot: 'cloth',
    quality: 'epic',
    enhanceLevel: 8,
    cosmeticStyle: 'dragon',
    baseStats: { arm: 60, hp: 480, def: 45 },
    sockets: [
      { isOpen: true, requiredDrillLevel: 1, category: 'def', gem: null },
      { isOpen: true, requiredDrillLevel: 1, category: 'stat', gem: null },
      { isOpen: false, requiredDrillLevel: 2, category: 'def', gem: null },
      { isOpen: false, requiredDrillLevel: 3, category: 'stat', gem: null }
    ],
    description: 'Giáp vảy rồng giảm sát thương nổ lan'
  },
  {
    id: 'cloth_mage',
    name: 'Áo Choàng Pháp Sư Tinh Tú',
    slot: 'cloth',
    quality: 'rare',
    enhanceLevel: 3,
    cosmeticStyle: 'mage',
    baseStats: { arm: 40, hp: 380, atk: 45, agi: 30 },
    sockets: [
      { isOpen: true, requiredDrillLevel: 1, category: 'def', gem: null },
      { isOpen: true, requiredDrillLevel: 1, category: 'stat', gem: null },
      { isOpen: false, requiredDrillLevel: 2, category: 'def', gem: null },
      { isOpen: false, requiredDrillLevel: 3, category: 'stat', gem: null }
    ],
    description: 'Áo choàng huyền thuật tăng Công Kích và Nhanh Nhẹn'
  },

  // 3. Cánh
  {
    id: 'wing_demon',
    name: 'Đôi Cánh Ác Ma Hắc Ám',
    slot: 'wing',
    quality: 'legendary',
    enhanceLevel: 0,
    cosmeticStyle: 'demon',
    baseStats: { agi: 50, atk: 35, hp: 200 },
    sockets: [
      { isOpen: true, requiredDrillLevel: 1, category: 'stat', gem: null },
      { isOpen: true, requiredDrillLevel: 1, category: 'stat', gem: null },
      { isOpen: false, requiredDrillLevel: 2, category: 'stat', gem: null },
      { isOpen: false, requiredDrillLevel: 3, category: 'stat', gem: null }
    ],
    description: 'Đôi cánh huyền thoại tăng tốc độ di chuyển và giảm delay'
  },
  {
    id: 'wing_angel',
    name: 'Đôi Cánh Thiên Thần Trắng',
    slot: 'wing',
    quality: 'epic',
    enhanceLevel: 2,
    cosmeticStyle: 'angel',
    baseStats: { agi: 40, def: 45, hp: 320 },
    sockets: [
      { isOpen: true, requiredDrillLevel: 1, category: 'stat', gem: null },
      { isOpen: true, requiredDrillLevel: 1, category: 'stat', gem: null },
      { isOpen: false, requiredDrillLevel: 2, category: 'stat', gem: null },
      { isOpen: false, requiredDrillLevel: 3, category: 'stat', gem: null }
    ],
    description: 'Cánh lông vũ tinh khiết tăng Phòng Thủ và Sinh Lực'
  },

  // 4. Nhẫn & Vòng tay
  {
    id: 'ring_love_1',
    name: 'Nhẫn Định Mệnh +3',
    slot: 'ring1',
    quality: 'rare',
    enhanceLevel: 3,
    baseStats: { atk: 25, luk: 20 },
    sockets: [],
    description: 'Tăng cường sức mạnh tấn công và may mắn'
  },
  {
    id: 'bracelet_star_1',
    name: 'Vòng Tay Lam Tinh +3',
    slot: 'bracelet1',
    quality: 'rare',
    enhanceLevel: 3,
    baseStats: { def: 25, arm: 15 },
    sockets: [],
    description: 'Gia tăng hộ giáp và phòng thủ'
  }
];

export const STARTER_CONSUMABLES: ConsumableItem[] = [
  {
    id: 'cons_enhance_stone',
    type: 'enhance_stone',
    name: 'Đá Cường Hóa',
    level: 5,
    count: 20,
    description: 'Nguyên liệu bắt buộc dùng tại Tiệm Rèn để nâng cấp vũ khí và trang bị (+1 đến +12)'
  },
  {
    id: 'cons_lucky_15',
    type: 'lucky_charm',
    name: 'Bùa May Mắn 15%',
    rateBonus: 15,
    count: 8,
    description: 'Tăng thêm 15% tỉ lệ thành công khi cường hóa'
  },
  {
    id: 'cons_lucky_25',
    type: 'lucky_charm',
    name: 'Bùa May Mắn 25%',
    rateBonus: 25,
    count: 4,
    description: 'Tăng thêm 25% tỉ lệ thành công khi cường hóa'
  },
  {
    id: 'cons_protect',
    type: 'protection_charm',
    name: 'Bùa Bảo Hộ',
    count: 6,
    description: 'Bảo vệ trang bị không bị rớt cấp khi cường hóa thất bại từ mốc +6 trở lên'
  },
  {
    id: 'cons_drill_1',
    type: 'drill',
    name: 'Mũi Khoan Cấp 1',
    level: 1,
    count: 10,
    description: 'Dùng để mở lỗ khảm ngọc thứ 3 trên trang bị'
  },
  {
    id: 'cons_drill_2',
    type: 'drill',
    name: 'Mũi Khoan Cấp 2',
    level: 2,
    count: 6,
    description: 'Dùng để mở lỗ khảm ngọc thứ 4 trên trang bị'
  },
  {
    id: 'cons_treasure_key',
    type: 'treasure_key',
    name: 'Chìa Khóa Kho Báu',
    count: 3,
    description: 'Mở Rương Kho Báu Vua Gà kiếm đồ Hiếm/Huyền Thoại miễn phí (nhận qua chiến thắng & Boss)'
  }
];

/**
 * Trang bị Hiếm & Huyền Thoại ĐỘC QUYỀN rơi từ Phó Bản Boss, Chiến Thắng Trận hoặc Rương Kho Báu (Không bán ngoài Shop!)
 */
export const DROP_ONLY_EQUIPMENT: EquipmentItem[] = [
  {
    id: 'wp_golden_chicken',
    name: 'Đại Bác Hoàng Kim Vua Gà',
    slot: 'weapon',
    quality: 'legendary',
    enhanceLevel: 3,
    weaponId: 'bazooka',
    cosmeticStyle: 'royal',
    baseStats: { dmg: 285, atk: 55, luk: 40, hp: 180 },
    sockets: [
      { isOpen: true, requiredDrillLevel: 1, category: 'atk', gem: null },
      { isOpen: true, requiredDrillLevel: 1, category: 'stat', gem: null },
      { isOpen: false, requiredDrillLevel: 2, category: 'atk', gem: null },
      { isOpen: false, requiredDrillLevel: 3, category: 'stat', gem: null }
    ],
    description: 'Bảo vật rơi từ Vua Gà Bạo Chúa & Rương Kho Báu'
  },
  {
    id: 'wp_storm_boomerang',
    name: 'Boomerang Bão Tố +2',
    slot: 'weapon',
    quality: 'epic',
    enhanceLevel: 2,
    weaponId: 'boomerang',
    baseStats: { dmg: 275, agi: 55, luk: 65, atk: 35 },
    sockets: [
      { isOpen: true, requiredDrillLevel: 1, category: 'atk', gem: null },
      { isOpen: true, requiredDrillLevel: 1, category: 'stat', gem: null },
      { isOpen: false, requiredDrillLevel: 2, category: 'atk', gem: null },
      { isOpen: false, requiredDrillLevel: 3, category: 'stat', gem: null }
    ],
    description: 'Boomerang săn được từ chiến trường, tỉ lệ chí mạng vượt trội'
  },
  {
    id: 'hat_boss_tyrant',
    name: 'Vương Miện Bạo Chúa',
    slot: 'hat',
    quality: 'legendary',
    enhanceLevel: 3,
    cosmeticStyle: 'royal',
    baseStats: { arm: 68, hp: 520, def: 45, luk: 45 },
    sockets: [
      { isOpen: true, requiredDrillLevel: 1, category: 'def', gem: null },
      { isOpen: true, requiredDrillLevel: 1, category: 'stat', gem: null },
      { isOpen: false, requiredDrillLevel: 2, category: 'def', gem: null },
      { isOpen: false, requiredDrillLevel: 3, category: 'stat', gem: null }
    ],
    description: 'Mũ độc quyền chỉ rơi từ Phó Bản Boss và Rương Kho Báu'
  },
  {
    id: 'wing_phoenix',
    name: 'Đôi Cánh Phượng Hoàng Lửa',
    slot: 'wing',
    quality: 'legendary',
    enhanceLevel: 2,
    cosmeticStyle: 'demon',
    baseStats: { agi: 65, atk: 50, hp: 360 },
    sockets: [
      { isOpen: true, requiredDrillLevel: 1, category: 'stat', gem: null },
      { isOpen: true, requiredDrillLevel: 1, category: 'stat', gem: null },
      { isOpen: false, requiredDrillLevel: 2, category: 'stat', gem: null },
      { isOpen: false, requiredDrillLevel: 3, category: 'stat', gem: null }
    ],
    description: 'Đôi cánh bất tử giúp tăng mạnh Nhanh Nhẹn và Công Kích'
  },
  {
    id: 'ring_dragon_1',
    name: 'Nhẫn Long Châu Hoàng Kim',
    slot: 'ring2',
    quality: 'epic',
    enhanceLevel: 2,
    baseStats: { atk: 48, luk: 42, hp: 160 },
    sockets: [],
    description: 'Chiến lợi phẩm từ Rương Kho Báu, cộng dồn slot Nhẫn 2'
  },
  {
    id: 'bracelet_phoenix_1',
    name: 'Vòng Tay Chu Tước',
    slot: 'bracelet2',
    quality: 'epic',
    enhanceLevel: 2,
    baseStats: { def: 45, arm: 38, agi: 30 },
    sockets: [],
    description: 'Chiến lợi phẩm từ Phó Bản, lắp vào slot Vòng Tay 2'
  }
];
