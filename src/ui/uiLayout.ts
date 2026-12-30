/**
 * Tập trung các thông số layout & chuỗi hiển thị dùng chung cho UI Canvas (P2.14).
 */
export const UI_POPUP_LAYOUT = {
  INVENTORY: { width: 960, height: 580, leftColW: 390, rightColOffsetX: 440, rightColW: 480 },
  BLACKSMITH: { width: 960, height: 580, listW: 280 },
  SHOP: { width: 900, height: 540, cardW: 202, cardH: 186, gap: 14 },
  SETTINGS: { width: 880, height: 540 }
} as const;

export const LOBBY_HITBOX = {
  INVENTORY_BTN: { x: 768, y: 20, w: 190, h: 50 },
  BLACKSMITH_BTN: { x: 966, y: 20, w: 216, h: 50 },
  SETTINGS_BTN: { x: 76, y: 94, w: 210, h: 38 },
  ONLINE_ROOM_BTN: { x: 294, y: 94, w: 240, h: 38 },
  TREASURE_BTN: { x: 542, y: 94, w: 292, h: 38 },
  MAP_BTN: { x: 946, y: 94, w: 178, h: 38 },
  RENAME_BTN: { x: 88, y: 22, w: 148, h: 24 },
  MUTE_BTN: { x: 384, y: 24, w: 40, h: 40 }
} as const;
