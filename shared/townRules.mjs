export const TOWN_ZONES = ['park', 'casino', 'mall'];
export const TOWN_PHRASES = ['Xin chào!', 'Đẹp quá!', 'Chơi cùng nhé!'];

export const FLOWERS = [{ x: 390, y: 534 }, { x: 655, y: 390 }, { x: 964, y: 542 }];

export const TOWN_QUESTS = {
  park: {
    name: 'Thỏ Mây', title: 'Bó hoa bên đài phun nước', gold: 300, target: FLOWERS.length,
    lines: ['Gió thổi bay những bông hoa của tớ rồi!', 'Đi tới ba bông hoa trên sân giúp tớ nhé.'],
    hint: 'Nhặt hoa trên sân'
  },
  casino: {
    name: 'Cú Đỏ', title: 'Lời chào đầu tiên', gold: 150, target: 1,
    lines: ['Chào mừng bạn đến sòng bài!', 'Gửi một tin nhắn trong khu để làm quen nhé.'],
    hint: 'Gửi tin nhắn ở sòng bài'
  },
  mall: {
    name: 'Mèo Gấm', title: 'Phong cách của bạn', gold: 200, target: 1,
    lines: ['Bạn muốn thử một diện mạo mới chứ?', 'Mở Trang bị rồi thay, mặc hoặc tháo một món.'],
    hint: 'Đổi trang bị đang mặc'
  }
};

// Coordinates are the feet of the character, in the 1200 × 700 scene.
export function townPoint(x, y) {
  return {
    x: Math.max(86, Math.min(1114, Math.round(x))),
    y: Math.max(370, Math.min(595, Math.round(y)))
  };
}
