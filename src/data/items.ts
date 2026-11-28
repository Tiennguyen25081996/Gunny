import { ItemDef, ItemId } from '../types/game';

/**
 * Danh sách Đạo cụ chiến đấu chuẩn Gunny theo Section 3.5
 */
export const ITEMS_DATA: Record<ItemId, ItemDef> = {
  plus_two: {
    id: 'plus_two',
    key: '1',
    name: '+2 (Bắn 3 Lần)',
    staminaCost: 110,
    delayCost: 150,
    description: 'Bắn liên tiếp 3 phát, mỗi phát gây 60% sát thương (tổng 180%)',
    iconText: '+2'
  },
  plus_one: {
    id: 'plus_one',
    key: '2',
    name: '+1 (Bắn 2 Lần)',
    staminaCost: 80,
    delayCost: 100,
    description: 'Bắn liên tiếp 2 phát, mỗi phát gây 80% sát thương (tổng 160%)',
    iconText: '+1'
  },
  three_way: {
    id: 'three_way',
    key: '3',
    name: '3 Tia (3-Way)',
    staminaCost: 110,
    delayCost: 120,
    description: 'Mỗi phát tách thành 3 viên góc (-4°, 0°, +4°), mỗi viên 45% dmg',
    iconText: '3 TIA'
  },
  dmg_50: {
    id: 'dmg_50',
    key: '4',
    name: '+50% Sát thương',
    staminaCost: 85,
    delayCost: 90,
    description: 'Tăng 50% sát thương cho toàn bộ đạn lượt này',
    iconText: '+50%'
  },
  dmg_30: {
    id: 'dmg_30',
    key: '5',
    name: '+30% Sát thương',
    staminaCost: 60,
    delayCost: 60,
    description: 'Tăng 30% sát thương',
    iconText: '+30%'
  },
  dmg_10: {
    id: 'dmg_10',
    key: '6',
    name: '+10% Sát thương',
    staminaCost: 40,
    delayCost: 30,
    description: 'Tăng 10% sát thương',
    iconText: '+10%'
  },
  airplane: {
    id: 'airplane',
    key: 'F',
    name: 'Máy Bay Giấy',
    staminaCost: 150,
    delayCost: 110,
    description: 'Bắn máy bay giấy để dịch chuyển tức thời đến điểm rơi',
    iconText: 'BAY'
  },
  heal: {
    id: 'heal',
    key: 'Z',
    name: 'Hồi Máu',
    staminaCost: 100,
    delayCost: 80,
    description: 'Hồi ngay 350 HP (giới hạn 2 lần/trận)',
    iconText: 'HP'
  },
  freeze: {
    id: 'freeze',
    key: 'X',
    name: 'Đạn Băng',
    staminaCost: 120,
    delayCost: 100,
    description: 'Đóng băng đối thủ trong 2 lượt (phá băng ngay nếu bị trúng đạn)',
    iconText: 'BĂNG'
  },
  invis: {
    id: 'invis',
    key: 'C',
    name: 'Tàng Hình',
    staminaCost: 100,
    delayCost: 70,
    description: 'Ẩn thân hoàn toàn khỏi tầm nhìn đối thủ trong 2 lượt',
    iconText: 'ẨN'
  },
  pow: {
    id: 'pow',
    key: 'B',
    name: 'POW (Tuyệt Kỹ Nộ)',
    staminaCost: 0,
    delayCost: 180,
    description: 'Kích hoạt khi đầy 100% Nộ: Sát thương x2.2, hố nổ phóng to x1.4',
    iconText: 'POW'
  }
};
