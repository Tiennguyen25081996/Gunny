export const CANVAS_WIDTH = 1200;
export const CANVAS_HEIGHT = 700;

// Trọng lực rơi tự do (pixel / s^2)
export const GRAVITY = 520;

// Hệ số ảnh hưởng của gió lên đạn
export const WIND_ACCELERATION_FACTOR = 45;

// Thang quy đổi lực bắn 0 - 100 ra vận tốc ban đầu px/s
export const MAX_POWER = 100;
export const POWER_SPEED_MULTIPLIER = 9.8; // 100 lực tương đương ~980 px/s

// Tốc độ di chuyển người chơi (pixel/s)
export const PLAYER_MOVE_SPEED = 90;
export const MOVE_STAMINA_COST_PER_SEC = 35;

// Kích thước người chơi
export const PLAYER_RADIUS = 18;

// Giới hạn góc bắn
export const MIN_AIM_ANGLE = 5;
export const MAX_AIM_ANGLE = 85;

// Thời gian tối đa của 1 lượt (giây)
export const TURN_DURATION_SECONDS = 15;
