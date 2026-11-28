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
  INVENTORY_BTN: { x: 768, y: 20, w: 132, h: 50 },
  BLACKSMITH_BTN: { x: 908, y: 20, w: 148, h: 50 },
  SHOP_BTN: { x: 1064, y: 20, w: 118, h: 50 },
  SETTINGS_BTN: { x: 76, y: 94, w: 210, h: 38 },
  ONLINE_ROOM_BTN: { x: 294, y: 94, w: 196, h: 38 },
  TREASURE_BTN: { x: 498, y: 94, w: 170, h: 38 },
  CARD_GAME_BTN: { x: 676, y: 94, w: 158, h: 38 },
  FARM_BTN: { x: 946, y: 94, w: 178, h: 38 },
  RENAME_BTN: { x: 88, y: 22, w: 148, h: 24 },
  MUTE_BTN: { x: 384, y: 24, w: 40, h: 40 }
} as const;
