import { WeaponInfo } from '../types/game';

export const WEAPONS: Record<string, WeaponInfo> = {
  cannon: {
    id: 'cannon',
    name: 'Pháo Thần Công',
    damage: 260,
    craterRadius: 42,
    projectileRadius: 6,
    projectileColor: '#1e293b',
    delayCost: 600,
    description: 'Vũ khí cơ bản, hố nổ sâu, sát thương ổn định'
  },
  brick: {
    id: 'brick',
    name: 'Lu Gạch',
    damage: 320,
    craterRadius: 36,
    projectileRadius: 7,
    projectileColor: '#ea580c',
    delayCost: 720,
    description: 'Nặng nề nhưng uy lực khủng khiếp, sát thương cao'
  },
  dart: {
    id: 'dart',
    name: 'Phi Tiêu Thần Tốc',
    damage: 190,
    craterRadius: 28,
    projectileRadius: 5,
    projectileColor: '#06b6d4',
    delayCost: 450,
    description: 'Tốc độ nhanh, delay thấp, dễ chiếm lượt'
  },
  pow: {
    id: 'pow',
    name: 'Chiêu Nộ POW (Tối Thượng)',
    damage: 550,
    craterRadius: 65,
    projectileRadius: 10,
    projectileColor: '#e11d48',
    delayCost: 950,
    description: 'Hủy diệt diện rộng, đào hố cực sâu và gây choáng ngợp'
  }
};
