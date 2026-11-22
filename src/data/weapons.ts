import { WeaponDef, WeaponId } from '../types/game';

/**
 * 5 Vũ khí kinh điển của Gunny theo chuẩn bảng thông số đặc tả Section 3.4
 */
export const WEAPONS_DATA: Record<WeaponId, WeaponDef> = {
  brick: {
    id: 'brick',
    name: 'Lu Gạch',
    minAngle: 20,
    maxAngle: 65,
    baseDamage: 220,
    craterRadiusX: 58,
    baseDelay: 120,
    critChance: 0.1,
    windMultiplier: 1.0,
    color: '#ea580c',
    bulletRadius: 8,
    description: 'Đào hố cực sâu, gây sạt lở địa hình mạnh mẽ',
    powDescription: '1 viên gạch khổng lồ nghiền nát địa hình!'
  },
  thunder: {
    id: 'thunder',
    name: 'Sấm Sét',
    minAngle: 15,
    maxAngle: 65,
    baseDamage: 235,
    craterRadiusX: 40,
    baseDelay: 110,
    critChance: 0.15,
    windMultiplier: 1.0,
    color: '#0284c7',
    bulletRadius: 7,
    description: 'Tia sét nhanh, ổn định, dễ trúng mục tiêu',
    powDescription: '3 luồng sét uy lực giáng xuống cùng lúc!'
  },
  fridge: {
    id: 'fridge',
    name: 'Tủ Lạnh',
    minAngle: 25,
    maxAngle: 65,
    baseDamage: 245,
    craterRadiusX: 44,
    baseDelay: 115,
    critChance: 0.1,
    windMultiplier: 1.0,
    color: '#0d9488',
    bulletRadius: 9,
    description: 'Sát thương nổ đều và ổn định cao',
    powDescription: 'Tủ lạnh đại chiến băng hà siêu nổ!'
  },
  bazooka: {
    id: 'bazooka',
    name: 'Pháo Lựu Đạn',
    minAngle: 15,
    maxAngle: 55,
    baseDamage: 250,
    craterRadiusX: 52,
    baseDelay: 125,
    critChance: 0.12,
    windMultiplier: 1.0,
    color: '#475569',
    bulletRadius: 8,
    description: 'Sát thương nổ lan rộng, uy lực cao truyền thống',
    powDescription: 'Đầu đạn hạt nhân nổ tung diện rộng!'
  },
  boomerang: {
    id: 'boomerang',
    name: 'Boomerang',
    minAngle: 15,
    maxAngle: 70,
    baseDamage: 265,
    craterRadiusX: 32,
    baseDelay: 95,
    critChance: 0.30, // 30% chí mạng
    windMultiplier: 1.25, // Chịu ảnh hưởng gió x1.25
    color: '#f59e0b',
    bulletRadius: 6,
    description: 'Chí mạng cực cao 30%, delay thấp nhất, nhạy gió',
    powDescription: 'Phi phi thần tốc hủy diệt đối phương!'
  }
};
