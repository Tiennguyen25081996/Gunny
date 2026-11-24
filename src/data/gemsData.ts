import { GemItem } from '../types/game';

/**
 * gemsData.ts - Danh sách 3 Nhóm Châu Báu / Ngọc Khảm (Lv1 -> Lv4) chuẩn Gunny:
 * 1. Ngọc Công (Đỏ): Kích hoạt khi bắn trúng đối thủ (Sát thương, Xuyên giáp, Phỏng, Hút máu, Liên kích)
 * 2. Ngọc Thủ (Xanh): Kích hoạt khi bị trúng đạn (Giảm thương, Hấp thụ, Phản đòn)
 * 3. Ngọc Thuộc Tính (Tím): Cộng thẳng chỉ số vĩnh viễn (Công, Thủ, Nhanh, May, Máu)
 */

export const GEMS_CATALOG: GemItem[] = [
  // --- NHÓM 1: NGỌC CÔNG (ĐỎ) ---
  {
    id: 'gem_dmg_1',
    name: 'Ngọc Sát Thương Lv1',
    category: 'atk',
    effectId: 'damage',
    level: 1,
    procChance: 0.15,
    value: 25, // +25% dame
    description: 'Tỉ lệ 15% tăng 25% sát thương khi bắn trúng'
  },
  {
    id: 'gem_dmg_2',
    name: 'Ngọc Sát Thương Lv2',
    category: 'atk',
    effectId: 'damage',
    level: 2,
    procChance: 0.20,
    value: 35, // +35% dame
    description: 'Tỉ lệ 20% tăng 35% sát thương khi bắn trúng'
  },
  {
    id: 'gem_dmg_3',
    name: 'Ngọc Sát Thương Lv3',
    category: 'atk',
    effectId: 'damage',
    level: 3,
    procChance: 0.25,
    value: 48,
    description: 'Tỉ lệ 25% tăng 48% sát thương khi bắn trúng'
  },
  {
    id: 'gem_dmg_4',
    name: 'Ngọc Sát Thương Lv4',
    category: 'atk',
    effectId: 'damage',
    level: 4,
    procChance: 0.30,
    value: 60,
    description: 'Tỉ lệ 30% tăng 60% sát thương bộc phát cực đại'
  },

  {
    id: 'gem_pierce_1',
    name: 'Ngọc Xuyên Giáp Lv1',
    category: 'atk',
    effectId: 'armor_pierce',
    level: 1,
    procChance: 0.12,
    value: 100,
    description: 'Tỉ lệ 12% bỏ qua 100% Giáp và Phòng thủ đối thủ'
  },
  {
    id: 'gem_pierce_3',
    name: 'Ngọc Xuyên Giáp Lv3',
    category: 'atk',
    effectId: 'armor_pierce',
    level: 3,
    procChance: 0.22,
    value: 100,
    description: 'Tỉ lệ 22% bỏ qua 100% Giáp và Phòng thủ đối thủ'
  },

  {
    id: 'gem_lifesteal_2',
    name: 'Ngọc Hút Máu Lv2',
    category: 'atk',
    effectId: 'lifesteal',
    level: 2,
    procChance: 0.18,
    value: 30, // Hút 30% sát thương thành HP
    description: 'Tỉ lệ 18% chuyển hóa 30% sát thương gây ra thành máu hồi phục'
  },

  {
    id: 'gem_burn_2',
    name: 'Ngọc Phỏng Lv2',
    category: 'atk',
    effectId: 'burn',
    level: 2,
    procChance: 0.20,
    value: 7, // Thiêu đốt 7% HP mỗi lượt trong 2 lượt
    description: 'Tỉ lệ 20% thiêu đốt đối thủ gây mất 7% HP tối đa mỗi lượt trong 2 lượt'
  },

  {
    id: 'gem_double_3',
    name: 'Ngọc Liên Kích Lv3',
    category: 'atk',
    effectId: 'double_hit',
    level: 3,
    procChance: 0.18,
    value: 60, // Bắn bồi thêm 1 viên phụ 60% dame
    description: 'Tỉ lệ 18% bắn bồi thêm 1 phát đạn phụ gây 60% sát thương'
  },

  // --- NHÓM 2: NGỌC THỦ (XANH) ---
  {
    id: 'gem_shield_1',
    name: 'Ngọc Giảm Thương Lv1',
    category: 'def',
    effectId: 'damage_reduce',
    level: 1,
    procChance: 0.16,
    value: 25,
    description: 'Tỉ lệ 16% giảm 25% sát thương nhận vào khi bị tấn công'
  },
  {
    id: 'gem_shield_3',
    name: 'Ngọc Giảm Thương Lv3',
    category: 'def',
    effectId: 'damage_reduce',
    level: 3,
    procChance: 0.26,
    value: 45,
    description: 'Tỉ lệ 26% giảm 45% sát thương nhận vào khi bị tấn công'
  },

  {
    id: 'gem_absorb_2',
    name: 'Ngọc Hấp Thụ Lv2',
    category: 'def',
    effectId: 'absorb',
    level: 2,
    procChance: 0.15,
    value: 30,
    description: 'Tỉ lệ 15% chuyển hóa 30% sát thương nhận vào thành lượng máu hồi phục'
  },

  {
    id: 'gem_reflect_2',
    name: 'Ngọc Phản Đòn Lv2',
    category: 'def',
    effectId: 'reflect',
    level: 2,
    procChance: 0.15,
    value: 35,
    description: 'Tỉ lệ 15% phản hồi lại 35% sát thương dính phải lên kẻ địch đã bắn'
  },

  // --- NHÓM 3: NGỌC THUỘC TÍNH (TÍM) ---
  {
    id: 'gem_stat_atk_1',
    name: 'Ngọc Công Kích Lv1',
    category: 'stat',
    effectId: 'atk_stat',
    level: 1,
    procChance: 1.0,
    value: 15,
    description: 'Tăng vĩnh viễn +15 Tấn công (ATK)'
  },
  {
    id: 'gem_stat_atk_3',
    name: 'Ngọc Công Kích Lv3',
    category: 'stat',
    effectId: 'atk_stat',
    level: 3,
    procChance: 1.0,
    value: 65,
    description: 'Tăng vĩnh viễn +65 Tấn công (ATK)'
  },
  {
    id: 'gem_stat_def_2',
    name: 'Ngọc Phòng Ngự Lv2',
    category: 'stat',
    effectId: 'def_stat',
    level: 2,
    procChance: 1.0,
    value: 35,
    description: 'Tăng vĩnh viễn +35 Phòng thủ (DEF)'
  },
  {
    id: 'gem_stat_agi_2',
    name: 'Ngọc Nhanh Nhẹn Lv2',
    category: 'stat',
    effectId: 'agi_stat',
    level: 2,
    procChance: 1.0,
    value: 35,
    description: 'Tăng vĩnh viễn +35 Nhanh nhẹn (AGI)'
  },
  {
    id: 'gem_stat_luk_2',
    name: 'Ngọc May Mắn Lv2',
    category: 'stat',
    effectId: 'luk_stat',
    level: 2,
    procChance: 1.0,
    value: 35,
    description: 'Tăng vĩnh viễn +35 May mắn (LUK)'
  },
  {
    id: 'gem_stat_hp_3',
    name: 'Ngọc Thể Lực Máu Lv3',
    category: 'stat',
    effectId: 'hp_stat',
    level: 3,
    procChance: 1.0,
    value: 450,
    description: 'Tăng vĩnh viễn +450 Máu tối đa (HP)'
  }
];

export function getGemById(id: string): GemItem | undefined {
  return GEMS_CATALOG.find((g) => g.id === id);
}

export function createGemInstance(id: string): GemItem | null {
  const template = getGemById(id);
  if (!template) return null;
  return { ...template };
}
